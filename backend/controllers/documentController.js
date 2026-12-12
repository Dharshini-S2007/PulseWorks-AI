const mongoose = require("mongoose");

const Document = require("../models/Document");
const Team = require("../models/Team");

const getAccessibleTeam = require("../utils/teamAccess");
const getPineconeIndex = require("../config/pinecone");

const {
  extractPdfText,
  chunkText,
  chunkDocumentPages
} = require("../utils/pdfProcessor");

const {
  EMBEDDING_DIMENSIONS,
  generateChunkEmbeddings
} = require("../utils/embeddingService");

const {
  uploadPdfToCloudinary,
  deletePdfFromCloudinary
} = require("../utils/cloudinaryPdfService");

const PINECONE_UPSERT_BATCH_SIZE = 100;

// 1. Get teams accessible to the logged-in user
const getDocumentTeams = async (req, res) => {
  try {
    let teams;

    if (req.user.role === "admin") {
      teams = await Team.find({
        status: "Active"
      }).select("name description teamLeader members");
    } else {
      teams = await Team.find({
        status: "Active",
        $or: [
          { members: req.user._id },
          { teamLeader: req.user._id }
        ]
      }).select("name description teamLeader members");
    }

    return res.status(200).json({
      success: true,
      teams
    });
  } catch (error) {
    console.error("Document teams error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch accessible teams."
    });
  }
};

// 2. Get documents belonging to an accessible team
const getDocuments = async (req, res) => {
  try {
    const { teamId } = req.query;

    if (!teamId) {
      return res.status(400).json({
        success: false,
        message: "Please select a team."
      });
    }

    const team = await getAccessibleTeam(req.user, teamId);

    if (!team) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this team."
      });
    }

    const documents = await Document.find({
      tenantId: team._id,
      status: "completed"
    })
      .populate("uploadedBy", "name email")
      .sort({ createdAt: -1 })
      .select("-vectorIds");

    return res.status(200).json({
      success: true,
      documents
    });
  } catch (error) {
    console.error("Get documents error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch documents."
    });
  }
};

