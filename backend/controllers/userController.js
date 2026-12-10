const User = require("../models/User");
const Task = require("../models/Task");
const Team = require("../models/Team");
const Project = require("../models/Project");

const { createActivity } = require("./activityController");

const bcrypt = require("bcryptjs");
const cloudinary = require("../config/cloudinary");
const logger = require("../utils/logger");

// Escape special characters in search input
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Helper: Create user activity notification
const notifyUser = async (req, user, activityType, message) => {
  await createActivity({
    req,
    activityType,
    message,
    recipients: [user._id],
    targetUser: user._id
  });
};

// Create Employee - Admin only
const createEmployee = async (req, res) => {
  try {
    const { name, email, password, designation } = req.body;

    if (!name || !email || !password || !designation) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already exists."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const employee = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: "employee",
      designation,
      status: "Active"
    });

    await notifyUser(
      req,
      employee,
      "USER_CREATED",
      `Your account has been created by ${req.user.name}.`
    );

    logger.info("Employee created successfully", {
      userId: employee._id,
      createdBy: req.user._id,
      role: employee.role
    });

    return res.status(201).json({
      success: true,
      message: "Employee created successfully.",
      user: {
        _id: employee._id,
        name: employee.name,
        email: employee.email,
        role: employee.role,
        designation: employee.designation,
        status: employee.status
      }
    });

  } catch (error) {
    logger.error("Employee creation failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create Manager - Admin only
const createManager = async (req, res) => {
  try {
    const { name, email, password, designation } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already exists."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const manager = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: "manager",
      designation: designation || "Manager",
      status: "Active"
    });

    await notifyUser(
      req,
      manager,
      "USER_CREATED",
      `Your manager account has been created by ${req.user.name}.`
    );

    logger.info("Manager created successfully", {
      userId: manager._id,
      createdBy: req.user._id,
      role: manager.role
    });

    return res.status(201).json({
      success: true,
      message: "Manager created successfully.",
      user: {
        _id: manager._id,
        name: manager.name,
        email: manager.email,
        role: manager.role,
        designation: manager.designation,
        status: manager.status
      }
    });

  } catch (error) {
    logger.error("Manager creation failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get All Users - Admin only
const getUsers = async (req, res) => {
  try {
    const {
      search = "",
      role,
      status,
      page = 1,
      limit = 10
    } = req.query;

    const currentPage = Math.max(parseInt(page, 10) || 1, 1);

    const pageLimit = Math.min(
      Math.max(parseInt(limit, 10) || 10, 1),
      100
    );

    const filter = {};

    if (role && ["admin", "manager", "employee"].includes(role)) {
      filter.role = role;
    } else if (role) {
      return res.status(400).json({
        success: false,
        message: "Invalid role filter."
      });
    }

    if (status && ["Active", "Inactive"].includes(status)) {
      filter.status = status;
    } else if (status) {
      return res.status(400).json({
        success: false,
        message: "Invalid status filter."
      });
    }

    if (search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { designation: { $regex: safeSearch, $options: "i" } }
      ];
    }

    const totalUsers = await User.countDocuments(filter);

    const users = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit);

    return res.status(200).json({
      success: true,
      totalUsers,
      currentPage,
      totalPages: Math.ceil(totalUsers / pageLimit),
      users
    });

  } catch (error) {
    logger.error("Fetching users failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get Employees
const getEmployees = async (req, res) => {
  try {
    const employees = await User.find({
      role: "employee"
    })
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: employees.length,
      employees
    });

  } catch (error) {
    logger.error("Fetching employees failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update User - Admin only
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      name,
      email,
      password,
      designation,
      role,
      status
    } = req.body;

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const previousStatus = user.status;

    if (name !== undefined) {
      user.name = name;
    }

    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();

      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: id }
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email already exists."
        });
      }

      user.email = normalizedEmail;
    }

    if (designation !== undefined) {
      user.designation = designation;
    }

    if (role !== undefined) {
      if (!["admin", "manager", "employee"].includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user role."
        });
      }

      user.role = role;
    }

    if (status !== undefined) {
      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be Active or Inactive."
        });
      }

      user.status = status;
    }

    if (password !== undefined && password !== "") {
      if (password.length < 8) {
        return res.status(400).json({
          success: false,
          message: "Password must contain at least 8 characters."
        });
      }

      user.password = await bcrypt.hash(password, 12);
    }

    await user.save();

    if (previousStatus !== user.status) {
      if (user.status === "Active") {
        await notifyUser(
          req,
          user,
          "USER_ACTIVATED",
          `Your account was activated by ${req.user.name}.`
        );
      } else {
        await notifyUser(
          req,
          user,
          "USER_DEACTIVATED",
          `Your account was deactivated by ${req.user.name}.`
        );
      }
    } else {
      await notifyUser(
        req,
        user,
        "USER_UPDATED",
        `Your account details were updated by ${req.user.name}.`
      );
    }

    logger.info("User updated successfully", {
      userId: user._id,
      updatedBy: req.user._id,
      role: user.role,
      status: user.status
    });

    return res.status(200).json({
      success: true,
      message: "User updated successfully.",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        designation: user.designation,
        status: user.status
      }
    });

  } catch (error) {
    logger.error("User update failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Existing Update Employee endpoint
const updateEmployee = async (req, res) => {
  try {
    const employee = await User.findOne({
      _id: req.params.id,
      role: "employee"
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    const previousStatus = employee.status;

    const { name, email, password, designation, status } = req.body;

    if (name !== undefined) employee.name = name;
    if (designation !== undefined) employee.designation = designation;

    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();

      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: employee._id }
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email already exists."
        });
      }

      employee.email = normalizedEmail;
    }

    if (status !== undefined) {
      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status."
        });
      }

      employee.status = status;
    }

    if (password) {
      if (password.length < 8) {
        return res.status(400).json({
          success: false,
          message: "Password must contain at least 8 characters."
        });
      }

      employee.password = await bcrypt.hash(password, 12);
    }

    await employee.save();

    if (previousStatus !== employee.status) {
      const activated = employee.status === "Active";

      await notifyUser(
        req,
        employee,
        activated ? "USER_ACTIVATED" : "USER_DEACTIVATED",
        activated
          ? `Your account was activated by ${req.user.name}.`
          : `Your account was deactivated by ${req.user.name}.`
      );
    } else {
      await notifyUser(
        req,
        employee,
        "USER_UPDATED",
        `Your account details were updated by ${req.user.name}.`
      );
    }

    logger.info("Employee updated successfully", {
      userId: employee._id,
      updatedBy: req.user._id,
      status: employee.status
    });

    return res.status(200).json({
      success: true,
      message: "Employee updated successfully.",
      employee: {
        _id: employee._id,
        name: employee.name,
        email: employee.email,
        role: employee.role,
        designation: employee.designation,
        status: employee.status
      }
    });

  } catch (error) {
    logger.error("Employee update failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete User - Admin only
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const assignedTasks = await Task.exists({
      $or: [
        { assignedEmployee: id },
        { createdBy: id }
      ]
    });

    const teamReference = await Team.exists({
      $or: [
        { teamLeader: id },
        { members: id }
      ]
    });

    const projectReference = await Project.exists({
      projectManager: id
    });

    if (assignedTasks || teamReference || projectReference) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete this user because they are still associated with tasks, teams or projects. Reassign these records first."
      });
    }

    if (user.profileImage?.publicId) {
      await cloudinary.uploader.destroy(user.profileImage.publicId);
    }

    await User.findByIdAndDelete(id);

    logger.info("User deleted successfully", {
      deletedUserId: id,
      deletedBy: req.user._id,
      role: user.role
    });

    return res.status(200).json({
      success: true,
      message: "User deleted successfully."
    });

  } catch (error) {
    logger.error("User deletion failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Existing Delete Employee endpoint
const deleteEmployee = async (req, res) => {
  try {
    const employee = await User.findOne({
      _id: req.params.id,
      role: "employee"
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    const assignedTasks = await Task.exists({
      assignedEmployee: employee._id
    });

    const teamReference = await Team.exists({
      $or: [
        { teamLeader: employee._id },
        { members: employee._id }
      ]
    });

    if (assignedTasks || teamReference) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete employee while they are assigned to tasks or teams."
      });
    }

    if (employee.profileImage?.publicId) {
      await cloudinary.uploader.destroy(employee.profileImage.publicId);
    }

    await User.findByIdAndDelete(employee._id);

    logger.info("Employee deleted successfully", {
      deletedUserId: employee._id,
      deletedBy: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: "Employee deleted successfully."
    });

  } catch (error) {
    logger.error("Employee deletion failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Upload or Update Employee Profile Image
const uploadProfileImage = async (req, res) => {
  try {
    const employee = await User.findOne({
      _id: req.params.id,
      role: "employee"
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an image."
      });
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: "pulseworks/profile-images"
    });

    if (employee.profileImage?.publicId) {
      await cloudinary.uploader.destroy(employee.profileImage.publicId);
    }

    employee.profileImage = {
      url: result.secure_url,
      publicId: result.public_id
    };

    await employee.save();

    logger.info("Employee profile image uploaded", {
      userId: employee._id,
      uploadedBy: req.user?._id
    });

    return res.status(200).json({
      success: true,
      message: "Profile image uploaded successfully.",
      profileImage: employee.profileImage
    });

  } catch (error) {
    logger.error("Profile image upload failed", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  createEmployee,
  createManager,
  getUsers,
  getEmployees,
  updateUser,
  updateEmployee,
  deleteUser,
  deleteEmployee,
  uploadProfileImage
};