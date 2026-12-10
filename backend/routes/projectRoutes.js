const express = require("express");
const router = express.Router();

const {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject
} = require("../controllers/projectController");

const {
  protect,
  adminOnly,
  authorizeRoles
} = require("../middleware/authMiddleware");

// Admin and Manager can create projects
router.post(
  "/",
  protect,
  authorizeRoles("admin", "manager"),
  createProject
);

// Admin, Manager and Employee can view permitted projects
router.get("/", protect, getProjects);

router.get("/:id", protect, getProjectById);

// Admin and Manager can update projects
router.put(
  "/:id",
  protect,
  authorizeRoles("admin", "manager"),
  updateProject
);

// Admin only can delete projects
router.delete("/:id", protect, adminOnly, deleteProject);

module.exports = router;