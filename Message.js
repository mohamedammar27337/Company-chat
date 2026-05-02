const mongoose = require("mongoose");

// ─── Sub-schema: Reaction ─────────────────────────────────────────────────────
const reactionSchema = new mongoose.Schema(
  {
    emoji: {
      type: String,
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reactedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// ─── Sub-schema: Media Attachment ─────────────────────────────────────────────
const attachmentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["image", "video", "audio", "file"],
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    thumbnailUrl: {
      type: String,
      default: null,
    },
    filename: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number, // bytes
      required: true,
    },
    duration: {
      type: Number, // seconds (for audio/video)
      default: null,
    },
    width: {
      type: Number, // pixels (for images/video)
      default: null,
    },
    height: {
      type: Number,
      default: null,
    },
  },
  { _id: false }
);

// ─── Sub-schema: Seen By ──────────────────────────────────────────────────────
const seenBySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    seenAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// ─── Main Message Schema ──────────────────────────────────────────────────────
const messageSchema = new mongoose.Schema(
  {
    // ─── References ──────────────────────────────────────
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // ─── Content ──────────────────────────────────────────
    type: {
      type: String,
      enum: ["text", "image", "video", "audio", "system"],
      default: "text",
    },

    text: {
      type: String,
      trim: true,
      maxlength: [4000, "الرسالة لا يمكن أن تتجاوز 4000 حرف"],
      default: null,
    },

    attachment: {
      type: attachmentSchema,
      default: null,
    },

    // ─── Reply To ─────────────────────────────────────────
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    // ─── Reactions ────────────────────────────────────────
    reactions: [reactionSchema],

    // ─── Seen status ──────────────────────────────────────
    seenBy: [seenBySchema],

    // ─── Edit history ─────────────────────────────────────
    isEdited: {
      type: Boolean,
      default: false,
    },

    editedAt: {
      type: Date,
      default: null,
    },

    originalText: {
      type: String, // Store original for audit
      default: null,
    },

    // ─── Deletion ─────────────────────────────────────────
    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletedAt: {
      type: Date,
      default: null,
    },

    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // ─── Pin ──────────────────────────────────────────────
    isPinned: {
      type: Boolean,
      default: false,
    },

    pinnedAt: {
      type: Date,
      default: null,
    },

    pinnedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────
messageSchema.index({ group: 1, createdAt: -1 });
messageSchema.index({ sender: 1 });
messageSchema.index({ group: 1, isPinned: 1 });
messageSchema.index({ group: 1, isDeleted: 1, createdAt: -1 });

// Full-text search index
messageSchema.index({ text: "text" });

// ─── Method: Soft delete ──────────────────────────────────────────────────────
messageSchema.methods.softDelete = async function (deletedByUserId) {
  this.isDeleted = true;
  this.deletedAt = new Date();
  this.deletedBy = deletedByUserId;
  this.text = null;
  this.attachment = null;
  await this.save();
};

// ─── Method: Add or toggle reaction ──────────────────────────────────────────
messageSchema.methods.toggleReaction = async function (userId, emoji) {
  const existingIndex = this.reactions.findIndex(
    (r) => r.user.toString() === userId.toString() && r.emoji === emoji
  );

  if (existingIndex !== -1) {
    // Remove reaction
    this.reactions.splice(existingIndex, 1);
  } else {
    // Remove any other emoji from this user first (one reaction per user)
    this.reactions = this.reactions.filter(
      (r) => r.user.toString() !== userId.toString()
    );
    // Add new reaction
    this.reactions.push({ emoji, user: userId });
  }

  await this.save();
  return this.reactions;
};

// ─── Method: Mark as seen by user ─────────────────────────────────────────────
messageSchema.methods.markSeenBy = async function (userId) {
  const alreadySeen = this.seenBy.some(
    (s) => s.user.toString() === userId.toString()
  );
  if (!alreadySeen) {
    this.seenBy.push({ user: userId });
    await this.save();
  }
};

// ─── Transform for API (hide deleted content) ─────────────────────────────────
messageSchema.methods.toApiJSON = function () {
  const obj = this.toObject({ virtuals: true });
  if (obj.isDeleted) {
    obj.text = null;
    obj.attachment = null;
    obj.deletedMessage = "تم حذف هذه الرسالة";
  }
  return obj;
};

const Message = mongoose.model("Message", messageSchema);
module.exports = Message;
