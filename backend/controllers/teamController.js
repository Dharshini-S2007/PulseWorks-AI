const Team = require("../models/Team");
const User = require("../models/User");
const Project = require("../models/Project");
const Task = require("../models/Task");
const mongoose = require("mongoose");
const logger = require("../utils/logger");

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Validate employee IDs and team leader
const validateTeamMembers = async (members, teamLeader) => {
  if (!Array.isArray(members)) {
    return {
      valid: false,
      message: "Members must be an array."
    };
  }

  const memberIds = members.map(id => id.toString());

  if (memberIds.some(id => !mongoose.Types.ObjectId.isValid(id))) {
    return {
      valid: false,
      message: "Invalid member ID."
    };
  }

  if (new Set(memberIds).size !== memberIds.length) {
    return {
      valid: false,
      message: "Duplicate team members are not allowed."
    };
  }

  if (
    teamLeader &&
    !mongoose.Types.ObjectId.isValid(teamLeader)
  ) {
    return {
      valid: false,
      message: "Invalid team leader ID."
    };
  }

  const allIds = [...memberIds];

  if (teamLeader && !allIds.includes(teamLeader.toString())) {
    allIds.push(teamLeader.toString());
  }

  if (allIds.length > 0) {
    const users = await User.find({
      _id: { $in: allIds },
      role: "employee",
      status: "Active"
    });

    if (users.length !== allIds.length) {
      return {
        valid: false,
        message: "One or more users are invalid or inactive employees."
      };
    }
  }

  return {
    valid: true,
    members: allIds
  };
};


// CREATE TEAM - Admin only
const createTeam = async (req, res) => {
  try {
    const { name, description, teamLeader, members = [] } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Team name is required."
      });
    }

    const validation = await validateTeamMembers(members, teamLeader);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message
      });
    }

    const team = await Team.create({
      name: name.trim(),
      description: description || "",
      teamLeader: teamLeader || null,
      members: validation.members
    });

    const populatedTeam = await Team.findById(team._id)
      .populate("teamLeader", "name email designation")
      .populate("members", "name email designation");

    logger.info("Team created successfully", {
      teamId: team._id,
      teamName: team.name,
      createdBy: req.user?._id
    });

    return res.status(201).json({
      success: true,
      message: "Team created successfully.",
      team: populatedTeam
    });

  } catch (error) {
    if (error.code === 11000) {
      logger.warn("Team creation failed: Duplicate team name", {
        createdBy: req.user?._id
      });
    } else {
      logger.error("Team creation failed", {
        message: error.message,
        stack: error.stack
      });
    }

    return res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message: error.code === 11000
        ? "A team with this name already exists."
        : "Failed to create team.",
      error: error.message
    });
  }
};


// GET ALL TEAMS - Admin only
const getTeams = async (req, res) => {
  try {
    const {
      search = "",
      status,
      page = 1,
      limit = 10
    } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10) || 1);

    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const filter = {};

    if (search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { description: { $regex: safeSearch, $options: "i" } }
      ];
    }

    if (status) {
      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid team status filter."
        });
      }

      filter.status = status;
    }

    const totalTeams = await Team.countDocuments(filter);

    const teams = await Team.find(filter)
      .populate("teamLeader", "name email designation")
      .populate("members", "name email designation")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize);

    return res.status(200).json({
      success: true,
      totalTeams,
      currentPage,
      totalPages: Math.ceil(totalTeams / pageSize),
      teams
    });

  } catch (error) {
    logger.error("Fetching teams failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch teams.",
      error: error.message
    });
  }
};


// GET SINGLE TEAM - Admin only
const getTeamById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid team ID."
      });
    }

    const team = await Team.findById(req.params.id)
      .populate("teamLeader", "name email designation")
      .populate("members", "name email designation");

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found."
      });
    }

    return res.status(200).json({
      success: true,
      team
    });

  } catch (error) {
    logger.error("Fetching team details failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch team.",
      error: error.message
    });
  }
};


// UPDATE TEAM - Admin only
const updateTeam = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid team ID."
      });
    }

    const team = await Team.findById(req.params.id);

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found."
      });
    }

    const { name, description, teamLeader, members, status } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Team name cannot be empty."
        });
      }

      team.name = name.trim();
    }

    if (description !== undefined) {
      team.description = description;
    }

    if (status !== undefined) {
      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid team status."
        });
      }

      team.status = status;
    }

    if (members !== undefined || teamLeader !== undefined) {
      const newMembers = members !== undefined
        ? members
        : team.members.map(id => id.toString());

      const newLeader = teamLeader !== undefined
        ? teamLeader
        : team.teamLeader?.toString() || null;

      const validation = await validateTeamMembers(
        newMembers,
        newLeader
      );

      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: validation.message
        });
      }

      team.members = validation.members;
      team.teamLeader = newLeader || null;
    }

    await team.save();

    const updatedTeam = await Team.findById(team._id)
      .populate("teamLeader", "name email designation")
      .populate("members", "name email designation");

    logger.info("Team updated successfully", {
      teamId: team._id,
      teamName: team.name,
      updatedBy: req.user?._id,
      status: team.status
    });

    return res.status(200).json({
      success: true,
      message: "Team updated successfully.",
      team: updatedTeam
    });

  } catch (error) {
    if (error.code === 11000) {
      logger.warn("Team update failed: Duplicate team name", {
        teamId: req.params.id,
        updatedBy: req.user?._id
      });
    } else {
      logger.error("Team update failed", {
        message: error.message,
        stack: error.stack
      });
    }

    return res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message: error.code === 11000
        ? "A team with this name already exists."
        : "Failed to update team.",
      error: error.message
    });
  }
};


// DELETE TEAM - Admin only
const deleteTeam = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid team ID."
      });
    }

    const team = await Team.findById(req.params.id);

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found."
      });
    }

    const projectExists = await Project.exists({
      teams: team._id
    });

    const taskExists = await Task.exists({
      team: team._id
    });

    if (projectExists || taskExists) {
      return res.status(400).json({
        success: false,
        message: "This team is assigned to a project or task. Remove those assignments before deleting it."
      });
    }

    await team.deleteOne();

    logger.info("Team deleted successfully", {
      teamId: team._id,
      teamName: team.name,
      deletedBy: req.user?._id
    });

    return res.status(200).json({
      success: true,
      message: "Team deleted successfully."
    });

  } catch (error) {
    logger.error("Team deletion failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: "Failed to delete team.",
      error: error.message
    });
  }
};


module.exports = {
  createTeam,
  getTeams,
  getTeamById,
  updateTeam,
  deleteTeam
};