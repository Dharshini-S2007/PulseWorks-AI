const dotenv = require("dotenv");
dotenv.config();

const http = require("http");
const { Server } = require("socket.io");

const app = require("./app");
const connectDB = require("./config/db");
const socketAuth = require("./middleware/socketAuth");

const server = http.createServer(app);

// ==========================================
// CORS CONFIGURATION
// ==========================================

const productionOrigin = process.env.FRONTEND_URL;

const allowedOrigin = (origin, callback) => {
  if (!origin) {
    return callback(null, true);
  }

  // Allow configured production frontend
  if (origin === productionOrigin) {
    return callback(null, true);
  }

  // Allow preview deployments belonging to this Vercel project
  const vercelPreviewPattern =
    /^https:\/\/[a-z0-9-]+-pulse-works-ai\.vercel\.app$/i;

  if (vercelPreviewPattern.test(origin)) {
    return callback(null, true);
  }

  // Allow localhost during development
  if (
    process.env.NODE_ENV !== "production" &&
    origin === "http://localhost:5173"
  ) {
    return callback(null, true);
  }

  return callback(new Error("Not allowed by CORS"));
};

if (!productionOrigin && process.env.NODE_ENV === "production") {
  throw new Error("FRONTEND_URL must be configured in production.");
}

// ==========================================
// SOCKET.IO CONFIGURATION
// ==========================================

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

// ==========================================
// SOCKET CONNECTION
// ==========================================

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

// ==========================================
// CONNECT MONGODB AND START SERVER
// ==========================================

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