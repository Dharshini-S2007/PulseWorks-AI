require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const updateAdmin = async () => {
  try {
    const newEmail = process.env.NEW_ADMIN_EMAIL;
    const newPassword = process.env.NEW_ADMIN_PASSWORD;

    if (!newEmail || !newPassword) {
      throw new Error("New admin credentials are missing.");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected.");

    // Find existing admin accounts
    const admins = await User.find({ role: "admin" });

    if (admins.length !== 1) {
      throw new Error(
        `Expected exactly one admin, but found ${admins.length}. No changes made.`
      );
    }

    const admin = admins[0];

    // Prevent email conflicts with another account
    const existingUser = await User.findOne({
      email: newEmail.toLowerCase().trim(),
      _id: { $ne: admin._id }
    });

    if (existingUser) {
      throw new Error(
        "This email is already being used by another account."
      );
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update the existing admin without changing their ID
    admin.email = newEmail.toLowerCase().trim();
    admin.password = hashedPassword;

    await admin.save();

    console.log("Admin account updated successfully!");
    console.log("Admin email:", admin.email);
    console.log("Admin role:", admin.role);
    console.log("Existing admin ID preserved.");

  } catch (error) {
    console.error("Admin update failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

updateAdmin();