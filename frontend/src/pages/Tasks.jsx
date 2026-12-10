import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Search,
  Pencil,
  Trash2,
  Plus,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  RefreshCw,
} from "lucide-react";

import API from "../api/axios";
import "./Tasks.css";

function Tasks() {
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [projectFilter, setProjectFilter] = useState("All");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const tasksPerPage = 8;

  // GET LOGGED-IN USER
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("pulseworks_user")) || {};
    } catch {
      return {};
    }
  })();

  const userRole = currentUser.role?.toLowerCase();

  const isAdmin = userRole === "admin";
  const isManager = userRole === "manager";

  const canCreate = isAdmin || isManager;
  const canEdit = isAdmin || isManager;
  const canDelete = isAdmin;

  // FETCH TASKS
  const fetchTasks = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/tasks");

      const taskData = response.data.tasks || response.data;

      setTasks(Array.isArray(taskData) ? taskData : []);
    } catch (error) {
      console.error("Error fetching tasks:", error);

      setError(
        error.response?.data?.message ||
          "Unable to load tasks. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // INITIAL TASK LOADING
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
        console.error("Error fetching tasks:", error);

        if (isMounted) {
          setError(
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

    loadTasks();

    return () => {
      isMounted = false;
    };
  }, []);

  // DELETE TASK
  const handleDelete = async (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmDelete) return;

    try {
      await API.delete(`/tasks/${id}`);

      setTasks((previousTasks) =>
        previousTasks.filter((task) => task._id !== id)
      );

      alert("Task deleted successfully!");
    } catch (error) {
      console.error("Error deleting task:", error);

      alert(
        error.response?.data?.message ||
          "Unable to delete task. Please try again."
      );
    }
  };

  // GET EMPLOYEE NAME
  const getEmployeeName = (task) => {
    if (typeof task.assignedEmployee === "object") {
      return task.assignedEmployee?.name || "Not assigned";
    }

    return task.employee || "Not assigned";
  };

  // GET PROJECT NAME
  const getProjectName = (task) => {
    if (typeof task.project === "object") {
      return task.project?.name || "No project";
    }

    return "No project";
  };

  // UNIQUE PROJECTS
  const projects = [
    ...new Map(
      tasks
        .filter(
          (task) =>
            task.project &&
            typeof task.project === "object" &&
            task.project._id
        )
        .map((task) => [
          task.project._id,
          {
            id: task.project._id,
            name: task.project.name,
          },
        ])
    ).values(),
  ];

  // SEARCH AND FILTER
  const filteredTasks = tasks.filter((task) => {
    const employeeName = getEmployeeName(task);
    const projectName = getProjectName(task);

    const searchValue = search.toLowerCase();

    const matchesSearch =
      task.title?.toLowerCase().includes(searchValue) ||
      employeeName.toLowerCase().includes(searchValue) ||
      projectName.toLowerCase().includes(searchValue);

    const matchesStatus =
      statusFilter === "All" || task.status === statusFilter;

    const matchesPriority =
      priorityFilter === "All" || task.priority === priorityFilter;

    const taskProjectId =
      typeof task.project === "object"
        ? task.project?._id
        : task.project;

    const matchesProject =
      projectFilter === "All" || taskProjectId === projectFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesPriority &&
      matchesProject
    );
  });

  // PAGINATION
  const totalPages = Math.ceil(filteredTasks.length / tasksPerPage);

  const startIndex = (currentPage - 1) * tasksPerPage;

  const paginatedTasks = filteredTasks.slice(
    startIndex,
    startIndex + tasksPerPage
  );

  // SUMMARY
  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const pendingTasks = tasks.filter(
    (task) => task.status === "Pending"
  ).length;

  const inProgressTasks = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  return (
    <div className="tasks-page">

      {/* HEADER */}
      <div className="tasks-header">
        <div>
          <h1>Tasks Management</h1>
          <p>Manage, track and organize all your tasks.</p>
        </div>

        {canCreate && (
          <button
            className="tasks-create-btn"
            onClick={() => navigate("/create-task")}
          >
            <Plus size={18} />
            Create Task
          </button>
        )}
      </div>

      {/* SUMMARY */}
      <div className="tasks-summary">
        <div className="tasks-summary-icon">
          <ClipboardList size={25} />
        </div>

        <div>
          <h2>{tasks.length}</h2>
          <p>Total Tasks</p>
        </div>
      </div>

      {/* TASK STATISTICS */}
      <div className="tasks-mini-stats">

        <div className="tasks-mini-stat">
          <span>Pending</span>
          <strong>{pendingTasks}</strong>
        </div>

        <div className="tasks-mini-stat">
          <span>In Progress</span>
          <strong>{inProgressTasks}</strong>
        </div>

        <div className="tasks-mini-stat">
          <span>Completed</span>
          <strong>{completedTasks}</strong>
        </div>

      </div>

      {/* FILTER SECTION */}
      <div className="tasks-filter-section">

        <div className="tasks-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search task, employee or project..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        {/* PROJECT FILTER */}
        <select
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="All">All Projects</option>

          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>

        {/* STATUS FILTER */}
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="All">All Status</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="In Review">In Review</option>
          <option value="Completed">Completed</option>
        </select>

        {/* PRIORITY FILTER */}
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="All">All Priorities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        {/* REFRESH */}
        <button
          className="tasks-refresh-btn"
          onClick={fetchTasks}
          title="Refresh tasks"
        >
          <RefreshCw size={17} />
        </button>

      </div>

      {/* ERROR */}
      {error && (
        <div className="tasks-error-message">
          {error}

          <button onClick={fetchTasks}>
            Try Again
          </button>
        </div>
      )}

      {/* TABLE */}
      <div className="tasks-table-container">

        <table className="tasks-table">

          <thead>
            <tr>
              <th>Task</th>
              <th>Project</th>
              <th>Assigned Employee</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Due Date</th>

              {(canEdit || canDelete) && (
                <th>Actions</th>
              )}
            </tr>
          </thead>

          <tbody>

            {loading ? (

              <tr>
                <td
                  colSpan={canEdit || canDelete ? 7 : 6}
                  className="tasks-empty"
                >
                  Loading tasks...
                </td>
              </tr>

            ) : paginatedTasks.length > 0 ? (

              paginatedTasks.map((task) => (

                <tr key={task._id}>

                  <td>
                    <strong>{task.title}</strong>

                    <p className="task-description">
                      {task.description}
                    </p>
                  </td>

                  <td>
                    <div className="task-project-name">
                      <FolderKanban size={16} />

                      {getProjectName(task)}
                    </div>
                  </td>

                  <td>
                    {getEmployeeName(task)}
                  </td>

                  <td>
                    <span
                      className={`task-priority ${task.priority?.toLowerCase()}`}
                    >
                      {task.priority}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`task-status ${task.status
                        ?.toLowerCase()
                        .replaceAll(" ", "-")}`}
                    >
                      {task.status}
                    </span>
                  </td>

                  <td>
                    {task.dueDate
                      ? new Date(task.dueDate).toLocaleDateString("en-IN")
                      : "Not set"}
                  </td>

                  {(canEdit || canDelete) && (
                    <td>
                      <div className="tasks-actions">

                        {canEdit && (
                          <button
                            className="tasks-edit-btn"
                            title="Edit task"
                            onClick={() =>
                              navigate(`/edit-task/${task._id}`)
                            }
                          >
                            <Pencil size={17} />
                          </button>
                        )}

                        {canDelete && (
                          <button
                            className="tasks-delete-btn"
                            title="Delete task"
                            onClick={() => handleDelete(task._id)}
                          >
                            <Trash2 size={17} />
                          </button>
                        )}

                      </div>
                    </td>
                  )}

                </tr>

              ))

            ) : (

              <tr>
                <td
                  colSpan={canEdit || canDelete ? 7 : 6}
                  className="tasks-empty"
                >
                  No tasks found.
                </td>
              </tr>

            )}

          </tbody>

        </table>

      </div>

      {/* PAGINATION */}
      {!loading && filteredTasks.length > 0 && (

        <div className="tasks-pagination">

          <p>
            Showing {startIndex + 1} to{" "}
            {Math.min(startIndex + tasksPerPage, filteredTasks.length)} of{" "}
            {filteredTasks.length} tasks
          </p>

          <div className="tasks-pagination-buttons">

            <button
              disabled={currentPage === 1}
              onClick={() =>
                setCurrentPage((previous) => previous - 1)
              }
            >
              <ChevronLeft size={18} />
              Previous
            </button>

            <span>
              Page {currentPage} of {totalPages}
            </span>

            <button
              disabled={currentPage === totalPages}
              onClick={() =>
                setCurrentPage((previous) => previous + 1)
              }
            >
              Next
              <ChevronRight size={18} />
            </button>

          </div>

        </div>

      )}

    </div>
  );
}

export default Tasks;