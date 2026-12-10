import { useEffect, useState } from "react";
import API from "../api/axios";
import "./Projects.css";

const emptyForm = {
  name: "",
  description: "",
  startDate: "",
  endDate: "",
  projectManager: "",
  teams: [],
  status: "Planning",
};

function Projects() {
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [managers, setManagers] = useState([]);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const currentUser = JSON.parse(
    localStorage.getItem("pulseworks_user") || "{}"
  );

  const isAdmin = currentUser.role === "admin";
  const isManager = currentUser.role === "manager";
  const isEmployee = currentUser.role === "employee";

  const canManageProjects = isAdmin || isManager;

  // INITIAL DATA FETCH
  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      // Fetch projects
      try {
        const response = await API.get("/projects");

        if (isMounted) {
          setProjects(response.data.projects || []);
          setError("");
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message || "Unable to load projects."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }

      // Get current role from localStorage
      const user = JSON.parse(
        localStorage.getItem("pulseworks_user") || "{}"
      );

      const userIsAdmin = user.role === "admin";
      const userCanManage =
        userIsAdmin || user.role === "manager";

      // Fetch teams for Admin and Manager
      if (userCanManage) {
        try {
          const response = await API.get("/teams");

          if (isMounted) {
            setTeams(response.data.teams || []);
          }
        } catch (err) {
          console.error("Unable to load teams:", err);
        }
      }

      // Fetch managers for Admin only
      if (userIsAdmin) {
        try {
          const response = await API.get("/users/all", {
            params: {
              role: "manager",
              status: "Active",
              limit: 100,
            },
          });

          if (isMounted) {
            setManagers(
              (response.data.users || []).filter(
                (manager) => manager.role === "manager"
              )
            );
          }
        } catch (err) {
          console.error("Unable to load managers:", err);
        }
      }
    };

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, []);

  // FETCH PROJECTS - USED WHEN REFRESHING AFTER CRUD
  const fetchProjects = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/projects");

      setProjects(response.data.projects || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load projects."
      );
    } finally {
      setLoading(false);
    }
  };

 

  

  // INPUT CHANGE
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ADD TEAM
  const handleTeamChange = (e) => {
    const selectedTeam = e.target.value;

    if (!selectedTeam) return;

    setForm((previous) => {
      const alreadySelected = previous.teams.includes(selectedTeam);

      return {
        ...previous,
        teams: alreadySelected
          ? previous.teams
          : [...previous.teams, selectedTeam],
      };
    });

    e.target.value = "";
  };

  // REMOVE TEAM
  const removeTeam = (teamId) => {
    setForm((previous) => ({
      ...previous,
      teams: previous.teams.filter((id) => id !== teamId),
    }));
  };

  // OPEN CREATE FORM
  const openCreateForm = () => {
    if (!canManageProjects) return;

    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // OPEN EDIT FORM
  const openEditForm = (project) => {
    if (!canManageProjects) return;

    setEditingId(project._id);

    setForm({
      name: project.name || "",
      description: project.description || "",
      startDate: project.startDate
        ? project.startDate.slice(0, 10)
        : "",
      endDate: project.endDate
        ? project.endDate.slice(0, 10)
        : "",
      projectManager:
        project.projectManager?._id ||
        project.projectManager ||
        "",
      teams: (project.teams || []).map((team) =>
        typeof team === "string" ? team : team._id
      ),
      status: project.status || "Planning",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // CREATE / UPDATE PROJECT
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!canManageProjects) return;

    setError("");
    setSuccess("");

    if (!form.name.trim()) {
      setError("Project name is required.");
      return;
    }

    if (!form.startDate || !form.endDate) {
      setError("Please select both project dates.");
      return;
    }

    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    if (isAdmin && !form.projectManager) {
      setError("Please select a Project Manager.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        teams: form.teams,
        status: form.status,
      };

      if (isAdmin) {
        payload.projectManager = form.projectManager;
      }

      if (editingId) {
        await API.put(`/projects/${editingId}`, payload);
        setSuccess("Project updated successfully.");
      } else {
        await API.post("/projects", payload);
        setSuccess("Project created successfully.");
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);

      await fetchProjects();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save project."
      );
    } finally {
      setSaving(false);
    }
  };

  // DELETE PROJECT
  const handleDelete = async (projectId) => {
    if (!isAdmin) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this project?"
    );

    if (!confirmed) return;

    try {
      await API.delete(`/projects/${projectId}`);

      setSuccess("Project deleted successfully.");
      setError("");

      await fetchProjects();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to delete project."
      );
    }
  };

  // SEARCH AND FILTER
  const filteredProjects = projects.filter((project) => {
    const matchesSearch =
      project.name?.toLowerCase().includes(search.toLowerCase()) ||
      project.description?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      !statusFilter || project.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // GET MANAGER NAME
  const getManagerName = (manager) => {
    if (!manager) return "Not assigned";

    if (typeof manager === "string") return manager;

    return (
      manager.fullName ||
      manager.name ||
      manager.email ||
      "Unknown"
    );
  };

  return (
    <div className="projects-page">
      <div className="projects-header">
        <div>
          <h1>Project Management</h1>
          <p>
            {isEmployee
              ? "View your assigned projects and track their progress."
              : "Create, organize and track your projects."}
          </p>
        </div>

        {canManageProjects && (
          <button
            className="project-primary-btn"
            onClick={openCreateForm}
          >
            + Create Project
          </button>
        )}
      </div>

      {error && (
        <div className="project-alert error">
          {error}
        </div>
      )}

      {success && (
        <div className="project-alert success">
          {success}
        </div>
      )}

      <div className="projects-toolbar">
        <input
          type="text"
          placeholder="Search projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="Planning">Planning</option>
          <option value="Active">Active</option>
          <option value="On Hold">On Hold</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {/* CREATE / EDIT FORM - ADMIN AND MANAGER ONLY */}
      {showForm && canManageProjects && (
        <div className="project-modal-overlay">
          <div className="project-modal">
            <div className="project-modal-header">
              <h2>
                {editingId ? "Edit Project" : "Create Project"}
              </h2>

              <button
                type="button"
                className="project-close-btn"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Project Name *</label>

              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter project name"
                required
              />

              <label>Description</label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Describe the project"
                rows="3"
              />

              <div className="project-form-row">
                <div>
                  <label>Start Date *</label>

                  <input
                    type="date"
                    name="startDate"
                    value={form.startDate}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div>
                  <label>End Date *</label>

                  <input
                    type="date"
                    name="endDate"
                    value={form.endDate}
                    onChange={handleChange}
                    min={form.startDate || undefined}
                    required
                  />
                </div>
              </div>

              {/* PROJECT MANAGER - ADMIN ONLY */}
              {isAdmin && (
                <>
                  <label>Project Manager *</label>

                  <select
                    name="projectManager"
                    value={form.projectManager}
                    onChange={handleChange}
                    required
                  >
                    <option value="">
                      Select Project Manager
                    </option>

                    {managers.map((manager) => (
                      <option
                        key={manager._id}
                        value={manager._id}
                      >
                        {manager.fullName || manager.name} (
                        {manager.email})
                      </option>
                    ))}
                  </select>

                  {managers.length === 0 && (
                    <small>
                      No active managers found. Please create an
                      active Manager account first.
                    </small>
                  )}
                </>
              )}

              <label>Assign Teams</label>

              <select
                defaultValue=""
                onChange={handleTeamChange}
              >
                <option value="">
                  Select a team to add
                </option>

                {teams
                  .filter(
                    (team) => !form.teams.includes(team._id)
                  )
                  .map((team) => (
                    <option key={team._id} value={team._id}>
                      {team.name}
                    </option>
                  ))}
              </select>

              <div className="selected-project-teams">
                {form.teams.map((teamId) => {
                  const team = teams.find(
                    (item) => item._id === teamId
                  );

                  return (
                    <span
                      className="project-team-tag"
                      key={teamId}
                    >
                      {team?.name || "Selected team"}

                      <button
                        type="button"
                        onClick={() => removeTeam(teamId)}
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>

              <label>Project Status</label>

              <select
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
              </select>

              <div className="project-form-actions">
                <button
                  type="button"
                  className="project-cancel-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="project-primary-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Update Project"
                    : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PROJECT LIST */}
      {loading ? (
        <div className="projects-empty">
          Loading projects...
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="projects-empty">
          <h3>No projects found</h3>
          <p>
            {isEmployee
              ? "No projects have been assigned to you yet."
              : "Create a project or change your search filters."}
          </p>
        </div>
      ) : (
        <div className="projects-grid">
          {filteredProjects.map((project) => (
            <div className="project-card" key={project._id}>
              <div className="project-card-top">
                <span
                  className={`project-status ${project.status
                    ?.toLowerCase()
                    .replaceAll(" ", "-")}`}
                >
                  {project.status}
                </span>

                <span className="project-progress-number">
                  {project.progress || 0}%
                </span>
              </div>

              <h3>{project.name}</h3>

              <p className="project-description">
                {project.description || "No description provided."}
              </p>

              <div className="project-progress-track">
                <div
                  className="project-progress-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, project.progress || 0)
                    )}%`,
                  }}
                />
              </div>

              <div className="project-details">
                <p>
                  <strong>Manager:</strong>{" "}
                  {getManagerName(project.projectManager)}
                </p>

                <p>
                  <strong>Teams:</strong>{" "}
                  {project.teams?.length || 0}
                </p>

                <p>
                  <strong>Start:</strong>{" "}
                  {project.startDate
                    ? new Date(project.startDate).toLocaleDateString()
                    : "-"}
                </p>

                <p>
                  <strong>End:</strong>{" "}
                  {project.endDate
                    ? new Date(project.endDate).toLocaleDateString()
                    : "-"}
                </p>
              </div>

              {/* EDIT - ADMIN AND MANAGER ONLY */}
              {canManageProjects && (
                <div className="project-card-actions">
                  <button
                    className="project-edit-btn"
                    onClick={() => openEditForm(project)}
                  >
                    Edit
                  </button>

                  {/* DELETE - ADMIN ONLY */}
                  {isAdmin && (
                    <button
                      className="project-delete-btn"
                      onClick={() => handleDelete(project._id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Projects;