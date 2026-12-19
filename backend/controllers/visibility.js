const Post = require("../models/Post");
const Journey = require("../models/Journey");

const published = {
  isDraft: { $ne: true },
  status: { $nin: ["draft", "private"] },
};
const publicJourney = { isPublic: true, ...published };
const publicEntry = { privacy: "public", ...published };

async function publicFilter() {
  // Fail closed for missing parents as well as unpublished ones.
  const visible = await Journey.distinct("_id", publicJourney);
  return { ...publicEntry, journey: { $in: [null, ...visible] } };
}
async function previewIds(filter) {
  const rows = await Post.find(filter || (await publicFilter()))
    .sort({ createdAt: -1, _id: -1 })
    .limit(3)
    .select("_id")
    .lean();
  return rows.map((p) => String(p._id));
}
function locked(post) {
  const { _id, title, createdAt, journey } = post;
  return { _id, title, createdAt, journey, locked: true };
}
async function readable(req, id) {
  const filter = await publicFilter();
  if (req.user) return { _id: id, $or: [{ author: req.user }, filter] };
  return { ...filter, _id: { $eq: id, $in: await previewIds(filter) } };
}
module.exports = {
  publicJourney,
  publicEntry,
  publicFilter,
  previewIds,
  locked,
  readable,
};
