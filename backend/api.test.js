const { test, after, before } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const id = randomBytes(8).toString("hex");
const port = Number(process.env.TEST_MONGO_PORT || 27017);
process.env.MONGO_URI = "mongodb://127.0.0.1:" + port + "/memoire_test_" + id;
process.env.JWT_SECRET = randomBytes(48).toString("hex");
const client = "https://memoire.example";
const preview = "https://preview.memoire.example";
process.env.CLIENT_URL = client + ", " + preview + "/";
const app = require("./server");
const connect = require("./config/db");
const User = require("./models/User");
let server, base;

async function request(method, path, status, token, body) {
  const headers = { Origin: client };
  if (token) headers.Authorization = "Bearer " + token;
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const res = await fetch(base + path, { method, headers, body });
  const data = await res.json();
  assert.equal(
    res.headers.get("access-control-allow-origin"),
    client,
  );
  assert.equal(
    res.status,
    status,
    method + " " + path + " returned " + res.status,
  );
  return data;
}

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
  await request("GET", "/health", 503);
  await connect();
  await request("GET", "/health", 200);
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
});

const password = randomBytes(16).toString("hex");
const user = { username: "Writer", email: " Writer@Example.org ", password };
const register = (data, code) =>
  request("POST", "/api/auth/register", code, null, data);
const login = (data, code = 200) =>
  request("POST", "/api/auth/login", code, null, data);

test("validation, credentials, unique indexes and JWT", async () => {
  for (const invalid of [
    { username: " x " },
    { email: "bad" },
    { password: "x" },
    { username: { $ne: null } },
    { password: "x".repeat(73) },
  ]) {
    await register({ ...user, ...invalid }, 400);
  }
  const created = await register(user, 201);
  assert.equal(created.user.email, "writer@example.org");
  assert.equal(created.user.password, undefined);
  const record = await User.findById(created.user.id).select("+password");
  assert.ok(await bcrypt.compare(password, record.password));
  assert.notEqual(record.password, password);
  await register({ ...user, username: "Second" }, 409);
  await register(
    { ...user, username: " writer ", email: "other@example.org" },
    409,
  );
  await login({ ...user, password: "wrong" }, 401);
  const { token } = await login(user);
  await request("GET", "/api/posts/myposts", 200, token);
  const expired = jwt.sign({ id: created.user.id }, process.env.JWT_SECRET, {
    expiresIn: -1,
  });
  for (const bad of [null, "invalid", expired])
    await request("GET", "/api/posts/myposts", 401, bad);
  const concurrent = await Promise.all(
    ["one", "two"].map((email) =>
      fetch(base + "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "race",
          password,
          email: email + "@example.org",
        }),
      }),
    ),
  );
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
});

