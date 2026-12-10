const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    startDate: {
      type: Date,
      required: true
    },

    endDate: {
      type: Date,
      required: true
    },

    // Project manager
    projectManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // Teams working on this project
    teams: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Team"
      }
    ],

    status: {
      type: String,
      enum: ["Planning", "Active", "On Hold", "Completed"],
      default: "Planning"
    },

    // Project completion percentage
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    }
  },
  {
    timestamps: true
  }
);

// Validate project dates
projectSchema.pre("validate", function () {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate("endDate", "End date cannot be before start date.");
  }
});

// Prevent duplicate teams in a project
projectSchema.path("teams").validate(function (teams) {
  return new Set(teams.map(id => id.toString())).size === teams.length;
}, "A team cannot be assigned twice to the same project.");

module.exports = mongoose.model("Project", projectSchema);