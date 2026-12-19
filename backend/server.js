const path = require("node:path");
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
}
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");
const connectDB = require("./config/db");
const validateBody = require("./middleware/validate");

const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY_HOPS === "1") app.set("trust proxy", 1);
const origins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((url) => url.trim().replace(/\/+$/, ""))
  .filter(Boolean);
if (process.env.NODE_ENV !== "production") {
  origins.push("http://localhost:5173", "http://127.0.0.1:5173");
}
app.use(
  cors({ origin: origins, allowedHeaders: ["Content-Type", "Authorization"] }),
);
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Content-Security-Policy", "default-src 'none'; sandbox");
  res.set("Cache-Control", "no-store");
  next();
});

let closing = false;
const connected = () => !closing && mongoose.connection.readyState === 1;
app.get(["/", "/health"], async (req, res) => {
  if (connected()) {
    try {
      await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
      return res.json({ message: "Memoire API Running", status: "success" });
    } catch {
      // A connection can become unavailable between heartbeats.
    }
  }
  res.status(503).json({ status: "unavailable" });
});
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api", (req, res, next) => {
  if (!connected())
    return res
      .status(503)
      .json({ message: "Service temporarily unavailable." });
  next();
});
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(validateBody);
app.get("/api/media-limits", (req, res) =>
  res.json(require("./middleware/upload").limits),
);
app.use(
  ["/api/auth/login", "/api/auth/register"],
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { message: "Too many attempts. Try again in 15 minutes." },
  }),
);
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/posts", require("./routes/postRoutes"));
app.use("/api/journeys", require("./routes/journeyRoutes"));
app.use((req, res) => res.status(404).json({ message: "Route not found." }));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (
    error.name === "VersionError" ||
    error.name === "DocumentNotFoundError" ||
    error.code === "STALE"
  ) {
    return res
      .status(409)
      .json({
        message: "This record has changed. Reload before editing again.",
      });
  }
  if (error.code === "BAD_MEDIA")
    return res.status(400).json({ message: error.message });
  if (error.code === 11000) {
    return res
      .status(409)
      .json({ message: "That email or username is already registered." });
  }
  if (error.name === "ValidationError") {
    const field = Object.values(error.errors)[0];
    return res.status(400).json({
      message:
        field.kind === "maxlength"
          ? "Shorten " +
            field.path +
            " to " +
            field.properties.maxlength +
            " characters."
          : "Please check the " + field.path + " field.",
    });
  }
  if (error.status === 413)
    return res.status(413).json({ message: "Request is too large." });
  if (
    error.status === 400 ||
    error.name === "CastError" ||
    error instanceof URIError
  ) {
    return res.status(400).json({ message: "Invalid request or resource ID." });
  }
  if (error.code === "MEDIA_FAILURE") {
    return res
      .status(502)
      .json({
        message:
          "Media upload failed. Please try again or choose another file.",
      });
  }
  if (error.status === 415) {
    return res.status(415).json({ message: "Unsupported request encoding." });
  }
  console.error("Request failed", error.name);
  const unavailable =
    !connected() || /Network|Timeout|ServerSelection/.test(error.name);
  res
    .status(unavailable ? 503 : 500)
    .json({ message: "Request failed. Please try again later." });
});

async function start() {
  if (
    !process.env.JWT_SECRET?.trim() ||
    !process.env.MONGO_URI ||
    (process.env.NODE_ENV === "production" &&
      (!origins.length || process.env.JWT_SECRET.length < 32))
  ) {
    console.error(
      "Check MONGO_URI, CLIENT_URL and JWT_SECRET (32+ characters in production).",
    );
    process.exitCode = 1;
    return;
  }
  try {
    await connectDB();
    const host = process.env.NODE_ENV === "development" ? "127.0.0.1" : "0.0.0.0";
    const server = app.listen(process.env.PORT || 5000, host, (error) => {
      if (error) {
        console.error("Cannot listen", error.code);
        process.exitCode = 1;
        return mongoose.disconnect();
      }
      console.info("Memoire ready on port", server.address().port);
    });
    function shutdown() {
      closing = true;
      server.close(() => mongoose.disconnect());
      setTimeout(() => server.closeAllConnections(), 10000).unref();
    }
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      const servers = error.reason?.servers;
      const reason = servers instanceof Map
        ? [...servers.values()][0]?.error?.cause?.code
        : error.code;
      if (reason === "ECONNREFUSED") {
        console.error("MongoDB refused the connection. Start the local instance with npm run dev.");
      } else if (reason === 18) {
        console.error("Local database authentication failed. Check the matching .mongo/local credentials.");
      }
    }
    console.error(
      "MongoDB startup failed. Check URI, access, DNS and indexes.",
      error.name,
      error.code ?? "",
    );
    await mongoose.disconnect();
    process.exitCode = 1;
  }
}
if (require.main === module) start();
module.exports = app;
