require("dotenv").config();

const readline = require("readline");
const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const User = require("../models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function resetPassword() {
  try {
    await connectDB();

    const email = "employee@pulseworks.ai";

    const user = await User.findOne({ email });

    if (!user) {
      console.log("Employee account not found.");
      process.exit(1);
    }

    rl.question("Enter your new employee password: ", async (password) => {
      if (!password || password.length < 8) {
        console.log("Password must contain at least 8 characters.");
        rl.close();
        process.exit(1);
      }

      user.password = await bcrypt.hash(password, 12);
      await user.save();

      console.log("Employee password reset successfully!");

      rl.close();
      process.exit(0);
    });
  } catch (error) {
    console.error("Error:", error.message);
    rl.close();
    process.exit(1);
  }
}

resetPassword();