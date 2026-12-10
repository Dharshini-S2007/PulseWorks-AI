const express = require("express");
const router = express.Router();

const {
  createEmployee,
  createManager,
  getUsers,
  getEmployees,
  updateUser,
  updateEmployee,
  deleteUser,
  deleteEmployee,
  uploadProfileImage
} = require("../controllers/userController");

const { protect, adminOnly,authorizeRoles } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

// Create employee - Admin only
router.post("/", protect, adminOnly, createEmployee);

// Create manager - Admin only
router.post("/manager", protect, adminOnly, createManager);

// Get all users with search, filters and pagination
router.get("/all", protect, adminOnly, getUsers);

// Get employees - Admin only
router.get("/", protect, authorizeRoles("admin", "manager"), getEmployees);

// Upload employee profile image
router.put(
  "/:id/profile-image",
  protect,
  adminOnly,
  upload.single("profileImage"),
  uploadProfileImage
);

// Update any user - Admin only
router.put("/manage/:id", protect, adminOnly, updateUser);

// Update employee - Admin only (existing endpoint)
router.put("/:id", protect, adminOnly, updateEmployee);

// Delete any user - Admin only
router.delete("/manage/:id", protect, adminOnly, deleteUser);

// Delete employee - Admin only (existing endpoint)
router.delete("/:id", protect, adminOnly, deleteEmployee);

module.exports = router;