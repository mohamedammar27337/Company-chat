require("dotenv").config();
const http = require("http");
const app = require("./app");
const connectDB = require("./config/database");
const seedAdmin = require("./config/seedAdmin");
const logger = require("./utils/logger");

const PORT = process.env.PORT || 5000;

// ─── Create HTTP Server ───────────────────────────────────────────────────────
const server = http.createServer(app);

// ─── Socket.IO setup (Phase 2 will expand this) ───────────────────────────────
const { Server } = require("socket.io");
const io = new Server(server, {
  cors: {
    origin: [process.env.FRONTEND_URL, "http://localhost:3000"],
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Attach io to app for use in controllers
app.set("io", io);

// Register full socket handlers
const { registerSocketHandlers } = require("./config/socketHandlers");
registerSocketHandlers(io);

// ─── Start Server ─────────────────────────────────────────────────────────────
const start = async () => {
  try {
    await connectDB();
    await seedAdmin();

    server.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV}]`);
      logger.info(`📡 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

// ─── Graceful Shutdown ────────────────────────────────────────────────────────
const shutdown = async (signal) => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  server.close(() => {
    logger.info("HTTP server closed.");
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (err) => {
  logger.error(`Unhandled Rejection: ${err.message}`);
  shutdown("unhandledRejection");
});

start();

module.exports = { server, io };
