const mongoose = require("mongoose");

const journeySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      default: "",
      maxlength: 500,
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    coverImage: {
      type: String,
      default: "",
    },

    isPublic: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

journeySchema.index({ owner: 1, createdAt: -1, _id: -1 });
journeySchema.index({ isPublic: 1, _id: 1 });
module.exports = mongoose.model("Journey", journeySchema);
