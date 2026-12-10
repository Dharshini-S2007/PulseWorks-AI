const express = require("express");
const router = express.Router();

const { rateLimit } = require("express-rate-limit");

const { summarizeTask } = require("../controllers/aiController");
const { protect } = require("../middleware/authMiddleware");

// AI API rate limiter
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many AI requests. Please try again after 15 minutes."
  }
});

// Protected AI summarizer route
router.post("/summarize", protect, aiLimiter, summarizeTask);

module.exports = router;