const Task = require("../models/Task");
const User = require("../models/User");
const Team = require("../models/Team");
const Project = require("../models/Project");
const mongoose = require("mongoose");
const logger = require("../utils/logger");

const { createActivity } = require("./activityController");

// Escape special characters in search
const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validStatuses = [
  "Pending",
  "In Progress",
  "In Review",
  "Completed"
];

const validPriorities = ["Low", "Medium", "High"];

// Remove duplicate recipient IDs
const uniqueRecipients = (...ids) => [
  ...new Set(
    ids
      .filter(Boolean)
      .map(id => id.toString())
  )
];

// Validate employee, team and project assignment
const validateAssignment = async ({
  assignedEmployee,
  teamId,
  projectId,
  user
}) => {
  if (!mongoose.Types.ObjectId.isValid(assignedEmployee)) {
    return { error: "Invalid employee ID." };
  }

  const employee = await User.findOne({
    _id: assignedEmployee,
    role: "employee",
    status: "Active"
  });

  if (!employee) {
    return { error: "Active employee not found." };
  }

  let team = null;
  let project = null;

  if (teamId) {
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return { error: "Invalid team ID." };
    }

    team = await Team.findOne({
      _id: teamId,
      status: "Active"
    });

    if (!team) {
      return { error: "Active team not found." };
    }

    const isMember = team.members.some(
      id => id.toString() === assignedEmployee.toString()
    );

    if (!isMember) {
      return {
        error: "Assigned employee must belong to the selected team."
      };
    }
  }

  if (projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return { error: "Invalid project ID." };
    }

    project = await Project.findById(projectId);

    if (!project) {
      return { error: "Project not found." };
    }

    if (
      user.role === "manager" &&
      project.projectManager.toString() !== user._id.toString()
    ) {
      return {
        error: "You can only assign tasks to your own projects."
      };
    }

    if (teamId) {
      const teamBelongsToProject = project.teams.some(
        id => id.toString() === teamId.toString()
      );

      if (!teamBelongsToProject) {
        return {
          error: "Selected team does not belong to this project."
        };
      }
    } else {
      const employeeBelongsToProject = await Team.exists({
        _id: { $in: project.teams },
        members: assignedEmployee,
        status: "Active"
      });

      if (!employeeBelongsToProject) {
        return {
          error: "Assigned employee must belong to a team in this project."
        };
      }
    }
  }

  return { employee, team, project };
};

// Recalculate project progress using completed tasks
const updateProjectProgress = async (projectId) => {
  if (!projectId) return;

  const totalTasks = await Task.countDocuments({
    project: projectId
  });

  if (totalTasks === 0) {
    await Project.findByIdAndUpdate(projectId, {
      progress: 0
    });

    return;
  }

  const completedTasks = await Task.countDocuments({
    project: projectId,
    status: "Completed"
  });

  const progress = Math.round(
    (completedTasks / totalTasks) * 100
  );

  await Project.findByIdAndUpdate(projectId, {
    progress
  });
};

// ==========================================
// CREATE TASK - ADMIN AND MANAGER
// ==========================================

