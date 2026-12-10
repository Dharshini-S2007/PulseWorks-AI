import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import {
  ClipboardList,
  CheckCircle,
  Clock,
  AlertCircle,
  LogOut,
  CalendarDays,
  RefreshCw,
} from "lucide-react";

import API from "../api/axios";
import Notifications from "../components/Notifications";
import socket from "../socket";
import "./EmployeeDashboard.css";

function EmployeeDashboard() {
  const navigate = useNavigate();

  const [user] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("pulseworks_user") || "null"
      );
    } catch {
      return null;
    }
  });

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingTask, setUpdatingTask] = useState(null);

  // FETCH ASSIGNED TASKS - MANUAL REFRESH
  const fetchTasks = async () => {
    try {
      setLoading(true);

      const response = await API.get("/tasks");

      const fetchedTasks =
        response.data.tasks || response.data;

      setTasks(
        Array.isArray(fetchedTasks) ? fetchedTasks : []
      );
    } catch (error) {
      console.error("Error fetching employee tasks:", error);

      alert(
        error.response?.data?.message ||
          "Unable to load your tasks. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // INITIAL AUTHENTICATION AND TASK LOADING
  useEffect(() => {
    let isMounted = true;

    if (!user || user.role !== "employee") {
      navigate("/login");
      return () => {
        isMounted = false;
      };
    }

    const loadInitialTasks = async () => {
      try {
        const response = await API.get("/tasks");

        const fetchedTasks =
          response.data.tasks || response.data;

        if (isMounted) {
          setTasks(
            Array.isArray(fetchedTasks) ? fetchedTasks : []
          );
        }
      } catch (error) {
        console.error(
          "Error fetching employee tasks:",
          error
        );

        if (isMounted) {
          alert(
            error.response?.data?.message ||
              "Unable to load your tasks. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadInitialTasks();

    return () => {
      isMounted = false;
    };
  }, [user, navigate]);

  // UPDATE TASK STATUS
  const handleStatusChange = async (taskId, newStatus) => {
    try {
      setUpdatingTask(taskId);

      await API.put(`/tasks/${taskId}`, {
        status: newStatus,
      });

      setTasks((previousTasks) =>
        previousTasks.map((task) =>
          task._id === taskId
            ? { ...task, status: newStatus }
            : task
        )
      );
    } catch (error) {
      console.error("Error updating task status:", error);

      alert(
        error.response?.data?.message ||
          "Unable to update task status. Please try again."
      );
    } finally {
      setUpdatingTask(null);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      await API.post("/auth/logout");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      socket.removeAllListeners("newNotification");
      socket.disconnect();

      localStorage.removeItem("pulseworks_user");
      localStorage.removeItem("pulseworks_token");

      navigate("/login");
    }
  };

  if (!user || user.role !== "employee") {
    return null;
  }

  // TODAY'S DATE
  const now = new Date();

  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  // TASK CATEGORIES
  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  );

  const pendingTasks = tasks.filter(
    (task) => task.status === "Pending"
  );

  const inProgressTasks = tasks.filter(
    (task) => task.status === "In Progress"
  );

  const upcomingTasks = tasks.filter(
    (task) =>
      task.dueDate &&
      String(task.dueDate).slice(0, 10) > today &&
      task.status !== "Completed"
  );

  const overdueTasks = tasks.filter(
    (task) =>
      task.dueDate &&
      String(task.dueDate).slice(0, 10) < today &&
      task.status !== "Completed"
  );

  // DATE FORMAT
  const getDate = (date) => {
    if (!date) return "No deadline";

    const dateValue = String(date).slice(0, 10);

    return new Date(
      dateValue + "T00:00:00"
    ).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="employee-dashboard">

      {/* HEADER */}
      <header className="employee-dashboard-header">

        <div>
          <h1>PulseWorks-AI</h1>
          <p>Employee Workspace</p>
        </div>

        <div
          style={{
            display: "flex",
            gap: "12px",
            alignItems: "center",
          }}
        >

          {/* NOTIFICATIONS */}
          <Notifications />

          {/* MY PROJECTS */}
          <button
            className="employee-logout"
            onClick={() => navigate("/projects")}
            style={{
              background: "#6c5ce7",
              color: "#fff",
            }}
          >
            <ClipboardList size={17} />
            My Projects
          </button>

          {/* LOGOUT */}
          <button
            className="employee-logout"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            Logout
          </button>

        </div>

      </header>

      {/* WELCOME */}
      <section className="employee-welcome">

        <div>
          <span>EMPLOYEE WORKSPACE</span>

          <h2>
            Welcome back, {user.name || user.fullName}!
          </h2>

          <p>
            Track your work, manage your tasks and stay productive.
          </p>
        </div>

        <div className="employee-welcome-icon">
          <ClipboardList size={42} />
        </div>

      </section>

      {/* SUMMARY CARDS */}
      <section className="employee-stats">

        <div className="employee-stat-card">

          <div className="employee-stat-icon purple">
            <ClipboardList size={23} />
          </div>

          <div>
            <h3>{tasks.length}</h3>
            <p>Total Tasks</p>
          </div>

        </div>

        <div className="employee-stat-card">

          <div className="employee-stat-icon green">
            <CheckCircle size={23} />
          </div>

          <div>
            <h3>{completedTasks.length}</h3>
            <p>Completed</p>
          </div>

        </div>

        <div className="employee-stat-card">

          <div className="employee-stat-icon orange">
            <Clock size={23} />
          </div>

          <div>
            <h3>
              {pendingTasks.length + inProgressTasks.length}
            </h3>
            <p>Pending / In Progress</p>
          </div>

        </div>

        <div className="employee-stat-card">

          <div className="employee-stat-icon red">
            <AlertCircle size={23} />
          </div>

          <div>
            <h3>{overdueTasks.length}</h3>
            <p>Overdue</p>
          </div>

        </div>

      </section>

      {/* ASSIGNED TASKS */}
      <section className="employee-task-section">

        <div className="employee-section-heading">

          <div>
            <h2>My Assigned Tasks</h2>
            <p>All work assigned to you</p>
          </div>

          <button
            className="employee-refresh"
            onClick={fetchTasks}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

        </div>

        {loading ? (

          <div className="employee-empty">
            <ClipboardList size={40} />
            <h3>Loading your tasks...</h3>
          </div>

        ) : tasks.length === 0 ? (

          <div className="employee-empty">
            <ClipboardList size={40} />

            <h3>No tasks assigned yet</h3>

            <p>
              Your assigned tasks will appear here when the admin assigns work.
            </p>
          </div>

        ) : (

          <div className="employee-task-list">

            {tasks.map((task) => (

              <div
                className="employee-task-card"
                key={task._id}
              >

                <div className="employee-task-top">

                  <div>
                    <h3>{task.title}</h3>

                    <p>
                      {task.description ||
                        "No description provided."}
                    </p>
                  </div>

                  <span
                    className={`employee-status ${
                      task.status === "Completed"
                        ? "status-completed"
                        : task.status === "In Progress"
                        ? "status-progress"
                        : "status-pending"
                    }`}
                  >
                    {task.status}
                  </span>

                </div>

                <div className="employee-task-info">

                  <span>
                    <CalendarDays size={16} />
                    Due: {getDate(task.dueDate)}
                  </span>

                  <span>
                    Priority: {task.priority || "Normal"}
                  </span>

                </div>

                <div className="employee-task-actions">

                  <label>Update Status:</label>

                  <select
                    value={task.status || "Pending"}
                    disabled={updatingTask === task._id}
                    onChange={(e) =>
                      handleStatusChange(
                        task._id,
                        e.target.value
                      )
                    }
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Completed">Completed</option>
                  </select>

                </div>

              </div>

            ))}

          </div>

        )}

      </section>

      {/* COMPLETED WORK */}
      <section className="employee-task-section">

        <div className="employee-section-heading">
          <div>
            <h2>Completed Work</h2>
            <p>Tasks you have successfully completed</p>
          </div>
        </div>

        {completedTasks.length === 0 ? (

          <p className="employee-simple-empty">
            No completed tasks yet.
          </p>

        ) : (

          completedTasks.map((task) => (

            <div
              className="employee-completed-item"
              key={task._id}
            >
              <CheckCircle size={19} />

              <div>
                <h4>{task.title}</h4>
                <p>Completed successfully</p>
              </div>

            </div>

          ))

        )}

      </section>

      {/* UPCOMING WORK */}
      <section className="employee-task-section">

        <div className="employee-section-heading">
          <div>
            <h2>Upcoming Work</h2>
            <p>Tasks with future deadlines</p>
          </div>
        </div>

        {upcomingTasks.length === 0 ? (

          <p className="employee-simple-empty">
            No upcoming tasks.
          </p>

        ) : (

          upcomingTasks.map((task) => (

            <div
              className="employee-upcoming-item"
              key={task._id}
            >
              <CalendarDays size={19} />

              <div>
                <h4>{task.title}</h4>
                <p>Deadline: {getDate(task.dueDate)}</p>
              </div>

            </div>

          ))

        )}

      </section>

      {/* OVERDUE WORK */}
      <section className="employee-task-section">

        <div className="employee-section-heading">
          <div>
            <h2>Overdue Work</h2>
            <p>Tasks that have passed their deadlines</p>
          </div>
        </div>

        {overdueTasks.length === 0 ? (

          <p className="employee-simple-empty">
            No overdue tasks. Great work!
          </p>

        ) : (

          overdueTasks.map((task) => (

            <div
              className="employee-overdue-item"
              key={task._id}
            >
              <AlertCircle size={19} />

              <div>
                <h4>{task.title}</h4>
                <p>
                  Deadline passed: {getDate(task.dueDate)}
                </p>
              </div>

            </div>

          ))

        )}

      </section>

    </div>
  );
}

export default EmployeeDashboard;