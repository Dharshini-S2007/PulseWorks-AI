const express = require("express");
const router = express.Router();

const { getDashboardStats } = require("../controllers/dashboardController");
const { protect } = require("../middleware/authMiddleware");

// All authenticated users can access their own dashboard statistics
router.get("/stats", protect, getDashboardStats);

module.exports = router;