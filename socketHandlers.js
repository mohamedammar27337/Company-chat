const { verifyAccessToken } = require("../utils/jwt");
const User = require("../models/User");
const Group = require("../models/Group");
const Message = require("../models/Message");
const logger = require("../utils/logger");

/**
 * Maps userId → Set of socketIds (one user can have multiple tabs/devices)
 */
const userSockets = new Map();

/**
 * Register Socket.IO handlers on the server
 * @param {import("socket.io").Server} io
 */
const registerSocketHandlers = (io) => {

  // ─── Auth Middleware ──────────────────────────────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.split(" ")[1];

      if (!token) return next(new Error("AUTH_REQUIRED"));

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.userId).select("-refreshToken");

      if (!user || !user.isActive()) {
        return next(new Error("AUTH_INVALID"));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error("AUTH_FAILED"));
    }
  });

  // ─── Connection ───────────────────────────────────────────────────────────
  io.on("connection", async (socket) => {
    const user = socket.user;
    logger.info(`WS connected: ${user.fullName} (${socket.id})`);

    // ── Track socket ──────────────────────────────────────────────────────
    if (!userSockets.has(user._id.toString())) {
      userSockets.set(user._id.toString(), new Set());
    }
    userSockets.get(user._id.toString()).add(socket.id);

    // ── Mark online ───────────────────────────────────────────────────────
    await User.findByIdAndUpdate(user._id, {
      isOnline: true,
      socketId: socket.id,
      lastActiveAt: new Date(),
    });

    // Broadcast online status to all
    socket.broadcast.emit("user:online", { userId: user._id });

    // ── Auto-join user's groups ───────────────────────────────────────────
    const userGroups = await Group.find({
      members: user._id,
      isArchived: false,
    }).select("_id");

    userGroups.forEach((g) => socket.join(`group:${g._id}`));
    logger.debug(`${user.fullName} joined ${userGroups.length} group rooms`);

    // ── Send initial data ─────────────────────────────────────────────────
    socket.emit("connected", {
      userId: user._id,
      groups: userGroups.map((g) => g._id),
    });

    // ─────────────────────────────────────────────────────────────────────
    // JOIN GROUP ROOM
    // ─────────────────────────────────────────────────────────────────────
    socket.on("group:join", async ({ groupId }) => {
      try {
        const group = await Group.findById(groupId);
        if (!group || !group.isMember(user._id)) return;
        socket.join(`group:${groupId}`);
        socket.emit("group:joined", { groupId });
      } catch (err) {
        logger.error(`group:join error: ${err.message}`);
      }
    });

    // ─────────────────────────────────────────────────────────────────────
    // TYPING INDICATOR
    // ─────────────────────────────────────────────────────────────────────
    socket.on("typing:start", ({ groupId }) => {
      socket.to(`group:${groupId}`).emit("typing:start", {
        userId: user._id,
        fullName: user.fullName,
        groupId,
      });
    });

    socket.on("typing:stop", ({ groupId }) => {
      socket.to(`group:${groupId}`).emit("typing:stop", {
        userId: user._id,
        groupId,
      });
    });

    // ─────────────────────────────────────────────────────────────────────
    // MESSAGE SEEN (real-time)
    // ─────────────────────────────────────────────────────────────────────
    socket.on("message:seen", async ({ groupId, messageIds }) => {
      try {
        if (!Array.isArray(messageIds) || !messageIds.length) return;

        const messages = await Message.find({
          _id: { $in: messageIds },
          group: groupId,
          isDeleted: false,
          "seenBy.user": { $ne: user._id },
        });

        await Promise.all(messages.map((m) => m.markSeenBy(user._id)));

        socket.to(`group:${groupId}`).emit("message:seen", {
          userId: user._id,
          messageIds,
          groupId,
        });
      } catch (err) {
        logger.error(`message:seen error: ${err.message}`);
      }
    });

    // ─────────────────────────────────────────────────────────────────────
    // UPLOAD PROGRESS (client-side emits, server rebroadcasts)
    // ─────────────────────────────────────────────────────────────────────
    socket.on("upload:progress", ({ groupId, progress, uploadId }) => {
      socket.to(`group:${groupId}`).emit("upload:progress", {
        userId: user._id,
        progress,
        uploadId,
      });
    });

    // ─────────────────────────────────────────────────────────────────────
    // PING / HEARTBEAT (keep lastActiveAt fresh)
    // ─────────────────────────────────────────────────────────────────────
    socket.on("ping", async () => {
      await User.findByIdAndUpdate(user._id, { lastActiveAt: new Date() });
      socket.emit("pong");
    });

    // ─────────────────────────────────────────────────────────────────────
    // DISCONNECT
    // ─────────────────────────────────────────────────────────────────────
    socket.on("disconnect", async (reason) => {
      logger.info(`WS disconnected: ${user.fullName} (${socket.id}) — ${reason}`);

      // Remove this socket from tracking
      const userSocketSet = userSockets.get(user._id.toString());
      if (userSocketSet) {
        userSocketSet.delete(socket.id);

        // Only mark offline if no more sockets for this user
        if (userSocketSet.size === 0) {
          userSockets.delete(user._id.toString());

          await User.findByIdAndUpdate(user._id, {
            isOnline: false,
            lastSeen: new Date(),
            socketId: null,
          });

          io.emit("user:offline", {
            userId: user._id,
            lastSeen: new Date(),
          });
        }
      }
    });
  });

  // ─── Helper: Send to specific user ───────────────────────────────────────
  io.sendToUser = (userId, event, data) => {
    const socketIds = userSockets.get(userId.toString());
    if (socketIds) {
      socketIds.forEach((socketId) => {
        io.to(socketId).emit(event, data);
      });
    }
  };

  logger.info("Socket.IO handlers registered ✅");
};

module.exports = { registerSocketHandlers };
