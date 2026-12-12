import { useEffect, useState } from "react";
import {
  Bot,
  Send,
  FileText,
  Users,
  Loader2,
  MessageSquare,
  AlertCircle,
  Sparkles
} from "lucide-react";

import API from "../api/axios";
import "./DocumentQA.css";

function DocumentQA() {
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState([]);

  const [loadingTeams, setLoadingTeams] = useState(true);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchTeams = async () => {
      try {
        const response = await API.get("/documents/teams");
        const accessibleTeams = response.data.teams || [];

        setTeams(accessibleTeams);

        if (accessibleTeams.length > 0) {
          setSelectedTeam(String(accessibleTeams[0]._id));
        }
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load teams."
        );
      } finally {
        setLoadingTeams(false);
      }
    };

    fetchTeams();
  }, []);

  const handleAsk = async (e) => {
    e.preventDefault();

    if (!selectedTeam) {
      setError("Please select a team.");
      return;
    }

    if (!question.trim()) {
      setError("Please enter a question.");
      return;
    }

    try {
      setAsking(true);
      setError("");
      setAnswer("");
      setSources([]);

      const response = await API.post("/document-qa/ask", {
        teamId: selectedTeam,
        question: question.trim()
      });

      setAnswer(response.data.answer || "No answer received.");
      setSources(response.data.sources || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to get an answer. Please try again."
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="document-qa-page">

      <header className="document-qa-header">
        <div>
          <span className="document-qa-breadcrumb">
            Workspace / AI Assistant
          </span>

          <h1>AI Document Assistant</h1>

          <p>
            Ask questions and get answers from your team's uploaded PDFs.
          </p>
        </div>

        <div className="document-qa-header-icon">
          <Bot size={28} />
        </div>
      </header>

      {error && (
        <div className="document-qa-error">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      <section className="document-qa-team-card">
        <div className="document-qa-section-title">
          <Users size={21} />

          <div>
            <h2>Select Team</h2>
            <p>Choose the team whose documents you want to search.</p>
          </div>
        </div>

        {loadingTeams ? (
          <p>Loading teams...</p>
        ) : teams.length === 0 ? (
          <p>No accessible teams found.</p>
        ) : (
          <select
            value={selectedTeam}
            onChange={(e) => {
              setSelectedTeam(e.target.value);
              setAnswer("");
              setSources([]);
              setError("");
            }}
            className="document-qa-team-select"
          >
            {teams.map((team) => (
              <option key={team._id} value={team._id}>
                {team.name}
              </option>
            ))}
          </select>
        )}
      </section>

      <section className="document-qa-chat-card">

        <div className="document-qa-welcome">
          <div className="document-qa-bot-icon">
            <Sparkles size={27} />
          </div>

          <h2>Ask Your Documents</h2>

          <p>
            Ask anything about the PDFs uploaded by your team.
            The AI will search the documents and generate an answer.
          </p>
        </div>

        <form onSubmit={handleAsk} className="document-qa-form">
          <textarea
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value);
              setError("");
            }}
            placeholder="Example: What are the main topics discussed in the document?"
            rows={4}
            maxLength={2000}
            disabled={asking || !selectedTeam}
          />

          <div className="document-qa-form-footer">
            <span>{question.length}/2000 characters</span>

            <button
              type="submit"
              disabled={
                asking ||
                !question.trim() ||
                !selectedTeam
              }
            >
              {asking ? (
                <>
                  <Loader2 size={18} className="document-qa-spinner" />
                  Searching...
                </>
              ) : (
                <>
                  <Send size={17} />
                  Ask AI
                </>
              )}
            </button>
          </div>
        </form>

        {asking && (
          <div className="document-qa-loading">
            <Loader2 size={24} className="document-qa-spinner" />
            Searching your team's documents...
          </div>
        )}

        {answer && (
          <div className="document-qa-answer">
            <div className="document-qa-answer-heading">
              <Bot size={21} />
              <h3>AI Answer</h3>
            </div>

            <p>{answer}</p>
          </div>
        )}

        {sources.length > 0 && (
          <div className="document-qa-sources">
            <div className="document-qa-answer-heading">
              <FileText size={20} />
              <h3>Reference Sources</h3>
            </div>

            {sources.map((source, index) => (
              <div
                className="document-qa-source-item"
                key={`${source.documentId}-${source.chunkIndex}-${index}`}
              >
                <FileText size={19} />

                <div>
                  <strong>{source.filename}</strong>
                  <span>
                    Document section {source.chunkIndex + 1}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {!answer && !asking && (
          <div className="document-qa-empty">
            <MessageSquare size={32} />
            <p>Your AI-generated answers will appear here.</p>
          </div>
        )}

      </section>

    </div>
  );
}

export default DocumentQA;