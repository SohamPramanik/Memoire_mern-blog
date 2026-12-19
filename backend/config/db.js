const mongoose = require("mongoose");
const User = require("../models/User");

// Model initialization starts when modules load. Allow collection creation to
// wait for the connection. The HTTP readiness gate still rejects offline calls.
mongoose.set("bufferTimeoutMS", 10000);
const Post = require("../models/Post");
const Journey = require("../models/Journey");
mongoose.connection.on("disconnected", () =>
  console.warn("MongoDB disconnected"),
);
mongoose.connection.on("reconnected", () =>
  console.info("MongoDB reconnected"),
);
mongoose.connection.on("error", (error) =>
  console.error("MongoDB error", error.name),
);

module.exports = async function connectDB() {
  if (!process.env.MONGO_URI) throw new Error("Missing MONGO_URI");
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
    socketTimeoutMS: 30000,
  });
  await Promise.all([User.init(), Post.init(), Journey.init()]);
  console.info("MongoDB connected and account and story indexes ready");
};
