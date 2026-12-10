const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const logger = require("./utils/logger");

const app = express();

// Trust Render's reverse proxy
app.set("trust proxy", 1);

// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigin =
  process.env.FRONTEND_URL ||
  (process.env.NODE_ENV !== "production"
    ? "http://localhost:5173"
    : null);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header
      // such as server-to-server and health checks.
      if (!origin) {
        return callback(null, true);
      }

      if (origin === allowedOrigin) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());

// ==========================================
// WINSTON HTTP REQUEST LOGGER
// ==========================================

app.use((req, res, next) => {
  const startTime = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - startTime;

    logger.info("HTTP Request", {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip
    });
  });

  next();
});

// ==========================================
// HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
  res.send("PulseWorks-AI Backend Running Successfully!");
});

// ==========================================
// TEST API
// ==========================================

app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "PulseWorks-AI API is working!"
  });
});

// ==========================================
// IMPORT ROUTES
// ==========================================

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const taskRoutes = require("./routes/taskRoutes");
const aiRoutes = require("./routes/aiRoutes");
const teamRoutes = require("./routes/teamRoutes");
const projectRoutes = require("./routes/projectRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const activityRoutes = require("./routes/activityRoutes");

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/activities", activityRoutes);

// ==========================================
// GLOBAL ERROR LOGGER
// ==========================================

app.use((err, req, res, next) => {
  logger.error("Application Error", {
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl
  });

  if (res.headersSent) {
    return next(err);
  }

  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed by CORS."
    });
  }

  res.status(err.status || 500).json({
    success: false,
    message: err.status ? err.message : "Internal Server Error"
  });
});

module.exports = app;