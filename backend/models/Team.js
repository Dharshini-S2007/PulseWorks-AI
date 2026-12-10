const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    // Team leader
    teamLeader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // Employees belonging to this team
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ],

    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active"
    }
  },
  {
    timestamps: true
  }
);

// Prevent duplicate employees in the same team
teamSchema.path("members").validate(function (members) {
  return new Set(members.map(id => id.toString())).size === members.length;
}, "An employee cannot be added twice to the same team.");

module.exports = mongoose.model("Team", teamSchema);