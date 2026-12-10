import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, Link } from "react-router-dom";

import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  User,
  Flag,
  FileText,
  Paperclip,
  X,
  ChevronDown,
  Search,
} from "lucide-react";

import API from "../api/axios";
import "./CreateTask.css";

// ZOD VALIDATION
const taskSchema = z.object({
  title: z.string().trim().min(3, "Title must contain at least 3 characters"),
  description: z.string().trim().min(10, "Description must contain at least 10 characters"),
  project: z.string().min(1, "Please select a project"),
  employee: z.string().min(1, "Please select an employee"),
  priority: z.enum(["Low", "Medium", "High"]),
  dueDate: z.string().min(1, "Please select a due date"),
  status: z.enum(["Pending", "In Progress", "Completed"]),
});

function CreateTask() {
  const navigate = useNavigate();

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState("");

  // EMPLOYEE DROPDOWN STATES
  const [employees, setEmployees] = useState([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [employeeError, setEmployeeError] = useState("");

  // PROJECT DROPDOWN STATES
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectError, setProjectError] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(taskSchema),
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

  // GET EMPLOYEES FROM MONGODB
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        setLoadingEmployees(true);

        const response = await API.get("/users");

        setEmployees(response.data.employees || []);
        setEmployeeError("");
      } catch (error) {
        console.error("Employee loading error:", error);

        setEmployeeError(
          error.response?.data?.message ||
            "Unable to load employees. Please try again."
        );
      } finally {
        setLoadingEmployees(false);
      }
    };

    fetchEmployees();
  }, []);

  // GET PROJECTS FROM MONGODB
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        setLoadingProjects(true);

        const response = await API.get("/projects");

        setProjects(response.data.projects || []);
        setProjectError("");
      } catch (error) {
        console.error("Project loading error:", error);

        setProjectError(
          error.response?.data?.message ||
            "Unable to load projects. Please try again."
        );
      } finally {
        setLoadingProjects(false);
      }
    };

    fetchProjects();
  }, []);

  // FILTER EMPLOYEES
  const filteredEmployees = employees.filter((employee) => {
    const search = employeeSearch.toLowerCase();

    return (
      employee.role === "employee" &&
      employee.name?.toLowerCase().includes(search)
    );
  });

  // SELECT EMPLOYEE
  const handleEmployeeSelect = (employee) => {
    setEmployeeSearch(employee.name);

    setValue("employee", employee._id, {
      shouldValidate: true,
      shouldDirty: true,
    });

    setDropdownOpen(false);
  };

  // FILE SELECTION
  const handleFileChange = (event) => {
    const file = event.target.files[0];

    setFileError("");

    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ];

    if (!allowedTypes.includes(file.type)) {
      setFileError("Please select a supported image or document.");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError("File size must be less than 5 MB.");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  // REMOVE SELECTED FILE
  const removeFile = () => {
    setSelectedFile(null);
    setFileError("");

    const fileInput = document.getElementById("taskAttachment");

    if (fileInput) {
      fileInput.value = "";
    }
  };

  // CONVERT FILE INTO BASE64
  const convertFileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.readAsDataURL(file);

      reader.onload = () => resolve(reader.result);
      reader.onerror = () =>
        reject(new Error("Unable to read the selected file."));
    });
  };

  // TASK SUBMISSION
  const onSubmit = async (data) => {
    if (fileError) return;

    if (loadingEmployees || loadingProjects) {
      alert("Please wait while employees and projects are loading.");
      return;
    }

    const selectedEmployee = employees.find(
      (employee) => employee._id === data.employee
    );

    if (!selectedEmployee) {
      alert("Please select a registered employee.");
      return;
    }

    const selectedProject = projects.find(
      (project) => project._id === data.project
    );

    if (!selectedProject) {
      alert("Please select a valid project.");
      return;
    }

    try {
      setSubmitting(true);

      let attachment = null;

      if (selectedFile) {
        const fileData = await convertFileToBase64(selectedFile);

        attachment = {
          name: selectedFile.name,
          type: selectedFile.type,
          size: selectedFile.size,
          data: fileData,
        };
      }

      // SEND TASK TO BACKEND
      const taskData = {
        title: data.title.trim(),
        description: data.description.trim(),
        project: selectedProject._id,
        assignedEmployee: selectedEmployee._id,
        priority: data.priority,
        dueDate: data.dueDate,
        status: data.status,
        attachment,
      };

      const response = await API.post("/tasks", taskData);

      alert(response.data.message || "Task created successfully!");

      reset();
      setSelectedFile(null);
      setFileError("");
      setEmployeeSearch("");
      setDropdownOpen(false);

      navigate("/dashboard");
    } catch (error) {
      console.error("Task creation error:", error);

      alert(
        error.response?.data?.message ||
          "Unable to create the task. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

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

      {/* CONTENT */}
      <main className="create-task-content">

        <button
          className="back-button"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={17} />
          Back
        </button>

        <div className="create-task-heading">
          <span className="create-task-label">TASK MANAGEMENT</span>

          <h1>Create a New Task</h1>

          <p>
            Organize your team's work by creating and assigning a task.
          </p>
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

            <label>
              Task Title <span>*</span>
            </label>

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

            <label>
              Description <span>*</span>
            </label>

            <div className="description-wrapper">
              <FileText size={18} />

              <textarea
                rows="5"
                placeholder="Describe what needs to be completed..."
                {...register("description")}
              />
            </div>

            {errors.description && (
              <small className="task-error">
                {errors.description.message}
              </small>
            )}

          </div>

          {/* PROJECT SELECTION */}
          <div className="task-form-group">

            <label>
              Select Project <span>*</span>
            </label>

            <div className="select-wrapper">
              <ClipboardList size={18} />

              <select
                className="normal-select"
                {...register("project")}
                disabled={loadingProjects}
              >
                <option value="">
                  {loadingProjects
                    ? "Loading projects..."
                    : "Select a project"}
                </option>

                {projects.map((project) => (
                  <option key={project._id} value={project._id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>

            {projectError && (
              <small className="task-error">
                {projectError}
              </small>
            )}

            {errors.project && (
              <small className="task-error">
                {errors.project.message}
              </small>
            )}

            {!loadingProjects && projects.length === 0 && (
              <small className="task-error">
                No projects available. Please create a project first.
              </small>
            )}

          </div>

          {/* EMPLOYEE AND PRIORITY */}
          <div className="task-form-row">

            {/* SEARCHABLE EMPLOYEE DROPDOWN */}
            <div className="task-form-group employee-dropdown-group">

              <label>
                Assigned Employee <span>*</span>
              </label>

              <input
                type="hidden"
                {...register("employee")}
              />

              <div className="employee-search-wrapper">

                <User size={18} className="employee-user-icon" />

                <input
                  type="text"
                  placeholder={
                    loadingEmployees
                      ? "Loading employees..."
                      : "Search employee by name..."
                  }
                  value={employeeSearch}
                  autoComplete="off"
                  disabled={loadingEmployees}
                  onChange={(e) => {
                    setEmployeeSearch(e.target.value);
                    setDropdownOpen(true);

                    setValue("employee", "", {
                      shouldValidate: true,
                    });
                  }}
                  onFocus={() => setDropdownOpen(true)}
                  className="employee-search-input"
                />

                <ChevronDown
                  size={18}
                  className="employee-chevron"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                />

                {dropdownOpen && !loadingEmployees && (
                  <div className="employee-dropdown-list">

                    {filteredEmployees.length > 0 ? (

                      filteredEmployees.map((employee) => (

                        <button
                          type="button"
                          key={employee._id}
                          className="employee-option"
                          onClick={() => handleEmployeeSelect(employee)}
                        >

                          <span className="employee-option-avatar">
                            {employee.name?.charAt(0).toUpperCase()}
                          </span>

                          <span className="employee-option-details">
                            <strong>{employee.name}</strong>
                            <small>
                              {employee.designation || "Employee"}
                            </small>
                          </span>

                        </button>

                      ))

                    ) : (

                      <div className="no-employees-found">
                        <Search size={18} />

                        <p>
                          {employees.length === 0
                            ? "No employees found. Create an employee account first."
                            : "No matching employees found."}
                        </p>
                      </div>

                    )}

                  </div>
                )}

              </div>

              {employeeError && (
                <small className="task-error">
                  {employeeError}
                </small>
              )}

              {errors.employee && (
                <small className="task-error">
                  {errors.employee.message}
                </small>
              )}

            </div>

            {/* PRIORITY */}
            <div className="task-form-group">

              <label>
                Priority <span>*</span>
              </label>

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

          {/* DUE DATE AND STATUS */}
          <div className="task-form-row">

            <div className="task-form-group">

              <label>
                Due Date <span>*</span>
              </label>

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

            <div className="task-form-group">

              <label>
                Task Status <span>*</span>
              </label>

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

          {/* OPTIONAL FILE ATTACHMENT */}
          <div className="task-form-group attachment-group">

            <label>
              Attach Image / Document
              <span className="optional-label">(Optional)</span>
            </label>

            <div className="attachment-upload-box">

              <input
                id="taskAttachment"
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.txt"
                onChange={handleFileChange}
                hidden
              />

              <label
                htmlFor="taskAttachment"
                className="attachment-upload-button"
              >
                <Paperclip size={20} />

                <span>
                  {selectedFile ? "Change File" : "Choose File"}
                </span>
              </label>

              <p className="attachment-hint">
                PNG, JPG, WEBP, PDF, DOC, DOCX or TXT (Max 5 MB)
              </p>

            </div>

            {selectedFile && (
              <div className="selected-file">

                <div className="selected-file-info">
                  <FileText size={20} />

                  <div>
                    <strong>{selectedFile.name}</strong>

                    <small>
                      {(selectedFile.size / 1024).toFixed(1)} KB
                    </small>
                  </div>
                </div>

                <button
                  type="button"
                  className="remove-file-button"
                  onClick={removeFile}
                  title="Remove file"
                >
                  <X size={18} />
                </button>

              </div>
            )}

            {fileError && (
              <small className="task-error">
                {fileError}
              </small>
            )}

          </div>

          {/* BUTTONS */}
          <div className="task-form-actions">

            <button
              type="button"
              className="task-cancel-button"
              onClick={() => navigate("/dashboard")}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="task-submit-button"
              disabled={
                submitting ||
                loadingEmployees ||
                loadingProjects ||
                projects.length === 0
              }
            >
              <ClipboardList size={18} />
              {submitting ? "Creating..." : "Create Task"}
            </button>

          </div>

        </form>

      </main>
    </div>
  );
}

export default CreateTask;