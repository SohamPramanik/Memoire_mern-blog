const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function auth(req, res, next) {
  const token = req.get("Authorization")?.replace(/^Bearer /i, "");
  let id;
  try {
    ({ id } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }));
  } catch {
    return res.status(401).json({ message: "Please sign in again." });
  }
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id) || !(await User.exists({ _id: id }))) {
    return res.status(401).json({ message: "Please sign in again." });
  }
  req.user = id;
  next();
}

auth.optional = (req, res, next) => req.get("Authorization") ? auth(req, res, next) : next();
module.exports = auth;
