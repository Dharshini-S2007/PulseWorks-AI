import { useState } from "react";
import {
  Sparkles,
  WandSparkles,
  Clipboard,
  RotateCcw,
  LoaderCircle,
  CheckCircle
} from "lucide-react";

import API from "../api/axios";
import "./AIAssistant.css";

function AIAssistant() {
  const [description, setDescription] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleSummarize = async () => {
    if (!description.trim()) {
      setError("Please enter a task description first.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSummary("");

      const response = await API.post("/ai/summarize", {
        description
      });

      setSummary(response.data.summary);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to summarize your task. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);

      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to copy the summary.");
    }
  };

  const handleReset = () => {
    setDescription("");
    setSummary("");
    setError("");
    setCopied(false);
  };

  return (
    <div className="ai-page">

      <header className="ai-header">
        <div>
          <p className="ai-breadcrumb">Workspace / AI Assistant</p>
          <h1>AI Assistant</h1>
          <p className="ai-header-description">
            Make your work simpler with intelligent AI assistance.
          </p>
        </div>

        <div className="ai-header-icon">
          <Sparkles size={30} />
        </div>
      </header>

      <section className="ai-welcome-card">
        <div className="ai-welcome-icon">
          <WandSparkles size={28} />
        </div>

        <div>
          <h2>Your intelligent work companion</h2>
          <p>
            Turn lengthy task descriptions into clear, concise
            summaries using Gemini AI.
          </p>
        </div>
      </section>

      <section className="ai-workspace">

        <div className="ai-section-heading">
          <div>
            <h2>Task Summarizer</h2>
            <p>Enter your task description below.</p>
          </div>

          <span className="ai-powered-badge">
            <Sparkles size={14} />
            Powered by Gemini
          </span>
        </div>

        <div className="ai-input-card">

          <label htmlFor="taskDescription">
            Task Description
          </label>

          <textarea
            id="taskDescription"
            placeholder="Enter your detailed task description here..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setError("");
            }}
            rows={8}
          />

          <div className="ai-input-footer">
            <span>{description.length} characters</span>

            <button
              className="ai-reset-button"
              onClick={handleReset}
              type="button"
            >
              <RotateCcw size={16} />
              Clear
            </button>
          </div>

          {error && (
            <p className="ai-error-message">
              {error}
            </p>
          )}

          <button
            className="ai-summarize-button"
            onClick={handleSummarize}
            disabled={loading}
            type="button"
          >
            {loading ? (
              <>
                <LoaderCircle size={19} className="ai-spinner" />
                Generating Summary...
              </>
            ) : (
              <>
                <Sparkles size={19} />
                AI Summarize
              </>
            )}
          </button>

        </div>

        {summary && (
          <div className="ai-result-card">

            <div className="ai-result-heading">
              <div>
                <CheckCircle size={21} />
                <h2>Generated Summary</h2>
              </div>

              <button
                className="ai-copy-button"
                onClick={handleCopy}
                type="button"
              >
                <Clipboard size={16} />
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>

            <div className="ai-summary-content">
              {summary}
            </div>

            <p className="ai-result-footer">
              Generated successfully using Gemini AI.
            </p>

          </div>
        )}

      </section>

      <footer className="ai-footer">
        © 2026 PulseWorks-AI. All rights reserved.
      </footer>

    </div>
  );
}

export default AIAssistant;