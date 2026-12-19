const mongoose = require("mongoose");

const Journey = require("../models/Journey");
const Post = require("../models/Post");
const {
  publicJourney,
  publicEntry,
  previewIds,
  locked,
} = require("./visibility");

// =========================================================
// CREATE JOURNEY
// =========================================================

const createJourney = async (req, res) => {
  const { title, description } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({
      message: "Journey title is required.",
    });
  }

  const journey = await Journey.create({
    title: title.trim(),
    description: description?.trim() || "",
    isPublic: req.body.isPublic ?? true,
    owner: req.user,
  });

  res.status(201).json({
    message: "Journey created successfully.",
    journey,
  });
};

// =========================================================
// GET MY JOURNEYS
// =========================================================

const getMyJourneys = async (req, res) => {
  const journeys = await Journey.find({
    owner: req.user,
  })
    .sort({ createdAt: -1 })
    .lean();

  const counts = await Post.aggregate([
    { $match: { journey: { $in: journeys.map((item) => item._id) } } },
    { $group: { _id: "$journey", count: { $sum: 1 } } },
  ]);
  const byId = new Map(counts.map((item) => [String(item._id), item.count]));
  res.json(
    journeys.map((item) => ({
      ...item,
      momentCount: byId.get(String(item._id)) || 0,
    })),
  );
};

// The directory is independent of the owner's private workspace and of feed pagination.
async function getPublicJourneys(req, res) {
  const rows = await Journey.find(publicJourney)
    .select("title description createdAt owner coverImage")
    .populate("owner", "username avatar")
    .lean();
  const ids = rows.map((j) => j._id);
  const stats = await Post.aggregate([
    { $match: { ...publicEntry, journey: { $in: ids } } },

    {
      $group: {
        _id: "$journey",
        momentCount: { $sum: 1 },
        lastEntry: { $max: "$createdAt" },
        likesCount: { $sum: { $size: { $ifNull: ["$likes", []] } } },
      },
    },
  ]);
  const counts = new Map(stats.map(({ _id, ...rest }) => [String(_id), rest]));
  res.json(
    rows
      .map((j) => ({
        ...j,
        momentCount: 0,
        likesCount: 0,
        ...counts.get(String(j._id)),
      }))
      .sort(
        (a, b) => (b.lastEntry || b.createdAt) - (a.lastEntry || a.createdAt),
      ),
  );
}

const getSingleJourney = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    return res.status(400).json({ message: "Invalid journey ID." });
  const filter = req.user
    ? { $or: [publicJourney, { owner: req.user }] }
    : publicJourney;
  const journey = await Journey.findOne({ _id: req.params.id, ...filter })
    .populate("owner", "username avatar bio")
    .lean();
  if (!journey) return res.status(404).json({ message: "Journey not found." });
  const visible = req.user
    ? { $or: [publicEntry, { author: req.user }] }
    : publicEntry;
  const moments = await Post.find({ journey: journey._id, ...visible })
    .select("-comments -likes")
    .populate("author", "username avatar")
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  if (req.user) return res.json({ journey, moments });
  const preview = new Set(await previewIds());
  res.json({
    journey,
    moments: moments.map((p) => (preview.has(String(p._id)) ? p : locked(p))),
  });
};

const updateJourney = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      message: "Invalid journey ID.",
    });
  }

  const journey = await Journey.findOne({
    _id: req.params.id,
    owner: req.user,
  });

  if (!journey) {
    return res.status(404).json({
      message: "Journey not found or unauthorized.",
    });
  }

  if (req.body.title !== undefined) {
    const title = req.body.title.trim();

    if (!title) {
      return res.status(400).json({
        message: "Journey title cannot be empty.",
      });
    }

    journey.title = title;
  }

  if (req.body.description !== undefined) {
    journey.description = req.body.description.trim();
  }

  if (req.body.isPublic !== undefined) {
    journey.isPublic = req.body.isPublic;
  }

  await journey.save();

  res.json({
    message: "Journey updated successfully.",
    journey,
  });
};

// =========================================================
// DELETE JOURNEY
// =========================================================

const deleteJourney = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      message: "Invalid journey ID.",
    });
  }

  const journey = await Journey.findOne({
    _id: req.params.id,
    owner: req.user,
  });

  if (!journey) {
    return res.status(404).json({
      message: "Journey not found or unauthorized.",
    });
  }

  // -------------------------------------------------------
  // DO NOT DELETE MOMENTS
  //
  // They become standalone moments.
  // -------------------------------------------------------

  // Set privacy in the same write that detaches each moment.
  await Post.updateMany(
    { journey: journey._id },
    {
      $set: {
        ...(journey.isPublic === false ? { privacy: "private" } : {}),
        journey: null,
        isStandalone: true,
      },
    },
  );

  await journey.deleteOne();

  res.json({
    message: "Journey deleted successfully.",
  });
};

// =========================================================
// EXPORT
// =========================================================

module.exports = {
  getPublicJourneys,
  createJourney,
  getMyJourneys,
  getSingleJourney,
  updateJourney,
  deleteJourney,
};
