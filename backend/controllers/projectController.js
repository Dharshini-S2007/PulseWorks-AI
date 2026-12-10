const Project = require("../models/Project");
const Team = require("../models/Team");
const User = require("../models/User");
const Task = require("../models/Task");
const mongoose = require("mongoose");
const logger = require("../utils/logger");

const validProjectStatuses = [
  "Planning",
  "Active",
  "On Hold",
  "Completed"
];

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Validate project dates
const validateDates = (startDate, endDate) => {
  if (
    !startDate ||
    !endDate ||
    isNaN(Date.parse(startDate)) ||
    isNaN(Date.parse(endDate))
  ) {
    return false;
  }

  return new Date(endDate) >= new Date(startDate);
};

// Validate team IDs
const validateTeams = async (teamIds) => {
  if (!Array.isArray(teamIds)) {
    return "Teams must be an array.";
  }

  if (teamIds.some(id => !mongoose.Types.ObjectId.isValid(id))) {
    return "Invalid team ID.";
  }

  const uniqueIds = [...new Set(
    teamIds.map(id => id.toString())
  )];

  if (uniqueIds.length !== teamIds.length) {
    return "Duplicate teams are not allowed.";
  }

  const validTeams = await Team.find({
    _id: { $in: teamIds },
    status: "Active"
  });

  if (validTeams.length !== teamIds.length) {
    return "One or more teams are invalid or inactive.";
  }

  return null;
};

// CREATE PROJECT - Admin and Manager
const createProject = async (req, res) => {
  try {
    const {
      name,
      description,
      startDate,
      endDate,
      projectManager,
      teams,
      status
    } = req.body;

    if (!name || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "Name, start date and end date are required."
      });
    }

    if (!validateDates(startDate, endDate)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project dates. End date cannot be before start date."
      });
    }

    if (status && !validProjectStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project status."
      });
    }

    const managerId = req.user.role === "manager"
      ? req.user._id
      : projectManager;

    if (!managerId || !mongoose.Types.ObjectId.isValid(managerId)) {
      return res.status(400).json({
        success: false,
        message: "A valid project manager is required."
      });
    }

    const manager = await User.findOne({
      _id: managerId,
      role: "manager",
      status: "Active"
    });

    if (!manager) {
      return res.status(400).json({
        success: false,
        message: "Active project manager not found."
      });
    }

    const teamIds = teams || [];

    const teamError = await validateTeams(teamIds);

    if (teamError) {
      return res.status(400).json({
        success: false,
        message: teamError
      });
    }

    const project = await Project.create({
      name,
      description,
      startDate,
      endDate,
      projectManager: managerId,
      teams: teamIds,
      status: status || "Planning"
    });

    const populatedProject = await Project.findById(project._id)
      .populate("projectManager", "name email designation")
      .populate("teams", "name description");

    logger.info("Project created successfully", {
      projectId: project._id,
      projectName: project.name,
      projectManager: managerId,
      createdBy: req.user._id,
      status: project.status
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project: populatedProject
    });

  } catch (error) {
    logger.error("Project creation failed", {
      message: error.message,
      stack: error.stack,
      createdBy: req.user?._id
    });

    return res.status(500).json({
      success: false,
      message: "Failed to create project.",
      error: error.message
    });
  }
};

// GET PROJECTS
// Admin: all projects
// Manager: their own projects
// Employee: projects assigned to their teams
const getProjects = async (req, res) => {
  try {
    const {
      search = "",
      status,
      page = 1,
      limit = 10
    } = req.query;

    const currentPage = Math.max(
      parseInt(page, 10) || 1,
      1
    );

    const pageLimit = Math.min(
      Math.max(parseInt(limit, 10) || 10, 1),
      100
    );

    const filter = {};

    if (req.user.role === "manager") {
      filter.projectManager = req.user._id;
    }

    if (req.user.role === "employee") {
      const employeeTeams = await Team.find({
        members: req.user._id,
        status: "Active"
      }).select("_id");

      const teamIds = employeeTeams.map(team => team._id);

      filter.teams = { $in: teamIds };
    }

    if (status) {
      if (!validProjectStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project status filter."
        });
      }

      filter.status = status;
    }

    if (search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { description: { $regex: safeSearch, $options: "i" } }
      ];
    }

    const totalProjects = await Project.countDocuments(filter);

    const projects = await Project.find(filter)
      .populate("projectManager", "name email designation")
      .populate("teams", "name description")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit);

    return res.status(200).json({
      success: true,
      totalProjects,
      currentPage,
      totalPages: Math.ceil(totalProjects / pageLimit),
      projects
    });

  } catch (error) {
    logger.error("Fetching projects failed", {
      message: error.message,
      stack: error.stack,
      userId: req.user?._id
    });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch projects.",
      error: error.message
    });
  }
};

