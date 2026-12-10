const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    activityType: {
      type: String,
      required: true,
      enum: [
        "USER_CREATED",
        "USER_UPDATED",
        "USER_ACTIVATED",
        "USER_DEACTIVATED",
        "TEAM_CREATED",
        "TEAM_UPDATED",
        "TEAM_MEMBER_ADDED",
        "TEAM_MEMBER_REMOVED",
        "PROJECT_CREATED",
        "PROJECT_UPDATED",
        "PROJECT_STATUS_CHANGED",
        "TASK_CREATED",
        "TASK_ASSIGNED",
        "TASK_UPDATED",
        "TASK_STATUS_CHANGED",
        "TASK_PRIORITY_CHANGED",
        "TASK_DUE_DATE_CHANGED",
        "COMMENT_ADDED"
      ]
    },

    message: {
      type: String,
      required: true,
      trim: true
    },

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    recipients: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ],

    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    targetTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null
    },

    targetProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null
    },

    targetTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      default: null
    },

    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Activity", activitySchema);