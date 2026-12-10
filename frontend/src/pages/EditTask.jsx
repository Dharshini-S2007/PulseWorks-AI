import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useParams, Link } from "react-router-dom";

import {
  ArrowLeft,
  ClipboardList,
  User,
  CalendarDays,
  Flag,
} from "lucide-react";

import API from "../api/axios";
import "./CreateTask.css";

// VALIDATION
const editSchema = z.object({
  title: z.string().trim().min(3, "Title must contain at least 3 characters"),
  description: z.string().trim().min(10, "Description must contain at least 10 characters"),
  project: z.string().min(1, "Please select a project"),
  employee: z.string().min(1, "Please select an employee"),
  priority: z.enum(["Low", "Medium", "High"]),
  dueDate: z.string().min(1, "Please select a due date"),
  status: z.enum(["Pending", "In Progress", "Completed"]),
});

function EditTask() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [taskNotFound, setTaskNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [employeeError, setEmployeeError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: {
      title: "",
      description: "",
      project: "",
      employee: "",
      priority: "Medium",
      dueDate: "",
      status: "Pending",
    },
  });

  // FETCH TASK, EMPLOYEES AND PROJECTS
  useEffect(() => {
    const fetchTaskAndRelatedData = async () => {
      try {
        setLoading(true);
        setTaskNotFound(false);

        const [taskResponse, employeeResponse, projectResponse] =
          await Promise.all([
            API.get(`/tasks/${id}`),
            API.get("/users"),
            API.get("/projects"),
          ]);

        // TASK DATA
        const task = taskResponse.data.task || taskResponse.data;

        if (!task || !task._id) {
          setTaskNotFound(true);
          return;
        }

        // EMPLOYEE DATA
        const employeeList =
          employeeResponse.data.users ||
          employeeResponse.data.employees ||
          employeeResponse.data;

        const validEmployees = Array.isArray(employeeList)
          ? employeeList.filter(
              (employee) => employee.role === "employee"
            )
          : [];

        setEmployees(validEmployees);

        // PROJECT DATA
        const projectList =
          projectResponse.data.projects ||
          projectResponse.data;

        setProjects(
          Array.isArray(projectList) ? projectList : []
        );

        // EXTRACT EMPLOYEE ID
        const employeeId =
          typeof task.assignedEmployee === "object"
            ? task.assignedEmployee?._id
            : task.assignedEmployee;

        // EXTRACT PROJECT ID
        const projectId =
          typeof task.project === "object"
            ? task.project?._id
            : task.project;

        // LOAD EXISTING VALUES
        reset({
          title: task.title || "",
          description: task.description || "",
          employee: employeeId || "",
          project: projectId || "",
          priority: task.priority || "Medium",
          dueDate: task.dueDate
            ? new Date(task.dueDate).toISOString().split("T")[0]
            : "",
          status: task.status || "Pending",
        });

      } catch (error) {
        console.error("Error loading task:", error);

        setTaskNotFound(true);

        setEmployeeError(
          error.response?.data?.message ||
            "Unable to load task information."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTaskAndRelatedData();
  }, [id, reset]);

  // UPDATE TASK
  const onSubmit = async (data) => {
    try {
      setSubmitting(true);

      const selectedEmployee = employees.find(
        (employee) => employee._id === data.employee
      );

      const selectedProject = projects.find(
        (project) => project._id === data.project
      );

      if (!selectedEmployee) {
        alert("Please select a valid employee.");
        return;
      }

      if (!selectedProject) {
        alert("Please select a valid project.");
        return;
      }

      const updatedTask = {
        title: data.title.trim(),
        description: data.description.trim(),
        project: selectedProject._id,
        assignedEmployee: selectedEmployee._id,
        priority: data.priority,
        dueDate: data.dueDate,
        status: data.status,
      };

      await API.put(`/tasks/${id}`, updatedTask);

      alert("Task updated successfully!");

      navigate("/tasks");

    } catch (error) {
      console.error("Error updating task:", error);

      alert(
        error.response?.data?.message ||
          "Unable to update task. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // LOADING
  if (loading) {
    return (
      <div className="create-task-page">
        <div className="create-task-content">
          <h2>Loading task...</h2>
        </div>
      </div>
    );
  }

  // TASK NOT FOUND
  if (taskNotFound) {
    return (
      <div className="create-task-page">
        <div className="create-task-content">
          <h2>Task not found</h2>

          {employeeError && (
            <p className="task-error">{employeeError}</p>
          )}

          <button
            className="task-submit-button"
            onClick={() => navigate("/tasks")}
          >
            Back to Tasks
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="create-task-page">

      {/* HEADER */}
      <header className="create-task-header">
        <Link to="/dashboard" className="create-task-brand">
          <span className="create-brand-icon">P</span>
          PulseWorks<span>-AI</span>
        </Link>

        <Link to="/dashboard" className="cancel-header-link">
          Back to Dashboard
        </Link>
      </header>

      <main className="create-task-content">

        {/* BACK BUTTON */}
        <button
          className="back-button"
          onClick={() => navigate("/tasks")}
        >
          <ArrowLeft size={17} />
          Back
        </button>

        {/* HEADING */}
        <div className="create-task-heading">
          <span className="create-task-label">
            TASK MANAGEMENT
          </span>

          <h1>Edit Task</h1>

          <p>Update your task information below.</p>
        </div>

        {/* FORM */}
        <form
          className="create-task-form"
          onSubmit={handleSubmit(onSubmit)}
        >

          <div className="form-section-title">
            <ClipboardList size={20} />
            <h2>Task Information</h2>
          </div>

          {/* TITLE */}
          <div className="task-form-group">
            <label>Task Title *</label>

            <input
              type="text"
              placeholder="Enter task title"
              {...register("title")}
            />

            {errors.title && (
              <small className="task-error">
                {errors.title.message}
              </small>
            )}
          </div>

          {/* DESCRIPTION */}
          <div className="task-form-group">
            <label>Description *</label>

            <textarea
              className="normal-select"
              rows="5"
              placeholder="Enter task description"
              {...register("description")}
            />

            {errors.description && (
              <small className="task-error">
                {errors.description.message}
              </small>
            )}
          </div>

          {/* PROJECT */}
          <div className="task-form-group">
            <label>Project *</label>

            <div className="select-wrapper">
              <ClipboardList size={18} />

              <select {...register("project")}>
                <option value="">Select project</option>

                {projects.map((project) => (
                  <option
                    key={project._id}
                    value={project._id}
                  >
                    {project.name}
                  </option>
                ))}
              </select>
            </div>

            {errors.project && (
              <small className="task-error">
                {errors.project.message}
              </small>
            )}

            {projects.length === 0 && (
              <small className="task-error">
                No projects available.
              </small>
            )}
          </div>

          {/* EMPLOYEE AND PRIORITY */}
          <div className="task-form-row">

            {/* EMPLOYEE */}
            <div className="task-form-group">
              <label>Assigned Employee *</label>

              <div className="select-wrapper">
                <User size={18} />

                <select {...register("employee")}>
                  <option value="">Select employee</option>

                  {employees.map((employee) => (
                    <option
                      key={employee._id}
                      value={employee._id}
                    >
                      {employee.name}
                    </option>
                  ))}
                </select>
              </div>

              {errors.employee && (
                <small className="task-error">
                  {errors.employee.message}
                </small>
              )}

              {employees.length === 0 && (
                <small className="task-error">
                  No employees available.
                </small>
              )}
            </div>

            {/* PRIORITY */}
            <div className="task-form-group">
              <label>Priority *</label>

              <div className="select-wrapper">
                <Flag size={18} />

                <select {...register("priority")}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>

          </div>

          {/* DATE AND STATUS */}
          <div className="task-form-row">

            {/* DUE DATE */}
            <div className="task-form-group">
              <label>Due Date *</label>

              <div className="select-wrapper">
                <CalendarDays size={18} />

                <input
                  type="date"
                  {...register("dueDate")}
                />
              </div>

              {errors.dueDate && (
                <small className="task-error">
                  {errors.dueDate.message}
                </small>
              )}
            </div>

            {/* STATUS */}
            <div className="task-form-group">
              <label>Status *</label>

              <select
                className="normal-select"
                {...register("status")}
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

          </div>

          {/* BUTTONS */}
          <div className="task-form-actions">

            <button
              type="button"
              className="task-cancel-button"
              onClick={() => navigate("/tasks")}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="task-submit-button"
              disabled={
                submitting ||
                projects.length === 0 ||
                employees.length === 0
              }
            >
              <ClipboardList size={18} />

              {submitting ? "Updating..." : "Update Task"}
            </button>

          </div>

        </form>
      </main>
    </div>
  );
}

export default EditTask;