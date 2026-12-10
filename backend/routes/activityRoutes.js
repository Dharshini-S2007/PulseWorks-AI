const express = require("express");
const router = express.Router();

const activityController = require("../controllers/activityController");
const authMiddleware = require("../middleware/authMiddleware");

// Protect all activity routes
router.use(authMiddleware.protect);

// Get activity feed
router.get("/", activityController.getActivities);

// Get notifications
router.get("/notifications", activityController.getNotifications);

// Mark notification as read
router.put(
  "/notifications/:id/read",
  activityController.markNotificationRead
);

module.exports = router;