const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const upload = require("../middleware/upload");
const { cleanup } = require("./media");
const publicUser = ({ _id, username, email, avatar, bio, createdAt }) => ({
  id: _id,
  username,
  email,
  avatar,
  bio,
  createdAt,
});

async function validName(username, res, except) {
  if (
    !username ||
    username.length < 3 ||
    username.length > 30 ||
    /[\x00-\x1f]/.test(username)
  ) {
    res
      .status(400)
      .json({ message: "Choose a username with 3–30 characters." });
    return false;
  }
  const filter = { username };
  if (except) filter._id = { $ne: except };
  if (await User.exists(filter).collation({ locale: "en", strength: 2 })) {
    res.status(409).json({ message: "Username is already taken." });
    return false;
  }
  return true;
}

async function profile(req, res) {
  const user = await User.findById(req.user).lean();
  if (!user) return res.status(401).json({ message: "Please sign in again." });
  res.json({ user: publicUser(user) });
}

async function updateProfile(req, res) {
  if (
    Object.keys(req.body).some((k) => !["username", "removeAvatar"].includes(k))
  )
    return res
      .status(400)
      .json({ message: "Only your username and photo can be changed here." });
  if (req.files.length && [true, "true"].includes(req.body.removeAvatar))
    return res
      .status(400)
      .json({ message: "Choose either a replacement or removal." });
  const user = await User.findById(req.user).select("+avatarPublicId");
  if (!user) return res.status(401).json({ message: "Please sign in again." });
  const username = req.body.username?.trim().normalize("NFC") ?? user.username;
  if (!(await validName(username, res, user._id))) return;
  user.username = username;
  user.usernameKey = username.toLowerCase();
  const old = {
    managed: true,
    publicId: user.avatarPublicId,
    url: user.avatar,
  };
  const photo = await upload.send(req.files[0], "memoire/avatars");
  const changed = photo || [true, "true"].includes(req.body.removeAvatar);
  if (changed) {
    user.avatar = photo?.url || "";
    user.avatarPublicId = photo?.publicId || "";
  }
  try {
    await user.save();
  } catch (err) {
    if (
      photo &&
      (err.code === 11000 ||
        ["ValidationError", "VersionError"].includes(err.name))
    )
      await cleanup([photo]);
    throw err;
  }
  if (changed) await cleanup([old]);
  res.json({ user: publicUser(user) });
}

async function register(req, res) {
  const { password } = req.body;
  const username = req.body.username?.trim().normalize("NFC");
  const email = req.body.email?.trim().toLowerCase();
  if (!(await validName(username, res))) return;
  if (
    !email ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (!password || password.length < 8 || bcrypt.truncates(password)) {
    return res
      .status(400)
      .json({
        message:
          "Use at least 8 characters and at most 72 bytes for your password.",
      });
  }

  const usernameKey = username.toLowerCase();
  // Include accounts created before usernameKey existed without rewriting them.
  if (await User.exists({ email })) {
    return res
      .status(409)
      .json({ message: "An account with this email already exists." });
  }
  const user = await User.create({
    username,
    usernameKey,
    email,
    password: await bcrypt.hash(password, 12),
  });
  res
    .status(201)
    .json({ message: "Account created successfully.", user: publicUser(user) });
}

async function login(req, res) {
  const { password } = req.body;
  const email = req.body.email?.trim().toLowerCase();
  if (!email || !password) {
    return res
      .status(400)
      .json({ message: "Email and password are required." });
  }
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: "Invalid email or password." });
  }
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
  res.json({ message: "Login successful.", token, user: publicUser(user) });
}

module.exports = { register, login, profile, updateProfile };