// 3. Upload and process a PDF
const uploadDocument = async (req, res) => {
  let cloudinaryResult = null;
  let document = null;

  try {
    const { teamId } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF file."
      });
    }

    if (
      req.file.mimetype !== "application/pdf" ||
      !req.file.buffer
    ) {
      return res.status(400).json({
        success: false,
        message: "Please upload a valid PDF file."
      });
    }

    const team = await getAccessibleTeam(req.user, teamId);

    if (!team) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this team."
      });
    }

    console.log("\n========== PDF PROCESSING ==========");
    console.log("Filename:", req.file.originalname);
    console.log("File size:", req.file.size);
    console.log("Tenant/Team ID:", String(team._id));

    // Extract PDF text with per-page structure
    const extractionResult = await extractPdfText(req.file.buffer);

    const {
      text,
      pages,
      pageCount,
      extractionMethod
    } = extractionResult;

    console.log("Extraction method:", extractionMethod);
    console.log("PDF pages:", pageCount);
    console.log("Extracted characters:", text?.length || 0);

    if (Array.isArray(pages)) {
      pages.forEach((p) => {
        console.log(
          `Page ${p.pageNumber} summary: source=${p.source}, chars=${p.text?.length || 0}`
        );
      });
    }

    const readableText = (text || "").trim();

    if (!readableText || readableText.length < 30) {
      return res.status(422).json({
        success: false,
        message: "Unable to extract readable text from this PDF."
      });
    }

    // Generate page-aware, row-preserving chunks
    let structuredChunks;

    if (Array.isArray(pages) && pages.length > 0) {
      structuredChunks = chunkDocumentPages(pages, {
        chunkSize: 1400,
        overlap: 250,
        filename: req.file.originalname
      });
    } else {
      const plainChunks = chunkText(readableText, 1400, 250);
      structuredChunks = plainChunks.map((chunkBody, index) => ({
        chunkIndex: index,
        pageNumber: 1,
        hasTableRows: false,
        text: `[Document: ${req.file.originalname}]\n${chunkBody}`
      }));
    }

    console.log("Generated chunks:", structuredChunks.length);
    structuredChunks.forEach((c) => {
      console.log(
        `Chunk ${c.chunkIndex}: page=${c.pageNumber}, hasTableRows=${c.hasTableRows}, chars=${c.text.length}`
      );
    });

    if (structuredChunks.length === 0 || structuredChunks.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Invalid number of PDF text chunks."
      });
    }

    // Generate embeddings
    const embeddings = await generateChunkEmbeddings(
      structuredChunks.map((c) => c.text)
    );

    if (
      !Array.isArray(embeddings) ||
      embeddings.length !== structuredChunks.length
    ) {
      throw new Error("Embedding generation failed.");
    }

    embeddings.forEach((embedding, index) => {
      if (
        !Array.isArray(embedding) ||
        embedding.length !== EMBEDDING_DIMENSIONS
      ) {
        throw new Error(`Invalid embedding for chunk ${index}.`);
      }
    });

    // Upload PDF to Cloudinary
    cloudinaryResult = await uploadPdfToCloudinary(
      req.file.buffer,
      req.file.originalname
    );

    // Save MongoDB document
    document = await Document.create({
      filename: req.file.originalname,
      originalName: req.file.originalname,
      cloudinaryUrl: cloudinaryResult.url,
      cloudinaryPublicId: cloudinaryResult.publicId,
      resourceType: cloudinaryResult.resourceType,
      mimeType: req.file.mimetype,
      size: cloudinaryResult.size,
      uploadedBy: req.user._id,
      tenantId: team._id,
      pageCount,
      chunkCount: structuredChunks.length,
      status: "processing"
    });

    // Prepare Pinecone records with page & table metadata
    const records = structuredChunks.map((chunk, index) => ({
      id: `${document._id}_${chunk.chunkIndex}`,
      values: embeddings[index],
      metadata: {
        tenantId: String(team._id),
        documentId: String(document._id),
        filename: req.file.originalname,
        chunkIndex: chunk.chunkIndex,
        totalChunks: structuredChunks.length,
        pageNumber: chunk.pageNumber,
        hasTableRows: Boolean(chunk.hasTableRows),
        text: chunk.text
      }
    }));

    document.vectorIds = records.map((record) => record.id);

    const pineconeIndex = getPineconeIndex();
    const namespace = pineconeIndex.namespace(String(team._id));

    for (let i = 0; i < records.length; i += PINECONE_UPSERT_BATCH_SIZE) {
      const batch = records.slice(i, i + PINECONE_UPSERT_BATCH_SIZE);
      await namespace.upsert({ records: batch });
    }

    console.log("Pinecone vectors uploaded:", records.length);

    document.status = "completed";
    await document.save();

    console.log("PDF processing completed successfully.");
    console.log("========== END PDF PROCESSING ==========\n");

    return res.status(201).json({
      success: true,
      message: "PDF uploaded and processed successfully.",
      document: {
        id: document._id,
        filename: document.originalName,
        pageCount: document.pageCount,
        chunkCount: document.chunkCount,
        status: document.status,
        uploadedAt: document.createdAt
      }
    });
  } catch (error) {
    console.error(
      "Document upload error:",
      error.stack || error.message
    );

    if (document && document.vectorIds?.length > 0) {
      try {
        const pineconeIndex = getPineconeIndex();

        await pineconeIndex
          .namespace(String(document.tenantId))
          .deleteMany({
            ids: document.vectorIds
          });
      } catch (cleanupError) {
        console.error("Pinecone cleanup error:", cleanupError.message);
      }
    }

    if (document) {
      try {
        await Document.findByIdAndDelete(document._id);
      } catch (cleanupError) {
        console.error("MongoDB cleanup error:", cleanupError.message);
      }
    }

    if (cloudinaryResult) {
      try {
        await deletePdfFromCloudinary(cloudinaryResult.publicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup error:", cleanupError.message);
      }
    }

    const statusCode =
      error.status === 429 || error.isQuotaExceeded
        ? 429
        : error.status === 503
          ? 503
          : 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode !== 500
          ? error.message
          : "Failed to upload and process the PDF."
    });
  }
};

// 4. Delete a document from Pinecone, Cloudinary and MongoDB
const deleteDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID."
      });
    }

    const document = await Document.findById(documentId);

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found."
      });
    }

    // Check team access
    const team = await getAccessibleTeam(
      req.user,
      String(document.tenantId)
    );

    if (!team) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this team."
      });
    }

    // Check deletion permission
    const isAdmin = req.user.role === "admin";

    const isTeamLeader =
      String(team.teamLeader) === String(req.user._id);

    const isUploader =
      String(document.uploadedBy) === String(req.user._id);

    if (!isAdmin && !isTeamLeader && !isUploader) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to delete this document."
      });
    }

    console.log("\n========== DOCUMENT DELETION ==========");
    console.log("Document:", document.originalName);

    // Step 1: Delete Pinecone vectors
    if (document.vectorIds?.length > 0) {
      const pineconeIndex = getPineconeIndex();

      await pineconeIndex
        .namespace(String(document.tenantId))
        .deleteMany({
          ids: document.vectorIds
        });

      console.log("Pinecone vectors deleted.");
    }

    // Step 2: Delete Cloudinary PDF
    if (document.cloudinaryPublicId) {
      await deletePdfFromCloudinary(document.cloudinaryPublicId);

      console.log("Cloudinary PDF deleted.");
    }

    // Step 3: Delete MongoDB record
    await Document.findByIdAndDelete(document._id);

    console.log("MongoDB document deleted.");
    console.log("========== END DOCUMENT DELETION ==========\n");

    return res.status(200).json({
      success: true,
      message: "Document deleted successfully."
    });
  } catch (error) {
    console.error(
      "Document deletion error:",
      error.stack || error.message
    );

    return res.status(500).json({
      success: false,
      message:
        "Document deletion could not be completed. Please retry."
    });
  }
};

module.exports = {
  uploadDocument,
  getDocumentTeams,
  getDocuments,
  deleteDocument
};