const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      assignedEmployee,
      priority,
      dueDate,
      attachment,
      project,
      team
    } = req.body;

    if (!title || !description || !assignedEmployee || !dueDate) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required task details."
      });
    }

    if (priority && !validPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task priority."
      });
    }

    if (isNaN(Date.parse(dueDate))) {
      return res.status(400).json({
        success: false,
        message: "Invalid due date."
      });
    }

    const assignment = await validateAssignment({
      assignedEmployee,
      teamId: team,
      projectId: project,
      user: req.user
    });

    if (assignment.error) {
      return res.status(400).json({
        success: false,
        message: assignment.error
      });
    }

    const task = await Task.create({
      title,
      description,
      assignedEmployee,
      priority: priority || "Medium",
      dueDate,
      attachment,
      project: project || null,
      team: team || null,
      createdBy: req.user._id
    });

    if (project) {
      await updateProjectProgress(project);
    }

    const populatedTask = await Task.findById(task._id)
      .populate("assignedEmployee", "name email designation")
      .populate("createdBy", "name email")
      .populate("project", "name status progress")
      .populate("team", "name");

    // ACTIVITY: TASK CREATED
    await createActivity({
      req,
      activityType: "TASK_CREATED",
      message: `A new task "${task.title}" was created and assigned to ${assignment.employee.name}.`,
      recipients: uniqueRecipients(
        assignedEmployee,
        req.user._id
      ),
      targetTask: task._id,
      targetProject: project || null,
      targetTeam: team || null
    });

    // ACTIVITY: TASK ASSIGNED
    await createActivity({
      req,
      activityType: "TASK_ASSIGNED",
      message: `The task "${task.title}" was assigned to you.`,
      recipients: uniqueRecipients(assignedEmployee),
      targetTask: task._id,
      targetProject: project || null,
      targetTeam: team || null
    });

    logger.info("Task created successfully", {
      taskId: task._id.toString(),
      createdBy: req.user._id.toString(),
      assignedEmployee: assignedEmployee.toString(),
      role: req.user.role
    });

    res.status(201).json({
      success: true,
      message: "Task created successfully!",
      task: populatedTask
    });

  } catch (error) {
    logger.error("Create task failed", {
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to create task.",
      error: error.message
    });
  }
};

// ==========================================
// GET TASKS
// ==========================================

const getTasks = async (req, res) => {
  try {
    const {
      search = "",
      status,
      priority,
      project,
      team,
      page = 1,
      limit = 10
    } = req.query;

    const currentPage = Math.max(parseInt(page, 10) || 1, 1);

    const pageLimit = Math.min(
      Math.max(parseInt(limit, 10) || 10, 1),
      100
    );

    const filter = {};

    if (req.user.role === "employee") {
      filter.assignedEmployee = req.user._id;
    } else if (req.user.role === "manager") {
      filter.createdBy = req.user._id;
    }

    if (search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
        { title: { $regex: safeSearch, $options: "i" } },
        { description: { $regex: safeSearch, $options: "i" } }
      ];
    }

    if (status) {
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task status filter."
        });
      }

      filter.status = status;
    }

    if (priority) {
      if (!validPriorities.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task priority filter."
        });
      }

      filter.priority = priority;
    }

    if (project) {
      if (!mongoose.Types.ObjectId.isValid(project)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project ID."
        });
      }

      filter.project = project;
    }

    if (team) {
      if (!mongoose.Types.ObjectId.isValid(team)) {
        return res.status(400).json({
          success: false,
          message: "Invalid team ID."
        });
      }

      filter.team = team;
    }

    const totalTasks = await Task.countDocuments(filter);

    const tasks = await Task.find(filter)
      .populate("assignedEmployee", "name email designation")
      .populate("createdBy", "name email")
      .populate("project", "name status progress")
      .populate("team", "name")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit);

    res.status(200).json({
      success: true,
      totalTasks,
      currentPage,
      totalPages: Math.ceil(totalTasks / pageLimit),
      tasks
    });

  } catch (error) {
    logger.error("Fetch tasks failed", {
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to fetch tasks.",
      error: error.message
    });
  }
};

// ==========================================
// GET SINGLE TASK
// ==========================================

const getTaskById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID."
      });
    }

    const task = await Task.findById(req.params.id)
      .populate("assignedEmployee", "name email designation")
      .populate("createdBy", "name email")
      .populate("project", "name status progress")
      .populate("team", "name");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found."
      });
    }

    if (
      req.user.role === "employee" &&
      task.assignedEmployee._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot access another employee's task."
      });
    }

    if (
      req.user.role === "manager" &&
      task.createdBy._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot access another manager's task."
      });
    }

    res.status(200).json({
      success: true,
      task
    });

  } catch (error) {
    logger.error("Fetch task by ID failed", {
      taskId: req.params.id,
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to fetch task.",
      error: error.message
    });
  }
};

// ==========================================
// UPDATE TASK
// ==========================================

