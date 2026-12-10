const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify authentication using HttpOnly cookie
const protect = async (req, res, next) => {
  try {
    const token = req.cookies?.pulseworks_token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized. Please login."
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select("-password");

    if (!user || user.status !== "Active") {
      return res.status(401).json({
        success: false,
        message: "User account not found or inactive."
      });
    }

    req.user = user;

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token."
    });
  }
};

// Check admin role
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: "Access denied. Admin only."
  });
};

// Reusable role-based authorization
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (req.user && roles.includes(req.user.role)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: "Access denied. You do not have permission."
    });
  };
};

module.exports = {
  protect,
  adminOnly,
  authorizeRoles
};