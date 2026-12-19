const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    parentComment: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    journey: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Journey",
      default: null,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    content: {
      type: String,
      required: true,
    },

    // Keep the original first-file field readable for old clients and legacy strings.
    media: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ url: "", type: "" }),
    },
    mediaVersion: { type: Number, default: 0 },
    attachments: {
      type: [
        new mongoose.Schema({
          url: { type: String, required: true },
          type: { type: String, enum: ["image", "video"], required: true },
          originalName: String,
          publicId: String,
          resourceType: String,
          managed: Boolean,
        }),
      ],
      default: undefined,
    },

    privacy: {
      type: String,
      enum: ["public", "followers", "private"],
      default: "public",
    },

    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    comments: [commentSchema],

    isStandalone: {
      type: Boolean,
      default: false,
    },

    ai: {
      tags: {
        type: [String],
        default: [],
      },

      emotions: {
        type: [String],
        default: [],
      },

      themes: {
        type: [String],
        default: [],
      },
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

postSchema.index({ privacy: 1, createdAt: -1, _id: -1 });
postSchema.index({ author: 1, createdAt: -1, _id: -1 });
postSchema.index({ journey: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model("Post", postSchema);
