import { useState, useEffect } from "react";
import {
  Users,
  Search,
  UserPlus,
  Trash2,
  X,
  Mail,
  Lock,
  User,
  Briefcase,
  KeyRound,
  Pencil,
  Power,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import API from "../api/axios";
import "./Employees.css";

function Employees() {
  const [search, setSearch] = useState("");
  const [employees, setEmployees] = useState([]);

  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const pageSize = 8;

  const [showForm, setShowForm] = useState(false);
  const [showResetForm, setShowResetForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);

  const [resetUser, setResetUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [resetPassword, setResetPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "employee",
    designation: "",
    password: "",
  });

  const [editData, setEditData] = useState({
    name: "",
    email: "",
    role: "employee",
    designation: "",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // FETCH ALL USERS
  const fetchEmployees = async () => {
    try {
      setLoading(true);

      const response = await API.get("/users/all");

      setEmployees(response.data.users || []);
      setError("");
    } catch (err) {
      console.error("Fetch users error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load users. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // INITIAL FETCH
  useEffect(() => {
    let isMounted = true;

    const loadEmployees = async () => {
      try {
        const response = await API.get("/users/all");

        if (isMounted) {
          setEmployees(response.data.users || []);
          setError("");
        }
      } catch (err) {
        console.error("Fetch users error:", err);

        if (isMounted) {
          setError(
            err.response?.data?.message ||
              "Unable to load users. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadEmployees();

    return () => {
      isMounted = false;
    };
  }, []);

  // HANDLE ADD FORM INPUTS
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // CREATE MANAGER OR EMPLOYEE
  const handleAddEmployee = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    const name = formData.name.trim();
    const email = formData.email.trim().toLowerCase();
    const password = formData.password.trim();
    const designation = formData.designation.trim();
    const role = formData.role;

    if (!name || !email || !password || !designation) {
      setError("Please fill in all fields.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (email === "admin@pulseworks.ai") {
      setError("This email is reserved for the administrator.");
      return;
    }

    try {
      setSaving(true);

      const userData = {
        name,
        email,
        password,
        designation,
      };

      let response;

      if (role === "manager") {
        response = await API.post("/users/manager", userData);
      } else {
        response = await API.post("/users", userData);
      }

      setMessage(
        response.data.message ||
          `${role === "manager" ? "Manager" : "Employee"} account created successfully!`
      );

      setFormData({
        name: "",
        email: "",
        role: "employee",
        designation: "",
        password: "",
      });

      setShowForm(false);
      await fetchEmployees();
    } catch (err) {
      console.error("Create user error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to create account. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // OPEN EDIT MODAL
  const openEditForm = (employee) => {
    setEditUser(employee);

    setEditData({
      name: employee.name || "",
      email: employee.email || "",
      role: employee.role || "employee",
      designation: employee.designation || "",
    });

    setError("");
    setMessage("");
    setShowEditForm(true);
  };

  // EDIT USER DETAILS
  const handleEditUser = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (
      !editData.name.trim() ||
      !editData.email.trim() ||
      !editData.designation.trim()
    ) {
      setError("Please fill in all fields.");
      return;
    }

    if (editData.email.trim().toLowerCase() === "admin@pulseworks.ai") {
      setError("This email is reserved for the administrator.");
      return;
    }

    try {
      setSaving(true);

      const response = await API.put(
        `/users/manage/${editUser._id}`,
        {
          name: editData.name.trim(),
          email: editData.email.trim().toLowerCase(),
          designation: editData.designation.trim(),
          role: editData.role,
        }
      );

      setMessage(response.data.message || "User updated successfully!");

      setShowEditForm(false);
      setEditUser(null);

      await fetchEmployees();
    } catch (err) {
      console.error("Update user error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to update user details."
      );
    } finally {
      setSaving(false);
    }
  };

  // ACTIVATE / DEACTIVATE ACCOUNT
  const handleToggleStatus = async (employee) => {
    const newStatus =
      employee.status === "Active" ? "Inactive" : "Active";

    const confirmed = window.confirm(
      `Are you sure you want to ${
        newStatus === "Active" ? "activate" : "deactivate"
      } ${employee.name}'s account?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await API.put(
        `/users/manage/${employee._id}`,
        { status: newStatus }
      );

      setMessage(
        response.data.message ||
          `Account ${newStatus.toLowerCase()} successfully.`
      );

      await fetchEmployees();
    } catch (err) {
      console.error("Status update error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to update account status."
      );
    }
  };

  // OPEN RESET PASSWORD FORM
  const openResetForm = (employee) => {
    setResetUser(employee);
    setResetPassword("");
    setError("");
    setMessage("");
    setShowResetForm(true);
  };

  // RESET ACCOUNT PASSWORD
  const handleResetPassword = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!resetPassword.trim()) {
      setError("Please enter a new password.");
      return;
    }

    if (resetPassword.trim().length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setResetting(true);

      const response = await API.put(
        `/users/manage/${resetUser._id}`,
        {
          password: resetPassword.trim(),
        }
      );

      setMessage(
        response.data.message || "Password updated successfully!"
      );

      setShowResetForm(false);
      setResetUser(null);
      setResetPassword("");
    } catch (err) {
      console.error("Reset password error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to reset password. Please try again."
      );
    } finally {
      setResetting(false);
    }
  };

  // DELETE USER
  const handleDeleteEmployee = async (employee) => {
    console.log("Delete button clicked:", employee);

    const confirmed = window.confirm(
      `Are you sure you want to delete ${employee.name}'s account? This action cannot be undone.`
    );

    if (!confirmed) {
      console.log("Deletion cancelled.");
      return;
    }

    try {
      setDeleting(true);
      setError("");
      setMessage("");

      console.log("Calling DELETE API...");
      console.log("User ID:", employee._id);
      console.log("API URL:", `/users/manage/${employee._id}`);

      const response = await API.delete(
        `/users/manage/${employee._id}`
      );

      console.log("Delete API response:", response.data);

      setMessage(
        response.data.message || "User deleted successfully!"
      );

      await fetchEmployees();

      console.log("Employee list refreshed.");
    } catch (err) {
      console.error("DELETE USER ERROR:", err);
      console.error("Server response:", err.response?.data);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to delete this account."
      );
    } finally {
      setDeleting(false);
    }
  };

  // SEARCH AND FILTER USERS
  const filteredEmployees = employees.filter((employee) => {
    const searchValue = search.toLowerCase();

    const matchesSearch =
      employee.name?.toLowerCase().includes(searchValue) ||
      employee.email?.toLowerCase().includes(searchValue) ||
      employee.designation?.toLowerCase().includes(searchValue) ||
      employee.role?.toLowerCase().includes(searchValue);

    const matchesRole =
      roleFilter === "all" || employee.role === roleFilter;

    const matchesStatus =
      statusFilter === "all" || employee.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  // PAGINATION
  const totalPages = Math.ceil(
    filteredEmployees.length / pageSize
  );

  const startIndex = (currentPage - 1) * pageSize;

  const paginatedEmployees = filteredEmployees.slice(
    startIndex,
    startIndex + pageSize
  );

  const closeAllModals = () => {
    setShowForm(false);
    setShowEditForm(false);
    setShowResetForm(false);
    setResetUser(null);
    setEditUser(null);
    setResetPassword("");
    setError("");
  };

  return (
    <div className="employees-page">
      {/* HEADER */}
      <div className="employees-header">
        <div>
          <h1>Employees & Managers</h1>
          <p>Manage your team members and their accounts</p>
        </div>

        <button
          className="add-employee-btn"
          onClick={() => {
            setShowForm(true);
            setError("");
            setMessage("");
          }}
        >
          <UserPlus size={18} />
          Add Member
        </button>
      </div>

      {/* SUCCESS MESSAGE */}
      {message && (
        <div
          style={{
            background: "#e8f8ed",
            color: "#217a3b",
            padding: "12px",
            borderRadius: "8px",
            marginBottom: "15px",
          }}
        >
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && !showForm && !showResetForm && !showEditForm && (
        <div
          style={{
            background: "#fdeaea",
            color: "#c0392b",
            padding: "12px",
            borderRadius: "8px",
            marginBottom: "15px",
          }}
        >
          {error}
        </div>
      )}

      {/* SUMMARY */}
      <div className="employee-summary">
        <Users size={28} />

        <div>
          <h2>{employees.length}</h2>
          <p>Total Team Members</p>
        </div>
      </div>

      {/* SEARCH AND FILTERS */}
      <div
        style={{
          display: "flex",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "20px",
          alignItems: "center",
        }}
      >
        <div
          className="employee-search"
          style={{ flex: "1 1 240px", marginBottom: 0 }}
        >
          <Search size={18} />

          <input
            type="text"
            placeholder="Search team members..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setCurrentPage(1);
          }}
          style={filterStyle}
        >
          <option value="all">All Roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="employee">Employee</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
          style={filterStyle}
        >
          <option value="all">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {/* USER LIST */}
      <div className="employee-list">
        {loading ? (
          <p className="no-employees">Loading team members...</p>
        ) : paginatedEmployees.length > 0 ? (
          paginatedEmployees.map((employee) => (
            <div className="employee-card" key={employee._id}>
              <div className="employee-avatar">
                {employee.name?.charAt(0).toUpperCase()}
              </div>

              <div className="employee-details">
                <h3>{employee.name}</h3>
                <p>{employee.email}</p>
                <p>{employee.designation || "No designation"}</p>

                <p style={{ textTransform: "capitalize" }}>
                  Role: {employee.role}
                </p>
              </div>

              <span className="employee-role">
                {employee.status || "Active"}
              </span>

              {/* ADMIN ACCOUNT IS PROTECTED */}
              {employee.role !== "admin" && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditForm(employee)}
                    title="Edit user"
                    style={actionButtonStyle("#f0edff", "#6545b8")}
                  >
                    <Pencil size={18} />
                  </button>

                  <button
                    type="button"
                    onClick={() => openResetForm(employee)}
                    title="Reset password"
                    style={actionButtonStyle("#f0edff", "#6545b8")}
                  >
                    <KeyRound size={18} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleStatus(employee)}
                    title={
                      employee.status === "Active"
                        ? "Deactivate account"
                        : "Activate account"
                    }
                    style={actionButtonStyle(
                      employee.status === "Active"
                        ? "#fff5e6"
                        : "#e8f8ed",
                      employee.status === "Active"
                        ? "#b7791f"
                        : "#217a3b"
                    )}
                  >
                    <Power size={18} />
                  </button>

                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => handleDeleteEmployee(employee)}
                    title="Delete account"
                    style={{
                      ...actionButtonStyle("#fff0f0", "#d33"),
                      opacity: deleting ? 0.5 : 1,
                      cursor: deleting ? "not-allowed" : "pointer",
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                </>
              )}
            </div>
          ))
        ) : (
          <p className="no-employees">
            No users match your search or filters.
          </p>
        )}
      </div>

      {/* PAGINATION */}
      {!loading && filteredEmployees.length > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "22px",
          }}
        >
          <p style={{ color: "#777", fontSize: "14px" }}>
            Showing {startIndex + 1}–
            {Math.min(startIndex + pageSize, filteredEmployees.length)} of{" "}
            {filteredEmployees.length} users
          </p>

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((page) => page - 1)}
              style={paginationButtonStyle}
            >
              <ChevronLeft size={18} />
              Previous
            </button>

            <span
              style={{
                padding: "9px 12px",
                fontSize: "14px",
                color: "#555",
              }}
            >
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((page) => page + 1)}
              style={paginationButtonStyle}
            >
              Next
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* ADD MEMBER MODAL */}
      {showForm && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <button
              type="button"
              onClick={closeAllModals}
              style={closeButtonStyle}
            >
              <X size={22} />
            </button>

            <h2 style={{ marginBottom: "8px" }}>
              Add New Team Member
            </h2>

            <p style={descriptionStyle}>
              Create a Manager or Employee login account.
            </p>

            <form onSubmit={handleAddEmployee}>
              <div style={fieldStyle}>
                <label>Name</label>
                <div className="auth-input-wrapper">
                  <User size={18} />
                  <input
                    type="text"
                    name="name"
                    placeholder="Enter full name"
                    value={formData.name}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div style={fieldStyle}>
                <label>Email Address</label>
                <div className="auth-input-wrapper">
                  <Mail size={18} />
                  <input
                    type="email"
                    name="email"
                    placeholder="Enter email address"
                    value={formData.email}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div style={fieldStyle}>
                <label>Account Role</label>
                <div className="auth-input-wrapper">
                  <Users size={18} />
                  <select
                    name="role"
                    value={formData.role}
                    onChange={handleChange}
                    style={selectInputStyle}
                  >
                    <option value="employee">Employee</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
              </div>

              <div style={fieldStyle}>
                <label>Job Designation</label>
                <div className="auth-input-wrapper">
                  <Briefcase size={18} />
                  <input
                    type="text"
                    name="designation"
                    placeholder="Example: Software Developer"
                    value={formData.designation}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <label>Temporary Password</label>
                <div className="auth-input-wrapper">
                  <Lock size={18} />
                  <input
                    type="password"
                    name="password"
                    placeholder="Create login password"
                    value={formData.password}
                    onChange={handleChange}
                  />
                </div>
              </div>

              {error && <p style={modalErrorStyle}>{error}</p>}

              <button
                type="submit"
                className="add-employee-btn"
                disabled={saving}
                style={{
                  width: "100%",
                  justifyContent: "center",
                  opacity: saving ? 0.7 : 1,
                }}
              >
                <UserPlus size={18} />
                {saving
                  ? "Creating..."
                  : `Create ${
                      formData.role === "manager" ? "Manager" : "Employee"
                    } Account`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {showEditForm && editUser && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <button
              type="button"
              onClick={closeAllModals}
              style={closeButtonStyle}
            >
              <X size={22} />
            </button>

            <h2 style={{ marginBottom: "8px" }}>Edit User</h2>

            <p style={descriptionStyle}>
              Update {editUser.name}'s account details.
            </p>

            <form onSubmit={handleEditUser}>
              <div style={fieldStyle}>
                <label>Name</label>
                <div className="auth-input-wrapper">
                  <User size={18} />
                  <input
                    value={editData.name}
                    onChange={(e) =>
                      setEditData({
                        ...editData,
                        name: e.target.value,
                      })
                    }
                    placeholder="Enter full name"
                  />
                </div>
              </div>

              <div style={fieldStyle}>
                <label>Email Address</label>
                <div className="auth-input-wrapper">
                  <Mail size={18} />
                  <input
                    type="email"
                    value={editData.email}
                    onChange={(e) =>
                      setEditData({
                        ...editData,
                        email: e.target.value,
                      })
                    }
                    placeholder="Enter email address"
                  />
                </div>
              </div>

              <div style={fieldStyle}>
                <label>Account Role</label>
                <div className="auth-input-wrapper">
                  <Users size={18} />
                  <select
                    value={editData.role}
                    onChange={(e) =>
                      setEditData({
                        ...editData,
                        role: e.target.value,
                      })
                    }
                    style={selectInputStyle}
                  >
                    <option value="employee">Employee</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <label>Job Designation</label>
                <div className="auth-input-wrapper">
                  <Briefcase size={18} />
                  <input
                    value={editData.designation}
                    onChange={(e) =>
                      setEditData({
                        ...editData,
                        designation: e.target.value,
                      })
                    }
                    placeholder="Enter designation"
                  />
                </div>
              </div>

              {error && <p style={modalErrorStyle}>{error}</p>}

              <button
                type="submit"
                className="add-employee-btn"
                disabled={saving}
                style={{
                  width: "100%",
                  justifyContent: "center",
                  opacity: saving ? 0.7 : 1,
                }}
              >
                <Pencil size={18} />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {showResetForm && resetUser && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <button
              type="button"
              onClick={closeAllModals}
              style={closeButtonStyle}
            >
              <X size={22} />
            </button>

            <h2 style={{ marginBottom: "8px" }}>
              Reset Password
            </h2>

            <p style={descriptionStyle}>
              Set a new password for {resetUser.name}.
            </p>

            <form onSubmit={handleResetPassword}>
              <div style={{ marginBottom: "20px" }}>
                <label>New Password</label>

                <div className="auth-input-wrapper">
                  <Lock size={18} />
                  <input
                    type="password"
                    placeholder="Enter new password"
                    value={resetPassword}
                    onChange={(e) =>
                      setResetPassword(e.target.value)
                    }
                    autoComplete="new-password"
                  />
                </div>

                <small style={{ color: "#777" }}>
                  Minimum 8 characters.
                </small>
              </div>

              {error && <p style={modalErrorStyle}>{error}</p>}

              <button
                type="submit"
                className="add-employee-btn"
                disabled={resetting}
                style={{
                  width: "100%",
                  justifyContent: "center",
                  opacity: resetting ? 0.7 : 1,
                }}
              >
                <KeyRound size={18} />
                {resetting ? "Updating..." : "Update Password"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const filterStyle = {
  padding: "12px 14px",
  border: "1px solid #e2e2e2",
  borderRadius: "9px",
  background: "#fff",
  fontSize: "14px",
  minWidth: "135px",
  outline: "none",
};

const actionButtonStyle = (background, color) => ({
  border: "none",
  background,
  color,
  padding: "9px",
  borderRadius: "8px",
  cursor: "pointer",
  marginLeft: "8px",
});

const overlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.45)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 1100,
  padding: "15px",
};

const modalStyle = {
  background: "#ffffff",
  width: "100%",
  maxWidth: "450px",
  padding: "30px",
  borderRadius: "16px",
  position: "relative",
  maxHeight: "90vh",
  overflowY: "auto",
};

const closeButtonStyle = {
  position: "absolute",
  right: "18px",
  top: "18px",
  border: "none",
  background: "transparent",
  cursor: "pointer",
};

const descriptionStyle = {
  color: "#777",
  marginBottom: "22px",
};

const fieldStyle = {
  marginBottom: "16px",
};

const selectInputStyle = {
  width: "100%",
  border: "none",
  outline: "none",
  background: "transparent",
  fontSize: "14px",
};

const modalErrorStyle = {
  color: "#d33",
  marginBottom: "15px",
};

const paginationButtonStyle = {
  display: "flex",
  alignItems: "center",
  gap: "5px",
  padding: "8px 12px",
  border: "1px solid #ddd",
  borderRadius: "8px",
  background: "#fff",
  cursor: "pointer",
};

export default Employees;