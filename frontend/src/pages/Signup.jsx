import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";
import "./Auth.css";

function Signup() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSignup = (e) => {
    e.preventDefault();
    setError("");

    const { name, email, password, confirmPassword } = formData;

    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError("Please fill in all the fields.");
      return;
    }

    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    alert("Signup form validated successfully! Backend registration will be connected later.");
    navigate("/login");
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <Link to="/" className="auth-logo">
          <span className="logo-icon">P</span>
          PulseWorks<span>-AI</span>
        </Link>

        <div className="auth-left-content">
          <span className="auth-tag">GET STARTED</span>

          <h1>
            Your team.
            <br />
            Your tasks.
            <br />
            <span>One workspace.</span>
          </h1>

          <p>
            Create your account and bring your team's productivity
            to the next level.
          </p>

          <img
            src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1000"
            alt="Team working together"
            className="auth-image"
          />

          <div className="auth-quote">
            <p>Work better together. Make every task count.</p>
            <span>PulseWorks-AI Workspace</span>
          </div>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-form-container">
          <div className="mobile-auth-logo">
            <Link to="/" className="auth-logo">
              <span className="logo-icon">P</span>
              PulseWorks<span>-AI</span>
            </Link>
          </div>

          <span className="form-label">START YOUR JOURNEY</span>

          <h2>Create your account</h2>
          <p className="form-description">
            Enter your details to get started.
          </p>

          <form onSubmit={handleSignup}>
            <div className="auth-input-group">
              <label>Full name</label>
              <div className="auth-input-wrapper">
                <User size={19} />
                <input
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  value={formData.name}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="auth-input-group">
              <label>Email address</label>
              <div className="auth-input-wrapper">
                <Mail size={19} />
                <input
                  type="email"
                  name="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="auth-input-group">
              <label>Password</label>
              <div className="auth-input-wrapper">
                <Lock size={19} />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={handleChange}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <div className="auth-input-group">
              <label>Confirm password</label>
              <div className="auth-input-wrapper">
                <Lock size={19} />
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {error && <p className="auth-message">{error}</p>}

            <button type="submit" className="auth-submit">
              Create Account <ArrowRight size={18} />
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>

          <Link to="/" className="back-home">
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Signup;