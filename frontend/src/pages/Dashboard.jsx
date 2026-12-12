import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  CheckSquare,
  Users,
  UsersRound,
  Settings,
  LogOut,
  Plus,
  Search,
  Clock,
  CircleCheck,
  CircleDashed,
  TrendingUp,
  CalendarDays,
  Menu,
  X,
  Pencil,
  Trash2,
  ClipboardList,
  Sparkles,
  FileText,
  MessageSquareText,
} from "lucide-react";

import API from "../api/axios";
import Notifications from "../components/Notifications";
import socket from "../socket";
import "./Dashboard.css";

function Dashboard() {
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [dashboardStats, setDashboardStats] = useState({});
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // GET LOGGED-IN USER DETAILS
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("pulseworks_user")) || {};
    } catch {
      return {};
    }
  })();

  const userName =
    currentUser.name ||
    currentUser.fullName ||
    "User";

  const userRole = currentUser.role || "employee";

  const roleLabel = {
    admin: "Administrator",
    manager: "Manager",
    employee: "Employee",
  };

  const userInitial = userName.charAt(0).toUpperCase();

  const isAdmin = userRole === "admin";
  const isManager = userRole === "manager";
  const isEmployee = userRole === "employee";

  // FETCH DASHBOARD STATISTICS
  const fetchDashboardStats = async () => {
    try {
      const response = await API.get("/dashboard/stats");

      setDashboardStats(response.data.stats || {});
    } catch (error) {
      console.error(
        "Unable to load dashboard statistics:",
        error
      );
    }
  };

  // LOAD DASHBOARD DATA
  useEffect(() => {
    let isMounted = true;

    const loadTasks = async () => {
      try {
        const response = await API.get("/tasks");

        const taskData = response.data.tasks || response.data;

        if (isMounted) {
          setTasks(Array.isArray(taskData) ? taskData : []);
        }
      } catch (error) {
        console.error("Unable to load tasks:", error);

        if (isMounted) {
          alert(
            error.response?.data?.message ||
              "Unable to load tasks. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    const loadStats = async () => {
      try {
        const response = await API.get("/dashboard/stats");

        if (isMounted) {
          setDashboardStats(response.data.stats || {});
        }
      } catch (error) {
        console.error(
          "Unable to load dashboard statistics:",
          error
        );
      }
    };

    loadTasks();
    loadStats();

    return () => {
      isMounted = false;
    };
  }, []);

  // TASK STATISTICS
  const totalTasks =
    dashboardStats.totalTasks ?? tasks.length;

  const pendingTasks =
    dashboardStats.pendingTasks ??
    tasks.filter(
      (task) => task.status === "Pending"
    ).length;

  const progressTasks =
    dashboardStats.inProgressTasks ??
    tasks.filter(
      (task) => task.status === "In Progress"
    ).length;

  const completedTasks =
    dashboardStats.completedTasks ??
    tasks.filter(
      (task) => task.status === "Completed"
    ).length;

  const completionPercentage =
    totalTasks === 0
      ? 0
      : Math.round(
          (completedTasks / totalTasks) * 100
        );

  // SEARCH TASKS
  const filteredTasks = tasks.filter((task) =>
    (task.title || "")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // DELETE TASK
  const handleDelete = async (id) => {
    if (!isAdmin) return;

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmDelete) return;

    try {
      await API.delete(`/tasks/${id}`);

      setTasks((previousTasks) =>
        previousTasks.filter(
          (task) => String(task._id) !== String(id)
        )
      );

      fetchDashboardStats();

      alert("Task deleted successfully!");
    } catch (error) {
      console.error("Unable to delete task:", error);

      alert(
        error.response?.data?.message ||
          "Unable to delete task. Please try again."
      );
    }
  };

  // EDIT TASK
  const handleEdit = (id) => {
    navigate(`/edit-task/${id}`);
  };

  // LOGOUT
  const handleLogout = async () => {
    const confirmLogout = window.confirm(
      "Are you sure you want to logout?"
    );

    if (!confirmLogout) return;

    try {
      await API.post("/auth/logout");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      socket.removeAllListeners("newNotification");
      socket.disconnect();

      localStorage.removeItem("pulseworks_token");
      localStorage.removeItem("pulseworks_user");

      navigate("/login");
    }
  };

  // DATE FORMAT
  const formatDate = (date) => {
    if (!date) return "Not set";

    const dateString = String(date).slice(0, 10);

    const parsedDate = new Date(
      `${dateString}T00:00:00`
    );

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not set";
    }

    return parsedDate.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  };

  return (
    <div className="dashboard-layout">

      {/* MOBILE OVERLAY */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`dashboard-sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="dashboard-brand">
          <div className="brand-symbol">P</div>

          <span>
            PulseWorks
            <span className="brand-ai">-AI</span>
          </span>

          <button
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-section-label">
          WORKSPACE
        </div>

        <nav className="sidebar-navigation">
          <button
            className="sidebar-link active"
            onClick={() => navigate("/dashboard")}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </button>

          <button
            className="sidebar-link"
            onClick={() => navigate("/tasks")}
          >
            <CheckSquare size={19} />
            <span>Tasks</span>
          </button>

          {isAdmin && (
            <button
              className="sidebar-link"
              onClick={() => navigate("/employees")}
            >
              <Users size={19} />
              <span>Employees</span>
            </button>
          )}

          {isAdmin && (
            <button
              className="sidebar-link"
              onClick={() => navigate("/teams")}
            >
              <UsersRound size={19} />
              <span>Teams</span>
            </button>
          )}

          {(isAdmin || isManager) && (
            <button
              className="sidebar-link"
              onClick={() => navigate("/projects")}
            >
              <ClipboardList size={19} />
              <span>Projects</span>
            </button>
          )}

          <button
            className="sidebar-link"
            onClick={() => navigate("/ai-assistant")}
          >
            <Sparkles size={19} />
            <span>AI Assistant</span>
          </button>

          {/* DOCUMENT MANAGEMENT */}
          <button
            className="sidebar-link"
            onClick={() => navigate("/documents")}
          >
            <FileText size={19} />
            <span>Documents</span>
          </button>

          {/* RAG DOCUMENT Q&A */}
          <button
            className="sidebar-link"
            onClick={() => navigate("/document-qa")}
          >
            <MessageSquareText size={19} />
            <span>RAG Q&A</span>
          </button>
        </nav>

        <div className="sidebar-section-label settings-label">
          GENERAL
        </div>

        <nav className="sidebar-navigation">
          <button
            className="sidebar-link"
            onClick={() => navigate("/settings")}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-profile">
            <div className="profile-avatar">
              {userInitial}
            </div>

            <div className="profile-details">
              <h4>{userName}</h4>
              <p>
                {roleLabel[userRole] || "User"}
              </p>
            </div>
          </div>

          <button
            className="sidebar-link logout-link"
            onClick={handleLogout}
          >
            <LogOut size={19} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="dashboard-main">

        {/* TOPBAR */}
        <header className="dashboard-topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={22} />
            </button>

            <div>
              <p className="breadcrumb">
                Workspace / Overview
              </p>

              <h2>Dashboard</h2>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="dashboard-search">
              <Search size={17} />

              <input
                type="text"
                placeholder="Search tasks..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />
            </div>

            <Notifications />

            <div className="topbar-avatar">
              {userInitial}
            </div>
          </div>
        </header>

        {/* DASHBOARD CONTENT */}
        <div className="dashboard-content">

          {/* WELCOME SECTION */}
          <section className="dashboard-welcome">
            <div>
              <span className="welcome-label">
                YOUR WORKSPACE
              </span>

              <h1>
                Good morning, {userName} <span>✦</span>
              </h1>

              <p>
                {isAdmin
                  ? "Here's what's happening with your team's tasks today."
                  : isManager
                  ? "Track your projects and manage your team's tasks."
                  : "Here's an overview of your assigned tasks."}
              </p>
            </div>

            {!isEmployee && (
              <button
                className="create-task-button"
                onClick={() => navigate("/create-task")}
              >
                <Plus size={19} />
                Create New Task
              </button>
            )}
          </section>

          {/* AI KNOWLEDGE HUB */}
          <section className="knowledge-hub">
            <div className="knowledge-hub-heading">
              <div>
                <span className="welcome-label">
                  AI POWERED WORKSPACE
                </span>

                <h2>AI Knowledge Hub</h2>

                <p>
                  Upload team documents and get intelligent
                  answers from your knowledge base.
                </p>
              </div>

              <div className="knowledge-hub-icon">
                <Sparkles size={25} />
              </div>
            </div>

            <div className="knowledge-hub-actions">
              <button
                className="knowledge-hub-card"
                onClick={() => navigate("/documents")}
              >
                <div className="knowledge-card-icon">
                  <FileText size={22} />
                </div>

                <div>
                  <h3>Document Management</h3>
                  <p>
                    Upload and manage your team's PDF documents.
                  </p>
                </div>

                <span>Explore →</span>
              </button>

              <button
                className="knowledge-hub-card"
                onClick={() => navigate("/document-qa")}
              >
                <div className="knowledge-card-icon">
                  <MessageSquareText size={22} />
                </div>

                <div>
                  <h3>Ask Your Documents</h3>
                  <p>
                    Ask questions and get AI-powered answers using RAG.
                  </p>
                </div>

                <span>Ask now →</span>
              </button>
            </div>
          </section>

          {/* STATISTICS */}
          <section className="statistics-grid">
            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon purple-icon">
                  <CheckSquare size={21} />
                </div>

                <span className="stat-caption">
                  All tasks
                </span>
              </div>

              <h2>{totalTasks}</h2>
              <p>Total assigned tasks</p>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon orange-icon">
                  <Clock size={21} />
                </div>

                <span className="stat-caption">
                  To do
                </span>
              </div>

              <h2>{pendingTasks}</h2>
              <p>Tasks waiting to start</p>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon pink-icon">
                  <TrendingUp size={21} />
                </div>

                <span className="stat-caption">
                  Ongoing
                </span>
              </div>

              <h2>{progressTasks}</h2>
              <p>Currently in progress</p>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <div className="stat-icon green-icon">
                  <CircleCheck size={21} />
                </div>

                <span className="stat-caption">
                  Finished
                </span>
              </div>

              <h2>{completedTasks}</h2>
              <p>Successfully completed</p>
            </div>
          </section>

          {/* RECENT TASKS */}
          <section className="task-section">
            <div className="section-heading">
              <div>
                <h2>Recent Tasks</h2>

                <p>
                  Keep track of your latest activities.
                </p>
              </div>

              <button
                className="view-all-button"
                onClick={() => navigate("/tasks")}
              >
                Manage Tasks →
              </button>
            </div>

            <div className="task-table-container">
              <table className="dashboard-task-table">
                <thead>
                  <tr>
                    <th>TASK NAME</th>
                    <th>ASSIGNED TO</th>
                    <th>PRIORITY</th>
                    <th>DUE DATE</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="no-tasks">
                        Loading tasks...
                      </td>
                    </tr>
                  ) : filteredTasks.length > 0 ? (
                    filteredTasks.map((task) => (
                      <tr key={task._id}>
                        <td>
                          <div className="task-name-cell">
                            <div className="task-small-icon">
                              <CircleDashed size={18} />
                            </div>

                            <div>
                              <h4>{task.title}</h4>
                              <p>{task.description}</p>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className="employee-cell">
                            <div className="employee-avatar">
                              {task.assignedEmployee?.name
                                ?.charAt(0)
                                ?.toUpperCase() || "?"}
                            </div>

                            <span>
                              {task.assignedEmployee?.name ||
                                "Not assigned"}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`priority-badge ${
                              task.priority?.toLowerCase() ||
                              "medium"
                            }`}
                          >
                            {task.priority}
                          </span>
                        </td>

                        <td>
                          <div className="due-date-cell">
                            <CalendarDays size={15} />
                            {formatDate(task.dueDate)}
                          </div>
                        </td>

                        <td>
                          <span
                            className={`status-badge ${
                              task.status === "Completed"
                                ? "completed-status"
                                : task.status === "In Progress"
                                ? "progress-status"
                                : task.status === "In Review"
                                ? "progress-status"
                                : "pending-status"
                            }`}
                          >
                            {task.status}
                          </span>
                        </td>

                        <td>
                          <div className="task-action-buttons">
                            <button
                              className="edit-task-icon"
                              title="Edit / View Task"
                              onClick={() =>
                                handleEdit(task._id)
                              }
                            >
                              <Pencil size={16} />
                            </button>

                            {isAdmin && (
                              <button
                                className="delete-task-icon"
                                title="Delete Task"
                                onClick={() =>
                                  handleDelete(task._id)
                                }
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="no-tasks">
                        <ClipboardList size={25} />
                        <p>No tasks found.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* BOTTOM SECTION */}
          <section className="dashboard-bottom">
            <div className="productivity-card">
              <div className="productivity-content">
                <span>TEAM PRODUCTIVITY</span>

                <h2>
                  Small steps.
                  <br />
                  Big achievements.
                </h2>

                <p>
                  Keep your team aligned and make every task count.
                </p>

                {!isEmployee && (
                  <button
                    onClick={() =>
                      navigate("/create-task")
                    }
                  >
                    Add a new task <Plus size={16} />
                  </button>
                )}
              </div>

              <div className="productivity-decoration">
                ✦
              </div>
            </div>

            {/* COMPLETION CARD */}
            <div className="completion-card">
              <div className="completion-heading">
                <div>
                  <h3>Task Completion</h3>
                  <p>Overall progress</p>
                </div>

                <CircleCheck size={22} />
              </div>

              <div className="completion-number">
                {completionPercentage}
                <span>%</span>
              </div>

              <div className="completion-progress">
                <div
                  style={{
                    width: `${completionPercentage}%`,
                  }}
                ></div>
              </div>

              <p className="completion-footer">
                {completedTasks} out of {totalTasks} tasks completed
              </p>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="dashboard-footer">
            © 2026 PulseWorks-AI. All rights reserved.
          </footer>

        </div>
      </main>
    </div>
  );
}

export default Dashboard;