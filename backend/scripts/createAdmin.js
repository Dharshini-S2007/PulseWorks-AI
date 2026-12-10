const dotenv = require("dotenv");
dotenv.config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");

const User = require("../models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const ask = (question) => {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
};

const createAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("\nPulseWorks-AI Admin Setup\n");

    const existingAdmin = await User.findOne({ role: "admin" });

    if (existingAdmin) {
      console.log("An Admin account already exists.");
      return;
    }

    const name = await ask("Enter Admin Name: ");
    const email = await ask("Enter Admin Email: ");
    const password = await ask("Enter Admin Password: ");

    if (!name.trim() || !email.trim() || password.length < 8) {
      console.log("Invalid details. Password must be at least 8 characters.");
      return;
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase().trim()
    });

    if (existingUser) {
      console.log("This email is already registered.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: "admin",
      designation: "Administrator"
    });

    console.log("\nAdmin account created successfully!");

  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
    rl.close();
  }
};

createAdmin();