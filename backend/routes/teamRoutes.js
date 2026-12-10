const express = require("express");
const router = express.Router();

const {
  createTeam,
  getTeams,
  getTeamById,
  updateTeam,
  deleteTeam
} = require("../controllers/teamController");

const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

// Admin-only team management
router.post("/", protect, adminOnly, createTeam);

router.get("/", protect, adminOnly, getTeams);

router.get("/:id", protect, adminOnly, getTeamById);

router.put("/:id", protect, adminOnly, updateTeam);

router.delete("/:id", protect, adminOnly, deleteTeam);

module.exports = router;