test("moments, journeys, ownership, comments, likes and privacy", async () => {
  const reader = { username: "Reader", email: "reader@example.org", password };
  await register(reader, 201);
  const a = (await login(user)).token;
  const b = (await login(reader)).token;
  const posts = "/api/posts";
  const journeys = "/api/journeys";
  const { journey } = await request("POST", journeys, 201, a, {
    title: "Trip",
  });
  const j = journeys + "/" + journey._id;
  const entry = {
    title: "Day one",
    content: "A memory",
    journeyId: journey._id,
  };
  await request("POST", posts, 404, b, entry);
  await request("POST", posts, 400, a, { ...entry, content: " " });
  await request("POST", posts, 400, a, { ...entry, journeyId: { $ne: null } });
  const { post } = await request("POST", posts, 201, a, entry);
  const p = posts + "/" + post._id;
  await request("POST", posts, 201, a, { ...entry, title: "Day two" });
  assert.deepEqual(
    (await request("GET", j, 200, b)).moments.map((x) => x.title),
    ["Day one", "Day two"],
  );
  assert.equal((await request("GET", journeys, 200, a))[0].momentCount, 2);
  for (const path of [j, p]) {
    await request("PUT", path, 404, b, { title: "fail" });
    await request("DELETE", path, 404, b);
    await request("PUT", path, 200, a, { title: "Edited" });
  }
  await request("GET", p, 200);
  for (const liked of [true, false])
    assert.equal((await request("PUT", p + "/like", 200, b)).liked, liked);
  const c = p + "/comments";
  const { comment } = await request("POST", c, 201, b, { text: "Hello" });
  assert.equal(comment.user.username, "Reader");
  const listed = (await request("GET", posts, 200, b)).find(
    (item) => item._id === post._id,
  );
  assert.equal(listed.commentsCount, 1);
  assert.equal(listed.comments, undefined);
  await request("DELETE", c + "/" + comment._id, 403, a);
  await request("DELETE", c + "/" + comment._id, 200, b);
  assert.equal((await request("GET", c, 200)).length, 0);
  await request("PUT", p, 200, a, { privacy: "private" });
  await request("GET", c, 404);
  await request("POST", c, 404, b, { text: "Hello" });
  await request("PUT", p + "/like", 404, b);
  await request("GET", p, 404, b);
  await request("PUT", j, 200, a, { isPublic: false });
  await request("GET", j, 404, b);
  assert.equal((await request("GET", posts, 200)).length, 0);
  await request("DELETE", j, 200, a);
  assert.equal((await request("GET", p, 200, a)).journey, null);
  assert.equal((await request("GET", posts, 200, b)).length, 0);
  await request("DELETE", p, 200, a);
  await request("GET", p, 404, a);
});

test("guest preview and multipart validation", async () => {
  const token = (await login(user)).token;
  for (let i = 0; i < 4; i++) {
    const form = new FormData();
    form.append("title", "Story " + i);
    form.append("content", "Test");
    await request("POST", "/api/posts", 201, token, form);
  }
  const feed = await request("GET", "/api/posts", 200);
  assert.equal(feed.filter((p) => p.content).length, 3);
  assert.equal(feed[3].locked, true);
  await request("GET", "/api/posts/" + feed[3]._id, 404);
  for (const size of [16, 21 * 1024 * 1024]) {
    const form = new FormData();
    form.append(
      "media",
      new Blob([new Uint8Array(size)], { type: "image/png" }),
      "test.png",
    );
    await request("POST", "/api/posts", size === 16 ? 400 : 413, token, form);
  }
});

test("upload plumbing with an offline Cloudinary boundary", async (t) => {
  const cloud = require("./config/cloudinary");
  const { Writable } = require("node:stream");
  const deleted = [];
  t.mock.method(cloud.uploader, "destroy", async (id) => deleted.push(id));
  t.mock.method(cloud.uploader, "upload_stream", (options, callback) => {
    const type = options.resource_type;
    return new Writable({
      write(chunk, encoding, done) {
        done();
      },
      final(done) {
        callback(null, {
          secure_url: "https://example.org/" + type,
          public_id: type,
          resource_type: type,
        });
        done();
      },
    });
  });
  const token = (await login(user)).token;
  function form(type, bytes) {
    const data = new FormData();
    data.append("title", "Attachment");
    data.append("content", "A caption");
    data.append(
      "media",
      new Blob([Buffer.from(bytes, "hex")], { type }),
      "sample",
    );
    return data;
  }
  const denied = form("image/png", "89504e470d0a1a0a");
  await request(
    "PUT",
    "/api/posts/000000000000000000000000",
    404,
    token,
    denied,
  );
  assert.equal(cloud.uploader.upload_stream.mock.callCount(), 0);
  const image = form("image/png", "89504e470d0a1a0a");
  const video = form("video/mp4", "000000186674797069736f6d");
  const { post } = await request("POST", "/api/posts", 201, token, image);
  const path = "/api/posts/" + post._id;
  assert.equal(post.media.type, "image");
  const update = await request("PUT", path, 200, token, video);
  assert.equal(update.post.media.type, "video");
  await request("PUT", path, 200, token, { removeMedia: true });
  assert.deepEqual(deleted, ["image", "video"]);
  await request("DELETE", path, 200, token);
});

