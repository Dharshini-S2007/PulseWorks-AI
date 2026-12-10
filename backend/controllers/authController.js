const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const logger = require("../utils/logger");

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// Cookie settings
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/"
};

// Login Admin, Manager or Employee
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      logger.warn("Login attempt with missing credentials", {
        ip: req.ip
      });

      return res.status(400).json({
        success: false,
        message: "Please enter email and password."
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({
      email: normalizedEmail
    });

    if (!user) {
      logger.warn("Login failed: User not found", {
        email: normalizedEmail,
        ip: req.ip
      });

      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (user.status !== "Active") {
      logger.warn("Login blocked: Inactive account", {
        userId: user._id,
        email: user.email,
        ip: req.ip
      });

      return res.status(403).json({
        success: false,
        message: "Your account is inactive."
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      logger.warn("Login failed: Incorrect password", {
        userId: user._id,
        email: user.email,
        ip: req.ip
      });

      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const token = generateToken(user._id);

    // Store JWT in an HttpOnly cookie
    res.cookie("pulseworks_token", token, cookieOptions);

    logger.info("User login successful", {
      userId: user._id,
      email: user.email,
      role: user.role,
      ip: req.ip
    });

    return res.status(200).json({
      success: true,
      message: "Login successful!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        designation: user.designation
      }
    });

  } catch (error) {
    logger.error("Login controller error", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: "Login failed."
    });
  }
};

// Logout
const logoutUser = (req, res) => {
  try {
    res.clearCookie("pulseworks_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/"
    });

    logger.info("User logout successful", {
      userId: req.user?._id || null,
      ip: req.ip
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful."
    });

  } catch (error) {
    logger.error("Logout controller error", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: "Logout failed."
    });
  }
};

// Get logged-in user profile
const getProfile = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user
    });

  } catch (error) {
    logger.error("Profile fetch error", {
      message: error.message,
      stack: error.stack
    });

    return res.status(500).json({
      success: false,
      message: "Unable to fetch profile."
    });
  }
};

module.exports = {
  loginUser,
  logoutUser,
  getProfile
};