const User = require("../models/User");
const Message = require("../models/Message");
const Group = require("../models/Group");
const InviteLink = require("../models/InviteLink");
const { sendSuccess, sendError } = require("../utils/response");
const logger = require("../utils/logger");

// ─────────────────────────────────────────────────────────────────────────────
// Full Analytics Dashboard
// GET /api/admin/analytics/full
// ─────────────────────────────────────────────────────────────────────────────
const getFullAnalytics = async (req, res) => {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // ── Run all queries in parallel ──────────────────────────────────────────
    const [
      totalMembers,
      activeMembers,
      suspendedMembers,
      pendingMembers,
      activeTodayCount,
      newThisWeek,
      totalMessages,
      messagesToday,
      messagesThisWeek,
      imageMessages,
      videoMessages,
      audioMessages,
      totalGroups,
      activeGroups,
      lockedGroups,
      totalInvites,
      usedInvites,
      pendingInvites,
      topMembers,
      topGroups,
      dailyMessages,
    ] = await Promise.all([
      // Users
      User.countDocuments({ role: "member" }),
      User.countDocuments({ role: "member", status: "active" }),
      User.countDocuments({ role: "member", status: "suspended" }),
      User.countDocuments({ role: "member", status: "pending" }),
      User.countDocuments({ role: "member", status: "active", lastActiveAt: { $gte: todayStart } }),
      User.countDocuments({ role: "member", createdAt: { $gte: weekAgo } }),

      // Messages
      Message.countDocuments({ isDeleted: false }),
      Message.countDocuments({ isDeleted: false, createdAt: { $gte: todayStart } }),
      Message.countDocuments({ isDeleted: false, createdAt: { $gte: weekAgo } }),
      Message.countDocuments({ type: "image", isDeleted: false }),
      Message.countDocuments({ type: "video", isDeleted: false }),
      Message.countDocuments({ type: "audio", isDeleted: false }),

      // Groups
      Group.countDocuments({ isArchived: false }),
      Group.countDocuments({ isArchived: false, lastMessageAt: { $gte: weekAgo } }),
      Group.countDocuments({ isLocked: true, isArchived: false }),

      // Invites
      InviteLink.countDocuments({}),
      InviteLink.countDocuments({ isUsed: true }),
      InviteLink.countDocuments({ isUsed: false, isRevoked: false, expiresAt: { $gt: now } }),

      // Top members by message count
      User.find({ role: "member", status: "active" })
        .select("fullName jobTitle profileImage messageCount lastActiveAt isOnline")
        .sort({ messageCount: -1 })
        .limit(10),

      // Top groups by message count
      Group.find({ isArchived: false })
        .select("name icon messageCount lastMessageAt members")
        .sort({ messageCount: -1 })
        .limit(5),

      // Daily message counts for last 7 days
      Message.aggregate([
        {
          $match: {
            isDeleted: false,
            createdAt: { $gte: weekAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" },
              day: { $dayOfMonth: "$createdAt" },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } },
      ]),
    ]);

    // ── Format daily chart data ──────────────────────────────────────────────
    const chartData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      const found = dailyMessages.find(
        (x) => `${x._id.year}-${x._id.month}-${x._id.day}` === key
      );
      chartData.push({
        date: d.toLocaleDateString("ar-EG", { weekday: "short", month: "short", day: "numeric" }),
        count: found?.count || 0,
      });
    }

    // ── Media breakdown ──────────────────────────────────────────────────────
    const textMessages = totalMessages - imageMessages - videoMessages - audioMessages;

    return sendSuccess(res, {
      data: {
        users: {
          total: totalMembers,
          active: activeMembers,
          suspended: suspendedMembers,
          pending: pendingMembers,
          activeToday: activeTodayCount,
          newThisWeek,
        },
        messages: {
          total: totalMessages,
          today: messagesToday,
          thisWeek: messagesThisWeek,
          byType: {
            text: textMessages,
            image: imageMessages,
            video: videoMessages,
            audio: audioMessages,
          },
        },
        groups: {
          total: totalGroups,
          activeThisWeek: activeGroups,
          locked: lockedGroups,
        },
        invites: {
          total: totalInvites,
          used: usedInvites,
          pending: pendingInvites,
        },
        charts: {
          dailyMessages: chartData,
        },
        topMembers: topMembers.map((u) => ({
          id: u._id,
          fullName: u.fullName,
          jobTitle: u.jobTitle,
          profileImage: u.profileImage,
          messageCount: u.messageCount,
          lastActiveAt: u.lastActiveAt,
          isOnline: u.isOnline,
        })),
        topGroups: topGroups.map((g) => ({
          id: g._id,
          name: g.name,
          icon: g.icon,
          messageCount: g.messageCount,
          memberCount: g.members?.length || 0,
          lastMessageAt: g.lastMessageAt,
        })),
      },
    });
  } catch (error) {
    logger.error(`getFullAnalytics error: ${error.message}`);
    return sendError(res);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Message activity heatmap (last 30 days by hour)
// GET /api/admin/analytics/heatmap
// ─────────────────────────────────────────────────────────────────────────────
const getActivityHeatmap = async (req, res) => {
  try {
    const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const heatmap = await Message.aggregate([
      { $match: { isDeleted: false, createdAt: { $gte: monthAgo } } },
      {
        $group: {
          _id: {
            dayOfWeek: { $dayOfWeek: "$createdAt" },
            hour: { $hour: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.dayOfWeek": 1, "_id.hour": 1 } },
    ]);

    return sendSuccess(res, { data: { heatmap } });
  } catch (error) {
    logger.error(`getActivityHeatmap error: ${error.message}`);
    return sendError(res);
  }
};

module.exports = { getFullAnalytics, getActivityHeatmap };