test("guest directory, timeline locks, parents and restricted entries", async () => {
  const { token } = await login(user);
  const journey = (
    await request("POST", "/api/journeys", 201, token, { title: "Public trip" })
  ).journey;
  const j = "/api/journeys/" + journey._id;
  const create = async (title, privacy = "public") =>
    (
      await request("POST", "/api/posts", 201, token, {
        journeyId: journey._id,
        title,
        content: "Body",
        privacy,
      })
    ).post;
  const first = await create("First");
  for (let n = 2; n <= 4; n++) await create("Day " + n);
  await create("Hidden", "private");
  const draft = await create("Draft");
  await require("./models/Post").collection.updateOne(
    { _id: new mongoose.Types.ObjectId(draft._id) },
    { $set: { isDraft: true } },
  );
  const directory = () => request("GET", "/api/journeys/public", 200);
  assert.equal((await directory())[0].momentCount, 4);
  const { moments } = await request("GET", j, 200);
  assert.equal(moments.length, 4);
  assert.equal(moments[0].locked, true);
  assert.equal(moments[0].content, undefined);
  assert.equal(moments[0].attachments, undefined);
  assert.equal(moments[3].content, "Body");
  const feed = await request("GET", "/api/posts", 200);
  assert.equal(feed.find((p) => p._id === first._id).journey._id, journey._id);
  await request("GET", "/api/posts/" + draft._id, 404);
  await request("PUT", "/api/posts/" + first._id + "/like", 401);
  await request("POST", "/api/posts/" + first._id + "/comments", 401, null, {
    text: "test",
  });
  await request("PUT", j, 401, null, { title: "unavailable" });
  await request("PUT", j, 200, token, { isPublic: false });
  assert.equal((await directory()).length, 0);
  await request("GET", j, 404);
});

function offlineFiles(t, prefix = "") {
  const { uploader } = require("./config/cloudinary");
  const state = { deleted: [], calls: 0 };
  t.mock.method(uploader, "destroy", async (id) => state.deleted.push(id));
  t.mock.method(
    uploader,
    "upload_stream",
    ({ resource_type }, cb) =>
      new (require("node:stream").Writable)({
        write(chunk, enc, done) {
          const id = prefix + String(++state.calls);
          if (state.fail === state.calls) cb(new Error("offline"));
          else
            cb(null, {
              public_id: id,
              secure_url: "https://example.org/" + id,
              resource_type,
            });
          done();
        },
      }),
  );
  return state;
}
function files(n, field = "media", video = false) {
  const form = new FormData();
  for (let i = 0; i < n; i++) {
    const movie = video && i === 0;
    form.append(
      field,
      new Blob([Buffer.from(movie ? "1a45dfa3" : "89504e470d0a1a0a", "hex")], {
        type: movie ? "video/webm" : "image/png",
      }),
      "upload",
    );
  }
  return form;
}

