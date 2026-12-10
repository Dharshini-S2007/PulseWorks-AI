import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Plus,
  Search,
  ArrowLeft,
  Edit,
  Trash2,
  X,
  User,
  UsersRound,
} from "lucide-react";

import API from "../api/axios";
import "./Teams.css";

function Teams() {
  const [teams, setTeams] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    teamLeader: "",
    members: [],
  });

  // FETCH TEAMS - USED AFTER CREATE, UPDATE AND DELETE
  const fetchTeams = async () => {
    try {
      setLoading(true);

      const response = await API.get("/teams", {
        params: {
          search,
          page: 1,
          limit: 100,
        },
      });

      setTeams(response.data.teams || []);
    } catch (error) {
      console.error("Teams loading error:", error);

      alert(
        error.response?.data?.message ||
          "Unable to load teams."
      );
    } finally {
      setLoading(false);
    }
  };

  // INITIAL TEAM FETCHING AND SEARCH
  useEffect(() => {
    let isMounted = true;

    const loadTeams = async () => {
      try {
        const response = await API.get("/teams", {
          params: {
            search,
            page: 1,
            limit: 100,
          },
        });

        if (isMounted) {
          setTeams(response.data.teams || []);
        }
      } catch (error) {
        console.error("Teams loading error:", error);

        if (isMounted) {
          alert(
            error.response?.data?.message ||
              "Unable to load teams."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadTeams();

    return () => {
      isMounted = false;
    };
  }, [search]);

  // INITIAL EMPLOYEE FETCHING
  useEffect(() => {
    let isMounted = true;

    const loadEmployees = async () => {
      try {
        const response = await API.get("/users");

        const employeeList = response.data.employees || [];

        if (isMounted) {
          setEmployees(
            employeeList.filter(
              (employee) =>
                employee.role === "employee" &&
                employee.status !== "Inactive"
            )
          );
        }
      } catch (error) {
        console.error("Employee loading error:", error);
      }
    };

    loadEmployees();

    return () => {
      isMounted = false;
    };
  }, []);

  // INPUT HANDLING
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // MEMBER SELECTION
  const handleMemberChange = (employeeId) => {
    setFormData((previous) => {
      const alreadySelected =
        previous.members.includes(employeeId);

      return {
        ...previous,
        members: alreadySelected
          ? previous.members.filter(
              (id) => id !== employeeId
            )
          : [...previous.members, employeeId],
      };
    });
  };

  // RESET FORM
  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      teamLeader: "",
      members: [],
    });

    setEditingTeam(null);
    setShowForm(false);
  };

  // OPEN CREATE FORM
  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  // OPEN EDIT FORM
  const openEditForm = (team) => {
    setEditingTeam(team);

    setFormData({
      name: team.name || "",
      description: team.description || "",
      teamLeader:
        team.teamLeader?._id || team.teamLeader || "",
      members: (team.members || []).map((member) =>
        typeof member === "object" ? member._id : member
      ),
    });

    setShowForm(true);
  };

  // CREATE / UPDATE TEAM
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!formData.name.trim()) {
      alert("Please enter a team name.");
      return;
    }

    if (!formData.teamLeader) {
      alert("Please select a team leader.");
      return;
    }

    if (formData.members.length === 0) {
      alert("Please select at least one team member.");
      return;
    }

    try {
      setSubmitting(true);

      const teamData = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        teamLeader: formData.teamLeader,
        members: formData.members,
      };

      let response;

      if (editingTeam) {
        response = await API.put(
          `/teams/${editingTeam._id}`,
          teamData
        );
      } else {
        response = await API.post("/teams", teamData);
      }

      alert(
        response.data.message ||
          (editingTeam
            ? "Team updated successfully!"
            : "Team created successfully!")
      );

      resetForm();
      fetchTeams();
    } catch (error) {
      console.error("Team save error:", error);

      alert(
        error.response?.data?.message ||
          "Unable to save the team."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // DELETE TEAM
  const handleDelete = async (teamId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this team?"
    );

    if (!confirmed) return;

    try {
      const response = await API.delete(
        `/teams/${teamId}`
      );

      alert(
        response.data.message ||
          "Team deleted successfully!"
      );

      fetchTeams();
    } catch (error) {
      console.error("Team deletion error:", error);

      alert(
        error.response?.data?.message ||
          "Unable to delete this team."
      );
    }
  };

  return (
    <div className="teams-page">

      {/* HEADER */}
      <header className="teams-header">

        <Link to="/dashboard" className="teams-brand">
          <span className="teams-brand-icon">P</span>
          PulseWorks<span>-AI</span>
        </Link>

        <Link to="/dashboard" className="teams-back-link">
          <ArrowLeft size={17} />
          Dashboard
        </Link>

      </header>

      <main className="teams-content">

        {/* PAGE TITLE */}
        <div className="teams-heading">

          <div>
            <span className="teams-label">
              ORGANIZATION MANAGEMENT
            </span>

            <h1>Team Management</h1>

            <p>
              Create teams, assign leaders and organize
              your employees.
            </p>
          </div>

          <button
            className="teams-create-button"
            onClick={openCreateForm}
          >
            <Plus size={18} />
            Create Team
          </button>

        </div>

        {/* SUMMARY */}
        <div className="teams-summary">

          <div className="teams-summary-card">
            <div className="teams-summary-icon">
              <UsersRound size={22} />
            </div>

            <div>
              <span>Total Teams</span>
              <h2>{teams.length}</h2>
            </div>
          </div>

          <div className="teams-summary-card">
            <div className="teams-summary-icon">
              <Users size={22} />
            </div>

            <div>
              <span>Available Employees</span>
              <h2>{employees.length}</h2>
            </div>
          </div>

        </div>

        {/* SEARCH */}
        <div className="teams-toolbar">

          <div className="teams-search">
            <Search size={19} />

            <input
              type="text"
              placeholder="Search teams..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

        </div>

        {/* TEAM LIST */}
        <section className="teams-list-section">

          <div className="teams-list-heading">
            <h2>All Teams</h2>
            <span>{teams.length} teams</span>
          </div>

          {loading ? (

            <div className="teams-empty">
              Loading teams...
            </div>

          ) : teams.length === 0 ? (

            <div className="teams-empty">
              <UsersRound size={38} />

              <h3>No teams found</h3>

              <p>
                Create your first team to get started.
              </p>
            </div>

          ) : (

            <div className="teams-grid">

              {teams.map((team) => (

                <article
                  className="team-card"
                  key={team._id}
                >

                  <div className="team-card-top">

                    <div className="team-card-icon">
                      <UsersRound size={23} />
                    </div>

                    <span
                      className={`team-status ${
                        team.status === "Inactive"
                          ? "team-inactive"
                          : "team-active"
                      }`}
                    >
                      {team.status || "Active"}
                    </span>

                  </div>

                  <h3>{team.name}</h3>

                  <p className="team-description">
                    {team.description ||
                      "No description provided."}
                  </p>

                  <div className="team-leader-info">

                    <User size={17} />

                    <div>
                      <small>Team Leader</small>

                      <strong>
                        {team.teamLeader?.name ||
                          "Not assigned"}
                      </strong>
                    </div>

                  </div>

                  <div className="team-members-info">

                    <Users size={17} />

                    <span>
                      {team.members?.length || 0} Members
                    </span>

                  </div>

                  <div className="team-card-actions">

                    <button
                      className="team-edit-button"
                      onClick={() => openEditForm(team)}
                    >
                      <Edit size={16} />
                      Edit
                    </button>

                    <button
                      className="team-delete-button"
                      onClick={() => handleDelete(team._id)}
                    >
                      <Trash2 size={16} />
                      Delete
                    </button>

                  </div>

                </article>

              ))}

            </div>

          )}

        </section>

      </main>

      {/* CREATE / EDIT MODAL */}
      {showForm && (

        <div className="teams-modal-overlay">

          <div className="teams-modal">

            <div className="teams-modal-header">

              <div>
                <span className="teams-label">
                  TEAM DETAILS
                </span>

                <h2>
                  {editingTeam
                    ? "Edit Team"
                    : "Create New Team"}
                </h2>
              </div>

              <button
                className="teams-modal-close"
                onClick={resetForm}
                type="button"
              >
                <X size={21} />
              </button>

            </div>

            <form onSubmit={handleSubmit}>

              {/* TEAM NAME */}
              <div className="teams-form-group">

                <label>Team Name *</label>

                <input
                  type="text"
                  name="name"
                  placeholder="Enter team name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  maxLength={100}
                />

              </div>

              {/* DESCRIPTION */}
              <div className="teams-form-group">

                <label>Description</label>

                <textarea
                  name="description"
                  placeholder="Describe the team's responsibilities..."
                  rows="3"
                  value={formData.description}
                  onChange={handleChange}
                />

              </div>

              {/* TEAM LEADER */}
              <div className="teams-form-group">

                <label>Team Leader *</label>

                <select
                  name="teamLeader"
                  value={formData.teamLeader}
                  onChange={handleChange}
                  required
                >

                  <option value="">
                    Select team leader
                  </option>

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

              {/* MEMBERS */}
              <div className="teams-form-group">

                <label>Team Members *</label>

                <div className="teams-member-list">

                  {employees.length === 0 ? (

                    <p className="teams-no-employees">
                      No active employees available.
                    </p>

                  ) : (

                    employees.map((employee) => (

                      <label
                        className="teams-member-option"
                        key={employee._id}
                      >

                        <input
                          type="checkbox"
                          checked={formData.members.includes(
                            employee._id
                          )}
                          onChange={() =>
                            handleMemberChange(employee._id)
                          }
                        />

                        <span className="teams-member-avatar">
                          {employee.name?.charAt(0).toUpperCase()}
                        </span>

                        <span>
                          {employee.name}
                        </span>

                      </label>

                    ))

                  )}

                </div>

              </div>

              {/* BUTTONS */}
              <div className="teams-modal-actions">

                <button
                  type="button"
                  className="teams-cancel-button"
                  onClick={resetForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="teams-save-button"
                  disabled={submitting}
                >
                  {submitting
                    ? "Saving..."
                    : editingTeam
                    ? "Update Team"
                    : "Create Team"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

export default Teams;