const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Read a cookie directly from the request header
const getCookie = (cookieHeader, cookieName) => {
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(";");

  for (const item of cookies) {
    const separatorIndex = item.indexOf("=");

    if (separatorIndex === -1) continue;

    const name = item.substring(0, separatorIndex).trim();
    const value = item.substring(separatorIndex + 1).trim();

    if (name === cookieName) {
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }

  return null;
};

// Socket.IO authentication middleware
const socketAuth = async (socket, next) => {
  try {
    const cookieHeader = socket.handshake.headers.cookie || "";

    const token = getCookie(cookieHeader, "pulseworks_token");

    if (!token) {
      return next(
        new Error("Authentication required. Please login.")
      );
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.id).select("-password");

    if (!user || user.status !== "Active") {
      return next(
        new Error("User not found or account inactive.")
      );
    }

    socket.user = user;

    console.log("Socket authenticated:", user.name);

    next();

  } catch (error) {
    console.error(
      "Socket authentication failed:",
      error.message
    );

    next(new Error("Invalid or expired authentication token."));
  }
};

module.exports = socketAuth;