test("gallery order, access, partial failures, conflicts, legacy and shared references", async (t) => {
  const state = offlineFiles(t),
    { token, user: writer } = await login(user);
  const other = (await login({ email: "reader@example.org", password })).token;
  const Post = require("./models/Post");
  const form = files(2, "media", true);
  form.set("title", "Gallery");
  form.set("content", "Original");
  const { post } = await request("POST", "/api/posts", 201, token, form);
  const path = "/api/posts/" + post._id;
  const [a, b] = post.attachments;
  assert.equal(a.type, "video");
  assert.equal(b.type, "image");
  const change = (order, version = "1") => ({
    mediaOrder: JSON.stringify(order),
    mediaVersion: version,
  });
  await request("PUT", path, 404, other, change([]));
  await request("PUT", path, 400, token, change([writer.id]));
  await request("PUT", path, 400, token, change([a._id, a._id]));
  await request("PUT", path, 400, token, files(6));
  await request("PUT", path, 400, token, { removeMedia: true });
  assert.equal(state.calls, 2);
  const more = files(2);
  more.set("content", "should never persist");
  more.set("mediaVersion", "1");
  more.set("mediaOrder", JSON.stringify(["new:0", "new:1"]));
  state.fail = 4;
  await request("PUT", path, 502, token, more);
  assert.deepEqual(state.deleted, ["3"]);
  const before = await request("GET", path, 200, token);
  assert.equal(before.content, "Original");
  assert.deepEqual(before.attachments, post.attachments);
  const revised = await request(
    "PUT",
    path,
    200,
    token,
    change([b._id, a._id]),
  );
  assert.equal(revised.post.media.url, b.url);
  await request("PUT", path, 409, token, change([]));
  const legacy = await Post.create({
    title: "Older",
    content: "Text",
    author: writer.id,
    media: a.url,
  });
  await request("PUT", path, 200, token, change([], "2"));
  assert.deepEqual(state.deleted, ["3", "2"]);
  const legacyForm = files(1);
  legacyForm.set("mediaOrder", JSON.stringify([String(legacy._id), "new:0"]));
  legacyForm.set("mediaVersion", "0");
  const result = await request(
    "PUT",
    "/api/posts/" + legacy.id,
    200,
    token,
    legacyForm,
  );
  assert.equal(result.post.attachments[0].url, a.url);
  assert.equal(result.post.attachments.length, 2);
});

test("profile updates preserve identity, refresh author and comment, protect photo", async (t) => {
  const state = offlineFiles(t, "avatar"),
    { token, user: writer } = await login(user);
  const path = "/api/auth/me";
  await request("GET", path, 401);
  await request("PUT", path, 401, null, { username: "Alice" });
  await request("PUT", path, 409, token, { username: " READER " });
  await request("PUT", path, 400, token, { username: " " });
  await request("PUT", path, 400, token, {
    username: "Alice",
    userId: writer.id,
  });
  await request("PUT", path, 400, token, files(1, "avatar", true));
  const { post } = await request("POST", "/api/posts", 201, token, {
    title: "Original",
    content: "Caption",
  });
  const p = "/api/posts/" + post._id;
  await request("POST", p + "/comments", 201, token, { text: "First" });
  const photo = files(1, "avatar");
  photo.set("username", " River ");
  const next = (await request("PUT", path, 200, token, photo)).user;
  assert.equal(next.id, writer.id);
  assert.equal(next.username, "River");
  assert.ok(next.avatar);
  assert.equal(next.avatarPublicId, undefined);
  const story = await request("GET", p, 200);
  assert.equal(story.author.username, "River");
  assert.equal(story.comments[0].user.avatar, next.avatar);
  await request("PUT", p, 200, token, { title: "Still mine" });
  await request("PUT", path, 200, token, files(1, "avatar"));
  await request("PUT", path, 200, token, { removeAvatar: true });
  assert.equal((await request("GET", path, 200, token)).user.avatar, "");
  assert.deepEqual(state.deleted, ["avatar1", "avatar2"]);
});

