import { useEffect, useState } from "react";
import {
  FileText,
  UploadCloud,
  FolderOpen,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Trash2
} from "lucide-react";

import API from "../api/axios";
import "./DocumentManagement.css";

function DocumentManagement() {
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [documents, setDocuments] = useState([]);

  const [selectedFile, setSelectedFile] = useState(null);

  const [loadingTeams, setLoadingTeams] = useState(true);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [deletingId, setDeletingId] = useState(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // 1. Fetch accessible teams
  useEffect(() => {
    const fetchTeams = async () => {
      try {
        setLoadingTeams(true);

        const response = await API.get("/documents/teams");

        const accessibleTeams = response.data.teams || [];

        setTeams(accessibleTeams);

        if (accessibleTeams.length > 0) {
          setSelectedTeam(String(accessibleTeams[0]._id));
        }
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Unable to load teams."
        );
      } finally {
        setLoadingTeams(false);
      }
    };

    fetchTeams();
  }, []);

  // 2. Fetch documents
  useEffect(() => {
    if (!selectedTeam) {
      setDocuments([]);
      return;
    }

    const fetchDocuments = async () => {
      try {
        setLoadingDocuments(true);
        setError("");

        const response = await API.get("/documents", {
          params: {
            teamId: selectedTeam
          }
        });

        setDocuments(response.data.documents || []);

      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Unable to load documents."
        );
      } finally {
        setLoadingDocuments(false);
      }
    };

    fetchDocuments();
  }, [selectedTeam, refreshKey]);

  // 3. Upload PDF
  const handleUpload = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!selectedTeam) {
      setError("Please select a team.");
      return;
    }

    if (!selectedFile) {
      setError("Please select a PDF file.");
      return;
    }

    if (selectedFile.type !== "application/pdf") {
      setError("Only PDF files are allowed.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("PDF size must be less than 10 MB.");
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();

      formData.append("teamId", selectedTeam);
      formData.append("file", selectedFile);

      const response = await API.post(
        "/documents/upload",
        formData
      );

      setMessage(
        response.data.message ||
        "PDF uploaded successfully."
      );

      setSelectedFile(null);

      const fileInput = document.getElementById(
        "document-file"
      );

      if (fileInput) {
        fileInput.value = "";
      }

      setRefreshKey((prev) => prev + 1);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "PDF upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  };

  // 4. Delete document
  const handleDelete = async (document) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${document.originalName}"?\n\nThis will remove the PDF and its AI search data permanently.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(document._id);
      setMessage("");
      setError("");

      const response = await API.delete(
        `/documents/${document._id}`
      );

      setMessage(
        response.data.message ||
        "Document deleted successfully."
      );

      // Remove deleted document from the current list
      setDocuments((prev) =>
        prev.filter((item) => item._id !== document._id)
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete document. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  };

  // 5. Format file size
  const formatFileSize = (bytes) => {
    if (!bytes) return "0 KB";

    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // 6. Format upload date
  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

  return (
    <div className="document-page">

      {/* Header */}
      <header className="document-header">
        <div>
          <span className="document-breadcrumb">
            Workspace / Documents
          </span>

          <h1>Document Management</h1>

          <p>
            Upload, organize and access your team's PDF documents.
          </p>
        </div>

        <div className="document-header-icon">
          <FolderOpen size={26} />
        </div>
      </header>

      {/* Messages */}
      {message && (
        <div className="document-alert document-success">
          <CheckCircle2 size={19} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="document-alert document-error">
          <AlertCircle size={19} />
          <span>{error}</span>
        </div>
      )}

      {/* Team Selection */}
      <section className="document-team-card">
        <div className="document-section-title">
          <Users size={21} />

          <div>
            <h2>Select Team</h2>
            <p>Choose a team to manage its documents.</p>
          </div>
        </div>

        {loadingTeams ? (
          <div className="document-loading">
            <Loader2
              className="document-spinner"
              size={20}
            />
            Loading teams...
          </div>
        ) : teams.length === 0 ? (
          <p className="document-empty">
            No accessible teams found.
          </p>
        ) : (
          <select
            className="document-team-select"
            value={selectedTeam}
            onChange={(e) => {
              setSelectedTeam(e.target.value);
              setMessage("");
              setError("");
            }}
          >
            {teams.map((team) => (
              <option key={team._id} value={team._id}>
                {team.name}
              </option>
            ))}
          </select>
        )}
      </section>

      {/* Upload Section */}
      <section className="document-upload-card">
        <div className="document-section-title">
          <UploadCloud size={22} />

          <div>
            <h2>Upload PDF Document</h2>

            <p>
              Upload a PDF to make it available for AI-powered
              document questions.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpload}>
          <label
            htmlFor="document-file"
            className="document-dropzone"
          >
            <UploadCloud size={38} />

            <strong>
              {selectedFile
                ? selectedFile.name
                : "Choose a PDF file"}
            </strong>

            <span>
              Click here to browse your files
            </span>

            <small>
              PDF only · Maximum size 10 MB
            </small>
          </label>

          <input
            id="document-file"
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(e) => {
              setSelectedFile(e.target.files?.[0] || null);
              setMessage("");
              setError("");
            }}
          />

          <button
            type="submit"
            className="document-upload-button"
            disabled={
              uploading ||
              !selectedTeam ||
              !selectedFile
            }
          >
            {uploading ? (
              <>
                <Loader2
                  size={18}
                  className="document-spinner"
                />
                Processing PDF...
              </>
            ) : (
              <>
                <UploadCloud size={18} />
                Upload Document
              </>
            )}
          </button>
        </form>
      </section>

      {/* Document List */}
      <section className="document-list-section">
        <div className="document-list-heading">
          <div className="document-section-title">
            <FileText size={22} />

            <div>
              <h2>Uploaded Documents</h2>

              <p>
                {documents.length} document
                {documents.length !== 1 ? "s" : ""} available
              </p>
            </div>
          </div>

          {selectedTeam && (
            <button
              className="document-refresh-button"
              onClick={() => setRefreshKey((prev) => prev + 1)}
              type="button"
              title="Refresh documents"
              disabled={loadingDocuments}
            >
              <RefreshCw
                size={17}
                className={loadingDocuments ? "document-spinner" : ""}
              />
              Refresh
            </button>
          )}
        </div>

        {loadingDocuments ? (
          <div className="document-loading">
            <Loader2
              size={22}
              className="document-spinner"
            />
            Loading documents...
          </div>
        ) : documents.length === 0 ? (
          <div className="document-empty-card">
            <FolderOpen size={42} />

            <h3>No documents uploaded yet</h3>

            <p>
              Upload your first PDF document for this team.
            </p>
          </div>
        ) : (
          <div className="document-grid">
            {documents.map((document) => (
              <article
                className="document-item"
                key={document._id}
              >
                <div className="document-item-top">
                  <div className="document-file-icon">
                    <FileText size={25} />
                  </div>

                  <span className="document-status">
                    <CheckCircle2 size={14} />
                    Processed
                  </span>
                </div>

                <h3 title={document.originalName}>
                  {document.originalName}
                </h3>

                <div className="document-details">
                  <span>
                    {formatFileSize(document.size)}
                  </span>

                  <span>
                    {document.pageCount} pages
                  </span>

                  <span>
                    {document.chunkCount} chunks
                  </span>
                </div>

                <div className="document-item-footer">
                  <span>
                    Uploaded by{" "}
                    {document.uploadedBy?.name || "Unknown"}
                  </span>

                  <span>
                    {formatDate(document.createdAt)}
                  </span>
                </div>

                {/* Delete Button */}
                <button
                  type="button"
                  className="document-delete-button"
                  onClick={() => handleDelete(document)}
                  disabled={deletingId !== null}
                >
                  {deletingId === document._id ? (
                    <>
                      <Loader2
                        size={17}
                        className="document-spinner"
                      />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 size={17} />
                      Delete Document
                    </>
                  )}
                </button>

              </article>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}

export default DocumentManagement;