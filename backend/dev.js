// Development only. Render runs server.js directly and never loads this file.
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { MongoClient } = require("mongoose").mongo;

require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
const uri = "mongodb://127.0.0.1:27018/memoire_dev";
const dir = path.resolve(__dirname, "../.mongo/local");
const dbPath = path.join(dir, "data");
const adminFile = path.join(dir, "operator");
const appFile = path.join(dir, "app");
const options = { serverSelectionTimeoutMS: 3000, directConnection: true };
let database, instanceId;

function password(file) {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, randomBytes(32).toString("hex"), {
      flag: "wx", mode: 0o600,
    });
  }
  const value = fs.readFileSync(file, "utf8").trim();
  if (!/^[0-9a-f]{64}$/.test(value)) throw new Error("Invalid local key");
  return value;
}

function startDatabase() {
  fs.mkdirSync(dbPath, { recursive: true, mode: 0o700 });
  const log = path.join(dir, "mongod.log");
  database = spawn("mongod", [
    "--auth", "--bind_ip", "127.0.0.1", "--port", "27018", "--dbpath", dbPath,
  ], {
    windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, HOME: process.env.HOME },
  });
  const lines = createInterface({ input: database.stdout });
  const output = fs.createWriteStream(log, { mode: 0o600, flags: "a" });
  database.stdout.pipe(output);
  database.stderr.resume();
  return new Promise((resolve, reject) => {
    database.once("error", reject);
    database.once("exit", (code) => {
      reject(new Error("mongod exited"));
      if (code) console.error("Local mongod exited. Check .mongo/local/mongod.log and port 27018.");
    });
    function ready(line) {
      if (line.includes("Waiting for connections")) {
        lines.off("line", ready);
        resolve();
      }
    }
    lines.on("line", ready);
  });
}

function operatorClient(operator) {
  return new MongoClient(uri, {
    ...options, authSource: "admin", auth: { username: "localOperator", password: operator },
  });
}

async function stopDatabase() {
  if (!instanceId || database.exitCode !== null || !fs.existsSync(adminFile)) return;
  const admin = operatorClient(password(adminFile));
  try {
    const info = await admin.db("admin").command({ hello: 1 });
    if (instanceId.equals(info.topologyVersion?.processId))
      await admin.db("admin").command({ shutdown: 1 });
  } catch (error) {
    // The shutdown command normally closes the socket without a response.
    if (error.name !== "MongoNetworkError" && database.exitCode === null)
      console.warn("Check local mongod status.", error.name);
  } finally {
    await admin.close();
  }
}

async function provision() {
  const operator = password(adminFile);
  const app = password(appFile);
  const admin = operatorClient(operator);
  try {
    try {
      await admin.connect();
    } catch (error) {
      if (error.code !== 18) throw error;
      // MongoDB's localhost exception allows this only on a fresh instance.
      const first = await MongoClient.connect(uri, options);
      try {
        await first.db("admin").command({
          createUser: "localOperator", pwd: operator,
          roles: ["userAdminAnyDatabase", "hostManager"],
        });
      } finally {
        await first.close();
      }
      await admin.connect();
    }
    const db = admin.db();
    instanceId = (await db.command({ hello: 1 })).topologyVersion.processId;
    if (!(await db.command({ usersInfo: "memoire_dev" })).users.length) {
      await db.command({
        createUser: "memoire_dev", pwd: app,
        roles: [{ role: "readWrite", db: "memoire_dev" }],
      });
    }
  } finally {
    await admin.close();
  }
  return app;
}

async function main() {
  if (process.env.MONGO_URI !== uri || process.env.NODE_ENV === "production") {
    console.error("Refusing non-local configuration. Check backend/.env against .env.example.");
    process.exitCode = 1;
    return;
  }
  if (!process.env.JWT_SECRET?.trim()) {
    console.error("Set a local JWT_SECRET in backend/.env.");
    process.exitCode = 1;
    return;
  }
  await startDatabase();
  const app = await provision();
  const server = spawn(process.execPath, ["--watch", "server.js"], {
    cwd: __dirname, stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "development",
      MONGO_URI: uri.replace("127.0.0.1", "memoire_dev:" + app + "@127.0.0.1"),
    },
  });
  server.once("exit", (code) => {
    process.exitCode = code || 0;
    stopDatabase();
  });
}

main().catch(async (error) => {
  console.error("Local database setup failed.", error.code || error.name,
    "Check mongod on PATH, port 27018 and .mongo/local.");
  process.exitCode = 1;
  await stopDatabase();
});