test("pre-gallery accounts, journeys, comments and single-media posts survive edits", async () => {
  const Post = require("./models/Post");
  const Journey = require("./models/Journey");
  const account = {
    username: "Original",
    email: "original@example.org",
    password,
  };
  const { insertedId: author } = await User.collection.insertOne({
    ...account,
    password: await bcrypt.hash(password, 10),
    avatar: "",
    __v: 0,
  });
  const { insertedId: journey } = await Journey.collection.insertOne({
    owner: author,
    title: "Prior journey",
    isPublic: true,
    createdAt: new Date(),
    __v: 0,
  });
  const media = {
    url: "https://example.org/prior.jpg",
    type: "image",
    originalName: "prior.jpg",
    publicId: "prior",
    resourceType: "image",
  };
  const { insertedId } = await Post.collection.insertOne({
    title: "Before",
    content: "Existing text",
    author,
    journey,
    media,
    privacy: "public",
    comments: [
      {
        _id: new mongoose.Types.ObjectId(),
        text: "Existing comment",
        user: author,
      },
    ],
    likes: [author],
    createdAt: new Date(),
    __v: 0,
  });
  const { token } = await login(account);
  const path = "/api/posts/" + insertedId;
  await request("PUT", "/api/auth/me", 200, token, {
    username: "Original renamed",
  });
  await request("PUT", path, 200, token, { title: "After" });
  const post = await request("GET", path, 200, token);
  assert.deepEqual(post.media, media);
  assert.equal(post.comments[0].user.username, "Original renamed");
  assert.equal(post.likesCount, 1);
  assert.equal(post.journey._id, String(journey));
  assert.equal(post.content, "Existing text");
  const upgraded = await request("PUT", path, 200, token, {
    mediaVersion: "0",
    mediaOrder: JSON.stringify([String(insertedId)]),
  });
  assert.equal(upgraded.post.attachments[0].url, media.url);
  assert.equal(upgraded.post.attachments[0].managed, false);
  for (const model of [User, Journey, Post]) {
    await model.init();
    const indexes = await model.collection.indexes();
    for (const [key, options] of model.schema.indexes()) {
      const actual = indexes.find(
        (index) => JSON.stringify(index.key) === JSON.stringify(key),
      );
      assert.ok(
        actual,
        model.modelName + " missing index " + JSON.stringify(key),
      );
      if (options.unique) assert.ok(actual.unique);
      if (options.sparse) assert.ok(actual.sparse);
    }
  }
});

test("release contract: profile, public directory, limits and both frontend origins", async () => {
  const account = { username: "ReleaseQA", email: "release@example.org", password };
  const { user: created } = await register(account, 201);
  const { token } = await login(account);
  for (const origin of [client, preview, preview + ".invalid"]) {
    const response = await fetch(base + "/api/auth/me", {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "PUT",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });
    const allowed = response.headers.get("access-control-allow-origin");
    if (origin.endsWith(".invalid")) {
      assert.equal(allowed, null);
      continue;
    }
    assert.equal(allowed, origin);
    assert.match(response.headers.get("access-control-allow-methods"), /\bPUT\b/);
    assert.match(response.headers.get("access-control-allow-headers"), /authorization/i);
    const me = await fetch(base + "/api/auth/me", {
      headers: { Origin: origin, Authorization: "Bearer " + token },
    });
    assert.equal(me.headers.get("access-control-allow-origin"), origin);
    assert.equal(me.status, 200);
    const { user: profile } = await me.json();
    assert.equal(profile.id, created.id);
    assert.equal(profile.password, undefined);
  }
  const missing = jwt.sign({ id: new mongoose.Types.ObjectId() }, process.env.JWT_SECRET);
  await request("GET", "/api/auth/me", 401, missing);
  await request("GET", "/api/posts/myposts", 200, token);
  await request("GET", "/api/journeys", 200, token);
  await request("GET", "/api/journeys/public", 200);
  const limits = await request("GET", "/api/media-limits", 200);
  assert.ok(limits.files > 0 && limits.fileMB > 0 && limits.avatarMB > 0);
});

test("CORS, malformed input, unknown routes and auth throttling", async () => {
  const url = base + "/api/auth/login";
  const foreign = await fetch(url, {
    method: "OPTIONS",
    headers: { Origin: "https://example.org" },
  });
  assert.equal(foreign.headers.get("access-control-allow-origin"), null);
  const bad = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(bad.status, 400);
  await request("GET", "/api/unknown", 404);
  let status;
  for (let i = 0; i <= 30 && status !== 429; i++) {
    status = (await fetch(url, { method: "POST" })).status;
  }
  assert.equal(status, 429);
});
