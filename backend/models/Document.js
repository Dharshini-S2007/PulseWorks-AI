const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
      trim: true
    },

    originalName: {
      type: String,
      required: true,
      trim: true
    },

    cloudinaryUrl: {
      type: String,
      required: true
    },

    cloudinaryPublicId: {
      type: String,
      required: true
    },

    resourceType: {
      type: String,
      default: "raw"
    },

    mimeType: {
      type: String,
      default: "application/pdf"
    },

    size: {
      type: Number,
      required: true
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true
    },

    pageCount: {
      type: Number,
      default: 0
    },

    chunkCount: {
      type: Number,
      default: 0
    },

    vectorIds: {
      type: [String],
      default: []
    },

    status: {
      type: String,
      enum: ["processing", "completed", "failed"],
      default: "processing"
    }
  },
  {
    timestamps: true
  }
);

// Efficient tenant-specific document retrieval
documentSchema.index({ tenantId: 1, createdAt: -1 });

documentSchema.index({ uploadedBy: 1 });

module.exports = mongoose.model("Document", documentSchema);