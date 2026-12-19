const express = require("express");
const router = express.Router();

const {
  register,
  login,
  profile,
  updateProfile,
} = require("../controllers/authController");

router.post("/register", register);
router.post("/login", login);

const auth = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");
router.get("/me", auth, profile);
router.put("/me", auth, upload.avatar, updateProfile);

module.exports = router;
