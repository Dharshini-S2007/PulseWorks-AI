import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleCheck,
  Clock3,
  LayoutDashboard,
  ListTodo,
  Menu,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  X,
  Zap,
  BarChart3,
  CalendarDays,
} from "lucide-react";

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Landing.css";

function Landing() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const features = [
    {
      icon: <ListTodo />,
      title: "Smart Task Management",
      description: "Create, organize, assign, and track tasks from one simple workspace.",
    },
    {
      icon: <Users />,
      title: "Team Collaboration",
      description: "Keep everyone connected with clear responsibilities and shared progress.",
    },
    {
      icon: <BarChart3 />,
      title: "Productivity Insights",
      description: "Understand your team's performance with clear progress and task statistics.",
    },
    {
      icon: <CalendarDays />,
      title: "Deadline Tracking",
      description: "Stay on schedule with due dates, task priorities, and status updates.",
    },
    {
      icon: <ShieldCheck />,
      title: "Organized Workspace",
      description: "Keep your team's work structured, accessible, and easy to manage.",
    },
    {
      icon: <Zap />,
      title: "Simple Workflow",
      description: "Reduce unnecessary steps and spend more time completing meaningful work.",
    },
  ];

  const steps = [
    {
      number: "01",
      title: "Create your workspace",
      description: "Get started with your account and access your personal workspace.",
    },
    {
      number: "02",
      title: "Create and assign tasks",
      description: "Add tasks, select employees, set priorities, and choose due dates.",
    },
    {
      number: "03",
      title: "Track your progress",
      description: "Monitor task status and keep your team's work moving forward.",
    },
  ];

  const handleLogin = () => navigate("/login");
  const handleSignup = () => navigate("/signup");

  return (
    <div className="landing-page">

      {/* NAVBAR */}
      <header className="landing-navbar">
        <div className="landing-nav-container">

          <a href="#home" className="landing-logo">
            <div className="landing-logo-icon">
              <LayoutDashboard size={23} />
            </div>
            <span>
              PulseWorks<span className="landing-logo-ai">.AI</span>
            </span>
          </a>

          <nav className={`landing-nav-links ${menuOpen ? "active" : ""}`}>
            <a href="#home" onClick={() => setMenuOpen(false)}>Home</a>
            <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
            <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How It Works</a>
            <a href="#about" onClick={() => setMenuOpen(false)}>About</a>

            <div className="landing-mobile-nav-buttons">
              <button className="landing-nav-login" onClick={handleLogin}>
                Login
              </button>
              <button className="landing-nav-signup" onClick={handleSignup}>
                Get Started <ArrowRight size={16} />
              </button>
            </div>
          </nav>

          <div className="landing-nav-actions">
            <button className="landing-nav-login" onClick={handleLogin}>
              Login
            </button>
            <button className="landing-nav-signup" onClick={handleSignup}>
              Get Started <ArrowRight size={16} />
            </button>
          </div>

          <button
            className="landing-mobile-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X size={25} /> : <Menu size={25} />}
          </button>

        </div>
      </header>

      {/* HERO SECTION */}
      <section className="landing-hero-section" id="home">
        <div className="landing-hero-container">

          <div className="landing-hero-content">
            <div className="landing-hero-badge">
              <Sparkles size={15} />
              <span>Smarter work starts here</span>
            </div>

            <h1>
              Bring your team's
              <span className="landing-hero-highlight"> work together.</span>
            </h1>

            <p className="landing-hero-description">
              Plan tasks, manage your team, and track progress with one
              simple workspace. Make every workday more organized and productive.
            </p>

            <div className="landing-hero-buttons">
              <button className="landing-hero-primary-button" onClick={handleSignup}>
                Get Started Free
                <ArrowRight size={18} />
              </button>

              <a href="#features" className="landing-hero-secondary-button">
                Explore Features
                <ArrowUpRight size={17} />
              </a>
            </div>

            <div className="landing-hero-trust">
              <div className="landing-trust-icon">
                <CheckCircle2 size={18} />
              </div>
              <span>
                Simple workflows. Better collaboration. Clear progress.
              </span>
            </div>
          </div>

          {/* HERO IMAGE */}
          <div className="landing-hero-visual">
            <div className="landing-hero-image-wrapper">

              <img
                src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1100&q=85"
                alt="Team collaborating in a modern workspace"
                className="landing-hero-image"
              />

              <div className="landing-image-overlay"></div>

              {/* PRODUCTIVITY CARD */}
              <div className="landing-floating-card landing-productivity-card">
                <div className="landing-floating-card-icon">
                  <Target size={20} />
                </div>

                <div className="landing-productivity-text">
                  <p>Team productivity</p>
                  <h3>On track!</h3>
                </div>

                <span className="landing-productivity-percent">+24%</span>
              </div>

              {/* TASK CARD */}
              <div className="landing-floating-card landing-task-card">
                <div className="landing-task-card-top">
                  <span className="landing-task-card-label">
                    Today's progress
                  </span>
                  <CircleCheck size={19} />
                </div>

                <h3>12 of 16 tasks</h3>

                <div className="landing-progress-track">
                  <div className="landing-progress-fill"></div>
                </div>

                <span className="landing-progress-caption">
                  75% completed
                </span>
              </div>

            </div>

            <div className="landing-hero-decoration landing-decoration-one"></div>
            <div className="landing-hero-decoration landing-decoration-two"></div>
          </div>

        </div>
      </section>

      {/* STATS SECTION */}
      <section className="landing-stats-section">
        <div className="landing-stats-container">

          <div className="landing-stat-item">
            <div className="landing-stat-icon"><Users size={21} /></div>
            <div>
              <h3>One workspace</h3>
              <p>For your entire team</p>
            </div>
          </div>

          <div className="landing-stat-item">
            <div className="landing-stat-icon"><ListTodo size={21} /></div>
            <div>
              <h3>Clear tasks</h3>
              <p>Organized workflows</p>
            </div>
          </div>

          <div className="landing-stat-item">
            <div className="landing-stat-icon"><Clock3 size={21} /></div>
            <div>
              <h3>Better planning</h3>
              <p>Stay ahead of deadlines</p>
            </div>
          </div>

          <div className="landing-stat-item">
            <div className="landing-stat-icon"><BarChart3 size={21} /></div>
            <div>
              <h3>Visible progress</h3>
              <p>Track every achievement</p>
            </div>
          </div>

        </div>
      </section>

      {/* FEATURES */}
      <section className="landing-features-section" id="features">
        <div className="landing-section-container">

          <div className="landing-section-heading">
            <span className="landing-section-label">WHAT WE OFFER</span>

            <h2>
              Everything your team needs
              <span> to work better.</span>
            </h2>

            <p>
              From planning tasks to tracking progress, manage your team's
              everyday work without unnecessary complexity.
            </p>
          </div>

          <div className="landing-features-grid">
            {features.map((feature, index) => (
              <div className="landing-feature-card" key={index}>
                <div className="landing-feature-icon">{feature.icon}</div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <div className="landing-feature-card-arrow">
                  <ArrowUpRight size={19} />
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="landing-workflow-section" id="how-it-works">
        <div className="landing-workflow-container">

          <div className="landing-workflow-image">
            <img
              src="https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1000&q=85"
              alt="Team planning and discussing their work"
            />

            <div className="landing-workflow-image-caption">
              <Sparkles size={19} />
              <span>Make teamwork feel effortless.</span>
            </div>
          </div>

          <div className="landing-workflow-content">
            <span className="landing-section-label">HOW IT WORKS</span>

            <h2>
              A simpler way to
              <span> get things done.</span>
            </h2>

            <p className="landing-workflow-description">
              Start with a simple workflow and bring clarity to your team's
              everyday responsibilities.
            </p>

            <div className="landing-workflow-steps">
              {steps.map((step) => (
                <div className="landing-workflow-step" key={step.number}>
                  <div className="landing-step-number">{step.number}</div>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </div>
                </div>
              ))}
            </div>

            <button className="landing-workflow-button" onClick={handleSignup}>
              Start your workspace
              <ArrowRight size={18} />
            </button>
          </div>

        </div>
      </section>

      {/* DASHBOARD PREVIEW */}
      <section className="landing-dashboard-section" id="about">
        <div className="landing-section-container">

          <div className="landing-section-heading">
            <span className="landing-section-label">YOUR WORKSPACE</span>

            <h2>
              Your work, clearly
              <span> organized.</span>
            </h2>

            <p>
              Get a clear overview of tasks, deadlines, and team progress
              from one central dashboard.
            </p>
          </div>

          <div className="landing-dashboard-preview">

            <div className="landing-preview-sidebar">
              <div className="landing-preview-logo">
                <div className="landing-preview-logo-icon">
                  <LayoutDashboard size={18} />
                </div>
                <span>PulseWorks</span>
              </div>

              <div className="landing-preview-menu-item selected">
                <LayoutDashboard size={17} /> Dashboard
              </div>

              <div className="landing-preview-menu-item">
                <ListTodo size={17} /> My Tasks
              </div>

              <div className="landing-preview-menu-item">
                <Users size={17} /> Team
              </div>

              <div className="landing-preview-menu-item">
                <CalendarDays size={17} /> Calendar
              </div>
            </div>

            <div className="landing-preview-main">

              <div className="landing-preview-header">
                <div>
                  <h3>Good morning!</h3>
                  <p>Here's what's happening with your work today.</p>
                </div>
                <div className="landing-preview-avatar">D</div>
              </div>

              <div className="landing-preview-stats">

                <div className="landing-preview-stat-card">
                  <div className="landing-preview-stat-icon purple">
                    <ListTodo size={19} />
                  </div>
                  <p>Total Tasks</p>
                  <h3>24</h3>
                  <span>Across your workspace</span>
                </div>

                <div className="landing-preview-stat-card">
                  <div className="landing-preview-stat-icon green">
                    <CircleCheck size={19} />
                  </div>
                  <p>Completed</p>
                  <h3>16</h3>
                  <span>Tasks finished</span>
                </div>

                <div className="landing-preview-stat-card">
                  <div className="landing-preview-stat-icon orange">
                    <Clock3 size={19} />
                  </div>
                  <p>Pending</p>
                  <h3>08</h3>
                  <span>Tasks remaining</span>
                </div>

              </div>

              <div className="landing-preview-task-area">
                <div className="landing-preview-task-heading">
                  <h3>Recent Tasks</h3>
                  <span>View all</span>
                </div>

                <div className="landing-preview-task-row">
                  <div className="landing-preview-task-name">
                    <span className="landing-task-dot purple-dot"></span>
                    Website redesign
                  </div>
                  <span className="landing-preview-status completed">Completed</span>
                  <span className="landing-preview-task-date">Dec 05</span>
                </div>

                <div className="landing-preview-task-row">
                  <div className="landing-preview-task-name">
                    <span className="landing-task-dot orange-dot"></span>
                    Update documentation
                  </div>
                  <span className="landing-preview-status progress">In Progress</span>
                  <span className="landing-preview-task-date">Dec 07</span>
                </div>

                <div className="landing-preview-task-row">
                  <div className="landing-preview-task-name">
                    <span className="landing-task-dot green-dot"></span>
                    Prepare project report
                  </div>
                  <span className="landing-preview-status pending">Pending</span>
                  <span className="landing-preview-task-date">Dec 09</span>
                </div>
              </div>

            </div>
          </div>

          <p className="landing-preview-note">
            * This is a sample dashboard preview.
          </p>

        </div>
      </section>

      {/* VALUE SECTION */}
      <section className="landing-value-section">
        <div className="landing-value-container">

          <div className="landing-value-content">
            <span className="landing-section-label">WORK WITH CLARITY</span>

            <h2>
              Less confusion.
              <span> More meaningful progress.</span>
            </h2>

            <p>
              Bring tasks, people, and progress together. Give your team
              the clarity it needs to focus on what matters.
            </p>

            <div className="landing-value-points">
              <div><CheckCircle2 size={19} /> Easy task organization</div>
              <div><CheckCircle2 size={19} /> Clear task ownership</div>
              <div><CheckCircle2 size={19} /> Better progress visibility</div>
            </div>

            <button className="landing-value-button" onClick={handleSignup}>
              Get Started Today
              <ArrowRight size={18} />
            </button>
          </div>

          <div className="landing-value-image">
            <img
              src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1000&q=85"
              alt="Colleagues working together"
            />
          </div>

        </div>
      </section>

      {/* FINAL CTA */}
      <section className="landing-cta-section">
        <div className="landing-cta-content">

          <div className="landing-cta-icon">
            <Sparkles size={25} />
          </div>

          <h2>
            Ready to make work
            <span> flow better?</span>
          </h2>

          <p>
            Bring your tasks and team together with PulseWorks-AI.
            Start building a more organized workflow today.
          </p>

          <button className="landing-cta-button" onClick={handleSignup}>
            Create Your Account
            <ArrowRight size={19} />
          </button>

          <span className="landing-cta-small-text">
            Your team's next chapter starts here.
          </span>

        </div>
      </section>

      {/* FOOTER */}
      <footer className="landing-footer">
        <div className="landing-footer-container">

          <div className="landing-footer-brand">
            <a href="#home" className="landing-logo">
              <div className="landing-logo-icon">
                <LayoutDashboard size={22} />
              </div>
              <span>
                PulseWorks<span className="landing-logo-ai">.AI</span>
              </span>
            </a>

            <p>
              A simpler workspace for better task management,
              team collaboration, and productivity.
            </p>
          </div>

          <div className="landing-footer-links">
            <h4>Explore</h4>
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
          </div>

          <div className="landing-footer-links">
            <h4>Account</h4>
            <button onClick={handleLogin}>Login</button>
            <button onClick={handleSignup}>Create Account</button>
          </div>

          <div className="landing-footer-links">
            <h4>Product</h4>
            <span>Task Management</span>
            <span>Team Collaboration</span>
            <span>Productivity Tracking</span>
          </div>

        </div>

        <div className="landing-footer-bottom">
          <p>© 2026 PulseWorks-AI. All rights reserved.</p>
          <p>Designed for better teamwork.</p>
        </div>
      </footer>

    </div>
  );
}

export default Landing;