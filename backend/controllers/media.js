const { Types } = require("mongoose");
const Post = require("../models/Post");
const Journey = require("../models/Journey");
const User = require("../models/User");
const cloud = require("../config/cloudinary");
const upload = require("../middleware/upload");

function existing(post) {
  if (post.attachments?.length)
    return post.attachments.map((item) => item.toObject());
  const first = post.media;
  if (!first) return [];
  const value = typeof first === "string" ? { url: first } : first;
  if (!value.url) return [];
  const type =
    value.type === "video" || /\.(mp4|webm|mov|ogg)([?#]|$)/i.test(value.url)
      ? "video"
      : "image";
  return [{ ...value, type, _id: post._id, managed: false }];
}

// Legacy files have no ownership provenance. Only collect app-created objects
// after checking for remaining uses, including old single-file records.
async function cleanup(items) {
  for (const item of items) {
    if (!item?.managed || !item.publicId || !item.url) continue;
    if (process.env.NODE_ENV === "development" && !item.publicId.startsWith("memoire-dev/")) continue;
    try {
      const { url, publicId } = item;
      const used = await Promise.all([
        Post.exists({
          $or: [
            { "attachments.publicId": publicId },
            { "media.publicId": publicId },
            { "attachments.url": url },
            { "media.url": url },
            { media: url },
          ],
        }),
        User.exists({ $or: [{ avatarPublicId: publicId }, { avatar: url }] }),
        Journey.exists({ coverImage: url }),
      ]);
      if (!used.some(Boolean))
        await cloud.uploader.destroy(publicId, {
          resource_type: item.resourceType || item.type || "image",
          invalidate: true,
        });
    } catch {
      console.warn(
        "Media cleanup deferred. Check storage and database availability.",
      );
    }
  }
}

function invalid(message) {
  throw Object.assign(new Error(message), { code: "BAD_MEDIA" });
}

function plan(post, req, prior) {
  const { mediaOrder, mediaVersion, removeMedia } = req.body;
  const added = req.files.map((_, i) => "new:" + i);
  const ids = prior.map((item) => String(item._id));
  if (mediaVersion !== undefined && String(post.mediaVersion) !== mediaVersion)
    throw Object.assign(new Error(), { code: "STALE" });
  if (mediaOrder === undefined) {
    // Legacy clients replace a single attachment, but cannot erase a gallery.
    if (!added.length && ![true, "true"].includes(removeMedia)) return null;
    if (ids.length > 1)
      invalid("Open the gallery editor before modifying multiple files.");
    return added;
  }
  if (!post.isNew && mediaVersion === undefined)
    invalid("Missing gallery version. Reload before editing.");
  let order;
  try {
    order = JSON.parse(mediaOrder);
  } catch {
    invalid("Invalid media order.");
  }
  if (!Array.isArray(order) || order.length > upload.limits.files)
    invalid("Keep at most " + upload.limits.files + " attachments.");
  const valid = new Set([...ids, ...added]);
  if (
    order.length !== new Set(order).size ||
    order.some((k) => !valid.has(k)) ||
    added.some((k) => !order.includes(k))
  )
    invalid("Invalid attachment selection. Reload and try again.");
  return order;
}

async function saveMoment(post, req, newJourney) {
  const prior = existing(post);
  const order = plan(post, req, prior);
  if (newJourney) await newJourney.validate();
  const fresh = [];
  let writing = false;
  try {
    if (order) {
      const byId = new Map(prior.map((a) => [String(a._id), a]));
      for (const [i, file] of req.files.entries()) {
        const asset = {
          ...(await upload.send(file)),
          _id: new Types.ObjectId(),
        };
        fresh.push(asset);
        byId.set("new:" + i, asset);
      }
      post.attachments = order.map((key) => byId.get(key));
      post.media = post.attachments[0]?.toObject() || { url: "", type: "" };
      post.mediaVersion += 1;
    }
    if (newJourney) await newJourney.save();
    writing = true;
    await post.save();
  } catch (error) {
    // Don't destroy anything on ambiguous database timeouts.
    if (
      !writing ||
      error.name === "VersionError" ||
      error.name === "ValidationError" ||
      error.code === 11000
    )
      await cleanup(fresh);
    throw error;
  }
  if (order)
    await cleanup(prior.filter((item) => !order.includes(String(item._id))));
}
module.exports = { existing, saveMoment, cleanup };
