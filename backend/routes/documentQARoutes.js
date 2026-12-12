const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
  documentQA
} = require("../controllers/documentQAController");

// Ask questions about uploaded PDFs
router.post("/ask", protect, documentQA);

module.exports = router;