// GET SINGLE PROJECT
const getProjectById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID."
      });
    }

    const project = await Project.findById(req.params.id)
      .populate("projectManager", "name email designation")
      .populate("teams", "name description");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found."
      });
    }

    if (
      req.user.role === "manager" &&
      project.projectManager._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot access another manager's project."
      });
    }

    if (req.user.role === "employee") {
      const isMember = await Team.exists({
        _id: { $in: project.teams.map(team => team._id) },
        members: req.user._id,
        status: "Active"
      });

      if (!isMember) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this project."
        });
      }
    }

    return res.status(200).json({
      success: true,
      project
    });

  } catch (error) {
    logger.error("Fetching project details failed", {
      message: error.message,
      stack: error.stack,
      projectId: req.params.id
    });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch project.",
      error: error.message
    });
  }
};

// UPDATE PROJECT - Admin or owning Manager
const updateProject = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID."
      });
    }

    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found."
      });
    }

    if (
      req.user.role === "manager" &&
      project.projectManager.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot update another manager's project."
      });
    }

    const previousStatus = project.status;

    const {
      name,
      description,
      startDate,
      endDate,
      projectManager,
      teams,
      status
    } = req.body;

    const newStartDate = startDate !== undefined
      ? startDate
      : project.startDate;

    const newEndDate = endDate !== undefined
      ? endDate
      : project.endDate;

    if (!validateDates(newStartDate, newEndDate)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project dates. End date cannot be before start date."
      });
    }

    if (name !== undefined) project.name = name;
    if (description !== undefined) project.description = description;
    if (startDate !== undefined) project.startDate = startDate;
    if (endDate !== undefined) project.endDate = endDate;

    if (status !== undefined) {
      if (!validProjectStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project status."
        });
      }

      project.status = status;
    }

    if (teams !== undefined) {
      const teamError = await validateTeams(teams);

      if (teamError) {
        return res.status(400).json({
          success: false,
          message: teamError
        });
      }

      project.teams = teams;
    }

    if (req.user.role === "admin" && projectManager !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(projectManager)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project manager ID."
        });
      }

      const manager = await User.findOne({
        _id: projectManager,
        role: "manager",
        status: "Active"
      });

      if (!manager) {
        return res.status(400).json({
          success: false,
          message: "Active project manager not found."
        });
      }

      project.projectManager = projectManager;
    }

    await project.save();

    const updatedProject = await Project.findById(project._id)
      .populate("projectManager", "name email designation")
      .populate("teams", "name description");

    if (previousStatus !== project.status) {
      logger.info("Project status changed", {
        projectId: project._id,
        projectName: project.name,
        previousStatus,
        newStatus: project.status,
        updatedBy: req.user._id
      });
    } else {
      logger.info("Project updated successfully", {
        projectId: project._id,
        projectName: project.name,
        updatedBy: req.user._id
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully.",
      project: updatedProject
    });

  } catch (error) {
    logger.error("Project update failed", {
      message: error.message,
      stack: error.stack,
      projectId: req.params.id,
      updatedBy: req.user?._id
    });

    return res.status(500).json({
      success: false,
      message: "Failed to update project.",
      error: error.message
    });
  }
};

// DELETE PROJECT - Admin only
const deleteProject = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID."
      });
    }

    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found."
      });
    }

    const assignedTasks = await Task.exists({
      project: project._id
    });

    if (assignedTasks) {
      return res.status(400).json({
        success: false,
        message: "Remove or reassign project tasks before deleting this project."
      });
    }

    await project.deleteOne();

    logger.info("Project deleted successfully", {
      projectId: project._id,
      projectName: project.name,
      deletedBy: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully."
    });

  } catch (error) {
    logger.error("Project deletion failed", {
      message: error.message,
      stack: error.stack,
      projectId: req.params.id,
      deletedBy: req.user?._id
    });

    return res.status(500).json({
      success: false,
      message: "Failed to delete project.",
      error: error.message
    });
  }
};

module.exports = {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject
};