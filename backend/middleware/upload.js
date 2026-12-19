const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const validateBody = require("./validate");

const MB = 1024 * 1024;
function limit(key, fallback, max) {
  const value = Number(process.env[key]);
  return Number.isInteger(value) && value > 0 && value <= max
    ? value
    : fallback;
}
const limits = (exports.limits = {
  files: limit("MEDIA_MAX_FILES", 5, 8),
  fileMB: limit("MEDIA_MAX_MB", 20, 20),
  avatarMB: limit("AVATAR_MAX_MB", 5, 10),
});

function matches(file) {
  const hex = file.buffer.subarray(0, 12).toString("hex");
  switch (file.mimetype) {
    case "image/jpg":
    case "image/jpeg":
      return hex.startsWith("ffd8ff");
    case "image/png":
      return hex.startsWith("89504e470d0a1a0a");
    case "image/gif":
      return /^47494638(37|39)61/.test(hex);
    case "image/webp":
      return /^52494646.{8}57454250/.test(hex);
    case "video/webm":
      return hex.startsWith("1a45dfa3");
    case "video/mp4":
    case "video/quicktime":
      return hex.slice(8, 16) === "66747970";
    default:
      return false;
  }
}

// Bound simultaneous multipart buffers per process before Multer reads files.
// Ordinary JSON edits and text posts still pass through the same validation.
let reservedMB = 0;
function reserve(req, res, maxMB) {
  if (!req.is("multipart/form-data")) return true;
  const bytes = Number(req.headers["content-length"]);
  const cost = Number.isFinite(bytes)
    ? Math.min(maxMB, Math.ceil(bytes / MB))
    : maxMB;
  if (reservedMB + cost > 192) {
    res
      .status(503)
      .json({ message: "Uploads are busy. Please try again shortly." });
    return false;
  }
  reservedMB += cost;
  res.once("close", () => {
    reservedMB -= cost;
  });
  return true;
}

function parse(field, count, size, imagesOnly = false) {
  const parser = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: size * MB,
      files: count,
      fields: 12,
      fieldSize: MB,
    },
  }).array(field, count);
  return (req, res, next) => {
    if (!reserve(req, res, count * size)) return;
    parser(req, res, (err) => {
      if (err?.code === "LIMIT_FILE_SIZE")
        return res
          .status(413)
          .json({ message: "Each file must be at most " + size + " MB." });
      if (err?.code === "LIMIT_FILE_COUNT")
        return res
          .status(400)
          .json({ message: "Select at most " + count + " files." });
      req.files ??= [];
      if (
        err ||
        req.files.some(
          (file) =>
            !matches(file) ||
            (imagesOnly && !file.mimetype.startsWith("image/")),
        )
      ) {
        return res
          .status(400)
          .json({
            message: imagesOnly
              ? "Choose a valid JPG, PNG, WebP or GIF photo."
              : "Invalid attachment. Choose supported images or videos.",
          });
      }
      validateBody(req, res, next);
    });
  };
}
exports.posts = parse("media", limits.files, limits.fileMB);
exports.avatar = parse("avatar", 1, limits.avatarMB, true);

// Called only after ownership and form validation.
exports.send = async (file, folder = "memoire/posts") => {
  if (!file) return;
  if (process.env.NODE_ENV === "development") folder = "memoire-dev/" + folder;
  const type = file.mimetype.startsWith("video/") ? "video" : "image";
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: type, overwrite: false, unique_filename: true },
      (error, data) =>
        error ||
        !data?.secure_url ||
        !data?.public_id ||
        data.resource_type !== type
          ? reject(error)
          : resolve(data),
    );
    stream.on("error", reject);
    stream.end(file.buffer);
  }).catch(() => {
    const error = new Error("Cloud media unavailable");
    error.code = "MEDIA_FAILURE";
    throw error;
  });
  return {
    managed: true,
    url: result.secure_url,
    type,
    originalName: file.originalname,
    publicId: result.public_id,
    resourceType: result.resource_type,
  };
};
