import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";

import API from "../api/axios";
import "./Auth.css";

function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await API.post("/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      });

      const { user } = response.data;

      // Validate role before storing user information
      if (!["admin", "manager", "employee"].includes(user?.role)) {
        setError("Invalid user role.");
        return;
      }

      // Store user information (JWT remains in HttpOnly cookie)
      localStorage.setItem(
        "pulseworks_user",
        JSON.stringify(user)
      );

      // Redirect according to account role
      if (user.role === "admin") {
        navigate("/dashboard");
      } else if (user.role === "manager") {
        navigate("/dashboard");
      } else if (user.role === "employee") {
        navigate("/employee-dashboard");
      }

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to connect to the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">

      {/* LEFT SECTION */}
      <div className="auth-left">

        <Link to="/" className="auth-logo">
          <span className="logo-icon">P</span>
          PulseWorks<span>-AI</span>
        </Link>

        <div className="auth-left-content">

          <span className="auth-tag">WELCOME BACK</span>

          <h1>
            Manage your work.
            <br />
            <span>Achieve more.</span>
          </h1>

          <p>
            Bring your team, tasks, and productivity together
            in one simple workspace.
          </p>

          <img
            src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1000"
            alt="Modern workspace"
            className="auth-image"
          />

          <div className="auth-quote">
            <p>
              "Great things are done by a series of small things brought together."
            </p>

            <span>— Vincent van Gogh</span>
          </div>

        </div>
      </div>

      {/* RIGHT SECTION */}
      <div className="auth-right">

        <div className="auth-form-container">

          <div className="mobile-auth-logo">

            <Link to="/" className="auth-logo">
              <span className="logo-icon">P</span>
              PulseWorks<span>-AI</span>
            </Link>

          </div>

          <span className="form-label">
            YOUR WORKSPACE AWAITS
          </span>

          <h2>Welcome back!</h2>

          <p className="form-description">
            Sign in with your admin, manager or employee credentials.
          </p>

          <form onSubmit={handleLogin}>

            <div className="auth-input-group">
              <label>Email address</label>

              <div className="auth-input-wrapper">
                <Mail size={19} />

                <input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="auth-input-group">
              <label>Password</label>

              <div className="auth-input-wrapper">
                <Lock size={19} />

                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="auth-message">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
              {!loading && <ArrowRight size={18} />}
            </button>

          </form>

          <p className="auth-switch">
            Employee and Manager accounts are created by the administrator.
          </p>

          <Link to="/" className="back-home">
            ← Back to Home
          </Link>

        </div>
      </div>
    </div>
  );
}

export default Login;