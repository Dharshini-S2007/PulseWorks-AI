const express = require("express");

const router = express.Router();

const {
  loginUser,
  logoutUser,
  getProfile
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Login
router.post("/login", loginUser);

// Logout
router.post("/logout", logoutUser);

// Get authenticated user's details
router.get("/me", protect, getProfile);

// Keep existing profile endpoint for compatibility
router.get("/profile", protect, getProfile);

module.exports = router;