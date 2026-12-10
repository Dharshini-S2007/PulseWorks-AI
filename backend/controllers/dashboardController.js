const User = require("../models/User");
const Team = require("../models/Team");
const Project = require("../models/Project");
const Task = require("../models/Task");
const logger = require("../utils/logger");

// GET DASHBOARD STATISTICS
const getDashboardStats = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;

    const now = new Date();

    let stats = {};

    // ADMIN DASHBOARD
    if (role === "admin") {
      const [
        totalUsers,
        activeUsers,
        totalTeams,
        totalProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        pendingTasks,
        inProgressTasks,
        inReviewTasks,
        completedTasks,
        overdueTasks
      ] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ status: "Active" }),
        Team.countDocuments(),
        Project.countDocuments(),
        Project.countDocuments({ status: "Active" }),
        Project.countDocuments({ status: "Completed" }),
        Task.countDocuments(),
        Task.countDocuments({ status: "Pending" }),
        Task.countDocuments({ status: "In Progress" }),
        Task.countDocuments({ status: "In Review" }),
        Task.countDocuments({ status: "Completed" }),
        Task.countDocuments({
          dueDate: { $lt: now },
          status: { $ne: "Completed" }
        })
      ]);

      stats = {
        role,
        totalUsers,
        activeUsers,
        totalTeams,
        totalProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        pendingTasks,
        inProgressTasks,
        inReviewTasks,
        completedTasks,
        overdueTasks
      };
    }

    // MANAGER DASHBOARD
    else if (role === "manager") {
      const [
        totalProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        pendingTasks,
        inProgressTasks,
        inReviewTasks,
        completedTasks,
        overdueTasks
      ] = await Promise.all([
        Project.countDocuments({ projectManager: userId }),
        Project.countDocuments({
          projectManager: userId,
          status: "Active"
        }),
        Project.countDocuments({
          projectManager: userId,
          status: "Completed"
        }),
        Task.countDocuments({ createdBy: userId }),
        Task.countDocuments({
          createdBy: userId,
          status: "Pending"
        }),
        Task.countDocuments({
          createdBy: userId,
          status: "In Progress"
        }),
        Task.countDocuments({
          createdBy: userId,
          status: "In Review"
        }),
        Task.countDocuments({
          createdBy: userId,
          status: "Completed"
        }),
        Task.countDocuments({
          createdBy: userId,
          dueDate: { $lt: now },
          status: { $ne: "Completed" }
        })
      ]);

      stats = {
        role,
        totalProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        pendingTasks,
        inProgressTasks,
        inReviewTasks,
        completedTasks,
        overdueTasks
      };
    }

    // EMPLOYEE DASHBOARD
    else if (role === "employee") {
      const [
        totalTasks,
        pendingTasks,
        inProgressTasks,
        inReviewTasks,
        completedTasks,
        overdueTasks,
        upcomingTasks
      ] = await Promise.all([
        Task.countDocuments({ assignedEmployee: userId }),
        Task.countDocuments({
          assignedEmployee: userId,
          status: "Pending"
        }),
        Task.countDocuments({
          assignedEmployee: userId,
          status: "In Progress"
        }),
        Task.countDocuments({
          assignedEmployee: userId,
          status: "In Review"
        }),
        Task.countDocuments({
          assignedEmployee: userId,
          status: "Completed"
        }),
        Task.countDocuments({
          assignedEmployee: userId,
          dueDate: { $lt: now },
          status: { $ne: "Completed" }
        }),
        Task.countDocuments({
          assignedEmployee: userId,
          dueDate: { $gte: now },
          status: { $ne: "Completed" }
        })
      ]);

      stats = {
        role,
        totalTasks,
        pendingTasks,
        inProgressTasks,
        inReviewTasks,
        completedTasks,
        overdueTasks,
        upcomingTasks
      };
    }

    else {
      logger.warn("Dashboard access denied due to invalid role", {
        userId: userId.toString(),
        role
      });

      return res.status(403).json({
        success: false,
        message: "Invalid user role."
      });
    }

    logger.info("Dashboard statistics fetched successfully", {
      userId: userId.toString(),
      role
    });

    return res.status(200).json({
      success: true,
      message: "Dashboard statistics fetched successfully.",
      stats
    });

  } catch (error) {
    logger.error("Fetch dashboard statistics failed", {
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString(),
      role: req.user?.role
    });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics.",
      error: error.message
    });
  }
};

module.exports = {
  getDashboardStats
};