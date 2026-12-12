const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const pdfUpload = require("../middleware/pdfUploadMiddleware");

const {
  uploadDocument,
  getDocumentTeams,
  getDocuments,
  deleteDocument
} = require("../controllers/documentController");

// Get accessible teams
router.get("/teams", protect, getDocumentTeams);

// Get documents for selected team
router.get("/", protect, getDocuments);

// Upload PDF
router.post(
  "/upload",
  protect,
  pdfUpload.single("file"),
  uploadDocument
);

// Delete document
router.delete("/:documentId", protect, deleteDocument);

module.exports = router;