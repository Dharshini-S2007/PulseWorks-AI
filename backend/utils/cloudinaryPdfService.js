const cloudinary = require("../config/cloudinary");
const { Readable } = require("stream");
const crypto = require("crypto");
const path = require("path");

// Upload PDF to Cloudinary
const uploadPdfToCloudinary = (buffer, originalName) => {
  return new Promise((resolve, reject) => {
    const safeName = path
      .basename(originalName, path.extname(originalName))
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 60);

    const publicId = `pulseworks/documents/${safeName}_${crypto.randomUUID()}.pdf`;

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: "raw",
        public_id: publicId
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType: result.resource_type,
          size: result.bytes
        });
      }
    );

    Readable.from(buffer).pipe(uploadStream);
  });
};


// Delete PDF from Cloudinary
const deletePdfFromCloudinary = async (publicId) => {
  if (!publicId) {
    throw new Error("Cloudinary public ID is required.");
  }

  return cloudinary.uploader.destroy(publicId, {
    resource_type: "raw"
  });
};


module.exports = {
  uploadPdfToCloudinary,
  deletePdfFromCloudinary
};