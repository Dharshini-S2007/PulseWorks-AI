const Activity = require("../models/Activity");
const logger = require("../utils/logger");

// ==========================================
// CREATE ACTIVITY AND SEND REAL-TIME NOTIFICATION
// ==========================================

const createActivity = async ({
  req,
  activityType,
  message,
  recipients = [],
  targetUser = null,
  targetTeam = null,
  targetProject = null,
  targetTask = null
}) => {
  try {
    const activity = await Activity.create({
      activityType,
      message,
      performedBy: req.user._id,
      recipients,
      targetUser,
      targetTeam,
      targetProject,
      targetTask
    });

    logger.info("Activity created successfully", {
      activityId: activity._id.toString(),
      activityType,
      performedBy: req.user._id.toString(),
      recipientCount: recipients.length
    });

    // Send real-time notification
    const io = req.app.get("io");

    if (io) {
      const populatedActivity = await Activity.findById(activity._id)
        .populate("performedBy", "name email role")
        .populate("targetUser", "name email")
        .populate("targetTeam", "name")
        .populate("targetProject", "name")
        .populate("targetTask", "title");

      recipients.forEach((recipientId) => {
        const room = `user:${recipientId.toString()}`;

        io.to(room).emit("newNotification", populatedActivity);
      });

      logger.info("Real-time notifications emitted", {
        activityId: activity._id.toString(),
        recipientCount: recipients.length
      });
    }

    return activity;

  } catch (error) {
    logger.error("Activity creation failed", {
      message: error.message,
      stack: error.stack,
      activityType
    });

    return null;
  }
};


// ==========================================
// GET RECENT ACTIVITIES
// ==========================================

const getActivities = async (req, res) => {
  try {
    const activities = await Activity.find({
      recipients: req.user._id
    })
      .populate("performedBy", "name email role")
      .populate("targetUser", "name email")
      .populate("targetTeam", "name")
      .populate("targetProject", "name")
      .populate("targetTask", "title")
      .sort({ createdAt: -1, _id: -1 })
      .limit(20);

    logger.info("Activities fetched successfully", {
      userId: req.user._id.toString(),
      count: activities.length
    });

    res.status(200).json({
      success: true,
      count: activities.length,
      activities
    });

  } catch (error) {
    logger.error("Fetch activities failed", {
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to fetch activities.",
      error: error.message
    });
  }
};


// ==========================================
// GET NOTIFICATIONS
// ==========================================

const getNotifications = async (req, res) => {
  try {
    const userId = req.user._id;

    // Retrieve notifications for logged-in user
    const notifications = await Activity.find({
      recipients: userId
    })
      .populate("performedBy", "name email role")
      .populate("targetUser", "name email")
      .populate("targetTeam", "name")
      .populate("targetProject", "name")
      .populate("targetTask", "title")
      .sort({ createdAt: -1, _id: -1 })
      .limit(50);

    // Calculate unread notifications
    const unreadCount = await Activity.countDocuments({
      recipients: userId,
      readBy: { $ne: userId }
    });

    logger.info("Notifications fetched successfully", {
      userId: userId.toString(),
      notificationCount: notifications.length,
      unreadCount
    });

    res.status(200).json({
      success: true,
      unreadCount,
      notifications
    });

  } catch (error) {
    logger.error("Fetch notifications failed", {
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to fetch notifications.",
      error: error.message
    });
  }
};


// ==========================================
// MARK NOTIFICATION AS READ
// ==========================================

const markNotificationRead = async (req, res) => {
  try {
    const notification = await Activity.findOneAndUpdate(
      {
        _id: req.params.id,
        recipients: req.user._id
      },
      {
        $addToSet: {
          readBy: req.user._id
        }
      },
      {
        new: true
      }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    logger.info("Notification marked as read", {
      notificationId: notification._id.toString(),
      userId: req.user._id.toString()
    });

    res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification
    });

  } catch (error) {
    logger.error("Mark notification as read failed", {
      notificationId: req.params.id,
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to update notification.",
      error: error.message
    });
  }
};


// ==========================================
// EXPORT FUNCTIONS
// ==========================================

module.exports = {
  createActivity,
  getActivities,
  getNotifications,
  markNotificationRead
};