const updateTask = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID."
      });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found."
      });
    }

    // Save old values for comparison
    const oldProjectId = task.project
      ? task.project.toString()
      : null;

    const oldEmployeeId = task.assignedEmployee.toString();
    const oldStatus = task.status;
    const oldPriority = task.priority;

    // Employee can update only their own task status
    if (req.user.role === "employee") {
      if (oldEmployeeId !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "You cannot update another employee's task."
        });
      }

      const submittedFields = Object.keys(req.body);

      if (
        submittedFields.length !== 1 ||
        submittedFields[0] !== "status"
      ) {
        return res.status(403).json({
          success: false,
          message: "Employees can update only task status."
        });
      }

      if (!validStatuses.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task status."
        });
      }

      task.status = req.body.status;
    }

    // Manager can update only tasks created by them
    else if (req.user.role === "manager") {
      if (task.createdBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "You cannot update another manager's task."
        });
      }

      const {
        title,
        description,
        assignedEmployee,
        priority,
        status,
        dueDate,
        attachment,
        project,
        team
      } = req.body;

      const newEmployee = assignedEmployee || task.assignedEmployee;
      const newTeam = team !== undefined ? team : task.team;
      const newProject = project !== undefined ? project : task.project;

      if (
        assignedEmployee !== undefined ||
        team !== undefined ||
        project !== undefined
      ) {
        const assignment = await validateAssignment({
          assignedEmployee: newEmployee,
          teamId: newTeam,
          projectId: newProject,
          user: req.user
        });

        if (assignment.error) {
          return res.status(400).json({
            success: false,
            message: assignment.error
          });
        }

        task.assignedEmployee = newEmployee;
        task.team = newTeam || null;
        task.project = newProject || null;
      }

      if (title !== undefined) task.title = title;
      if (description !== undefined) task.description = description;

      if (priority !== undefined) {
        if (!validPriorities.includes(priority)) {
          return res.status(400).json({
            success: false,
            message: "Invalid task priority."
          });
        }

        task.priority = priority;
      }

      if (status !== undefined) {
        if (!validStatuses.includes(status)) {
          return res.status(400).json({
            success: false,
            message: "Invalid task status."
          });
        }

        task.status = status;
      }

      if (dueDate !== undefined) {
        if (isNaN(Date.parse(dueDate))) {
          return res.status(400).json({
            success: false,
            message: "Invalid due date."
          });
        }

        task.dueDate = dueDate;
      }

      if (attachment !== undefined) task.attachment = attachment;
    }

    // Admin can update any task
    else if (req.user.role === "admin") {
      const {
        title,
        description,
        assignedEmployee,
        priority,
        status,
        dueDate,
        attachment,
        project,
        team
      } = req.body;

      const newEmployee = assignedEmployee || task.assignedEmployee;
      const newTeam = team !== undefined ? team : task.team;
      const newProject = project !== undefined ? project : task.project;

      if (
        assignedEmployee !== undefined ||
        team !== undefined ||
        project !== undefined
      ) {
        const assignment = await validateAssignment({
          assignedEmployee: newEmployee,
          teamId: newTeam,
          projectId: newProject,
          user: req.user
        });

        if (assignment.error) {
          return res.status(400).json({
            success: false,
            message: assignment.error
          });
        }

        task.assignedEmployee = newEmployee;
        task.team = newTeam || null;
        task.project = newProject || null;
      }

      if (title !== undefined) task.title = title;
      if (description !== undefined) task.description = description;

      if (priority !== undefined) {
        if (!validPriorities.includes(priority)) {
          return res.status(400).json({
            success: false,
            message: "Invalid task priority."
          });
        }

        task.priority = priority;
      }

      if (status !== undefined) {
        if (!validStatuses.includes(status)) {
          return res.status(400).json({
            success: false,
            message: "Invalid task status."
          });
        }

        task.status = status;
      }

      if (dueDate !== undefined) {
        if (isNaN(Date.parse(dueDate))) {
          return res.status(400).json({
            success: false,
            message: "Invalid due date."
          });
        }

        task.dueDate = dueDate;
      }

      if (attachment !== undefined) task.attachment = attachment;
    }

    await task.save();

    // Update progress for old and new projects
    if (oldProjectId) {
      await updateProjectProgress(oldProjectId);
    }

    if (task.project) {
      await updateProjectProgress(task.project);
    }

    // Determine changed values
    const newEmployeeId = task.assignedEmployee.toString();
    const newStatus = task.status;
    const newPriority = task.priority;

    const employeeChanged = oldEmployeeId !== newEmployeeId;
    const statusChanged = oldStatus !== newStatus;
    const priorityChanged = oldPriority !== newPriority;

    const recipients = uniqueRecipients(
      req.user._id,
      task.createdBy,
      oldEmployeeId,
      newEmployeeId
    );

    // ACTIVITY: TASK ASSIGNED
    if (employeeChanged) {
      await createActivity({
        req,
        activityType: "TASK_ASSIGNED",
        message: `The task "${task.title}" was reassigned to another employee.`,
        recipients,
        targetTask: task._id,
        targetProject: task.project,
        targetTeam: task.team
      });
    }

    // ACTIVITY: TASK STATUS CHANGED
    if (statusChanged) {
      await createActivity({
        req,
        activityType: "TASK_STATUS_CHANGED",
        message: `The task "${task.title}" status changed from ${oldStatus} to ${newStatus}.`,
        recipients,
        targetTask: task._id,
        targetProject: task.project,
        targetTeam: task.team
      });
    }

    // ACTIVITY: TASK PRIORITY CHANGED
    if (priorityChanged) {
      await createActivity({
        req,
        activityType: "TASK_PRIORITY_CHANGED",
        message: `The task "${task.title}" priority changed from ${oldPriority} to ${newPriority}.`,
        recipients,
        targetTask: task._id,
        targetProject: task.project,
        targetTeam: task.team
      });
    }

    // ACTIVITY: OTHER TASK DETAILS UPDATED
    const otherFieldsChanged = [
      "title",
      "description",
      "dueDate",
      "attachment",
      "project",
      "team"
    ].some(field => req.body[field] !== undefined);

    if (
      otherFieldsChanged &&
      !employeeChanged &&
      !statusChanged &&
      !priorityChanged
    ) {
      await createActivity({
        req,
        activityType: "TASK_UPDATED",
        message: `The task "${task.title}" details were updated.`,
        recipients,
        targetTask: task._id,
        targetProject: task.project,
        targetTeam: task.team
      });
    }

    const updatedTask = await Task.findById(task._id)
      .populate("assignedEmployee", "name email designation")
      .populate("createdBy", "name email")
      .populate("project", "name status progress")
      .populate("team", "name");

    logger.info("Task updated successfully", {
      taskId: task._id.toString(),
      updatedBy: req.user._id.toString(),
      role: req.user.role,
      employeeChanged,
      statusChanged,
      priorityChanged
    });

    if (statusChanged) {
      logger.info("Task status changed", {
        taskId: task._id.toString(),
        oldStatus,
        newStatus
      });
    }

    if (priorityChanged) {
      logger.info("Task priority changed", {
        taskId: task._id.toString(),
        oldPriority,
        newPriority
      });
    }

    if (employeeChanged) {
      logger.info("Task reassigned", {
        taskId: task._id.toString(),
        oldEmployeeId,
        newEmployeeId
      });
    }

    res.status(200).json({
      success: true,
      message: "Task updated successfully!",
      task: updatedTask
    });

  } catch (error) {
    logger.error("Update task failed", {
      taskId: req.params.id,
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to update task.",
      error: error.message
    });
  }
};

// ==========================================
// DELETE TASK - ADMIN ONLY
// ==========================================

const deleteTask = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID."
      });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found."
      });
    }

    const projectId = task.project;

    await task.deleteOne();

    if (projectId) {
      await updateProjectProgress(projectId);
    }

    logger.info("Task deleted successfully", {
      taskId: req.params.id,
      deletedBy: req.user._id.toString(),
      role: req.user.role
    });

    res.status(200).json({
      success: true,
      message: "Task deleted successfully."
    });

  } catch (error) {
    logger.error("Delete task failed", {
      taskId: req.params.id,
      message: error.message,
      stack: error.stack,
      userId: req.user?._id?.toString()
    });

    res.status(500).json({
      success: false,
      message: "Failed to delete task.",
      error: error.message
    });
  }
};

module.exports = {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask
};