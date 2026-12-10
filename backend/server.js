const dotenv = require("dotenv");
dotenv.config();

const http = require("http");
const { Server } = require("socket.io");

const app = require("./app");
const connectDB = require("./config/db");
const socketAuth = require("./middleware/socketAuth");

const server = http.createServer(app);

const allowedOrigin =
  process.env.FRONTEND_URL ||
  (process.env.NODE_ENV !== "production"
    ? "http://localhost:5173"
    : null);

if (!allowedOrigin) {
  throw new Error("FRONTEND_URL must be configured in production.");
}

// Socket.IO configuration
const io = new Server(server, {
  cors: {
    origin: allowedOrigin,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true
  }
});

// Make Socket.IO available to controllers
app.set("io", io);

// Authenticate Socket.IO connections
io.use(socketAuth);

// Socket connection
io.on("connection", (socket) => {
  console.log(
    `Socket connected: ${socket.id} | User: ${socket.user.name}`
  );

  socket.join(`user:${socket.user._id}`);

  console.log(`User joined room: user:${socket.user._id}`);

  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.id);
  });
});

// Connect MongoDB and start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log("Socket.IO is ready!");
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();