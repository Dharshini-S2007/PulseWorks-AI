const express = require("express");

const router = express.Router();

const {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask
} = require("../controllers/taskController");

const {
  protect,
  adminOnly,
  authorizeRoles
} = require("../middleware/authMiddleware");

// Admin and Manager create tasks
router.post("/", protect, authorizeRoles("admin", "manager"), createTask);

// Authenticated users view tasks permitted by their role
router.get("/", protect, getTasks);

// Authenticated users view permitted individual tasks
router.get("/:id", protect, getTaskById);

// Authorized users update tasks according to their role
router.put("/:id", protect, updateTask);

// Admin only deletes tasks
router.delete("/:id", protect, adminOnly, deleteTask);

module.exports = router;