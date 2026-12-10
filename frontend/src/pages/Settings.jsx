import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Bell,
  Shield,
  Palette,
  LogOut,
  Save,
  Globe,
  Info,
  Lock,
  CheckCircle,
  Settings as SettingsIcon
} from "lucide-react";

import "./Settings.css";

function SettingsPage() {
  const navigate = useNavigate();

  const currentUser = JSON.parse(
    localStorage.getItem("pulseworks_user") || "{}"
  );

  const [profile, setProfile] = useState({
    name:
      localStorage.getItem("pulseworks_name") ||
      currentUser.name ||
      "User",
    email:
      localStorage.getItem("pulseworks_email") ||
      currentUser.email ||
      "",
    role: currentUser.role || "Admin"
  });

  const [notifications, setNotifications] = useState({
    enabled: true,
    newTask: true,
    deadline: true,
    status: false
  });

  const [theme, setTheme] = useState(
    localStorage.getItem("pulseworks_theme") || "Light"
  );

  const [preferences, setPreferences] = useState({
    language: "English",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "12-hour"
  });

  const handleProfileChange = (e) => {
    setProfile({
      ...profile,
      [e.target.name]: e.target.value
    });
  };

  const handleSave = () => {
    localStorage.setItem("pulseworks_name", profile.name);
    localStorage.setItem("pulseworks_email", profile.email);

    const updatedUser = {
      ...currentUser,
      name: profile.name,
      email: profile.email
    };

    localStorage.setItem(
      "pulseworks_user",
      JSON.stringify(updatedUser)
    );

    alert("Profile updated successfully!");
  };

  const handleNotificationChange = (name) => {
    setNotifications((previous) => ({
      ...previous,
      [name]: !previous[name]
    }));
  };

  const handleThemeChange = (e) => {
    const selectedTheme = e.target.value;
    setTheme(selectedTheme);
    localStorage.setItem("pulseworks_theme", selectedTheme);
  };

  const handlePreferenceChange = (e) => {
    setPreferences({
      ...preferences,
      [e.target.name]: e.target.value
    });
  };

  const handleSavePreferences = () => {
    localStorage.setItem(
      "pulseworks_preferences",
      JSON.stringify(preferences)
    );

    localStorage.setItem(
      "pulseworks_notifications",
      JSON.stringify(notifications)
    );

    alert("Preferences saved successfully!");
  };

  const handleLogout = () => {
    const confirmLogout = window.confirm(
      "Are you sure you want to logout?"
    );

    if (confirmLogout) {
      localStorage.removeItem("pulseworks_user");
      navigate("/login");
    }
  };

  return (
    <div className="settings-page">

      <div className="settings-header">
        <div>
          <h1>Settings</h1>
          <p>Manage your account and application preferences.</p>
        </div>

        <div className="settings-header-badge">
          <SettingsIcon size={17} />
          Application Settings
        </div>
      </div>

      <section className="settings-card">
        <div className="settings-section-heading">
          <User size={21} />
          <div>
            <h2>Profile Information</h2>
            <p>Update your personal account details.</p>
          </div>
        </div>

        <div className="settings-form">
          <label>
            Full Name
            <input
              type="text"
              name="name"
              value={profile.name}
              onChange={handleProfileChange}
              placeholder="Enter your full name"
            />
          </label>

          <label>
            Email Address
            <input
              type="email"
              name="email"
              value={profile.email}
              onChange={handleProfileChange}
              placeholder="Enter your email"
            />
          </label>

          <label>
            Account Role
            <input
              type="text"
              value={profile.role}
              disabled
            />
          </label>
        </div>

        <button className="settings-save-btn" onClick={handleSave}>
          <Save size={17} />
          Save Changes
        </button>
      </section>

      <section className="settings-card">
        <div className="settings-section-heading">
          <Bell size={21} />
          <div>
            <h2>Notifications</h2>
            <p>Choose which notifications you want to receive.</p>
          </div>
        </div>

        <div className="settings-options">
          <label className="settings-toggle-row">
            <div>
              <strong>Enable Notifications</strong>
              <small>Turn all notification preferences on or off.</small>
            </div>

            <input
              type="checkbox"
              checked={notifications.enabled}
              onChange={() => handleNotificationChange("enabled")}
            />
          </label>

          <label className="settings-toggle-row">
            <div>
              <strong>New Task Assigned</strong>
              <small>When a new task is assigned to you.</small>
            </div>

            <input
              type="checkbox"
              checked={notifications.newTask}
              disabled={!notifications.enabled}
              onChange={() => handleNotificationChange("newTask")}
            />
          </label>

          <label className="settings-toggle-row">
            <div>
              <strong>Deadline Reminders</strong>
              <small>Receive reminders about upcoming deadlines.</small>
            </div>

            <input
              type="checkbox"
              checked={notifications.deadline}
              disabled={!notifications.enabled}
              onChange={() => handleNotificationChange("deadline")}
            />
          </label>

          <label className="settings-toggle-row">
            <div>
              <strong>Task Status Updates</strong>
              <small>When the status of a task changes.</small>
            </div>

            <input
              type="checkbox"
              checked={notifications.status}
              disabled={!notifications.enabled}
              onChange={() => handleNotificationChange("status")}
            />
          </label>
        </div>
      </section>

      <section className="settings-card">
        <div className="settings-section-heading">
          <Palette size={21} />
          <div>
            <h2>Appearance</h2>
            <p>Customize your application display preference.</p>
          </div>
        </div>

        <label className="settings-label">
          Theme
          <select value={theme} onChange={handleThemeChange}>
            <option value="Light">Light</option>
            <option value="Dark">Dark</option>
          </select>
        </label>
      </section>

      <section className="settings-card">
        <div className="settings-section-heading">
          <Shield size={21} />
          <div>
            <h2>Security</h2>
            <p>Information about your account security.</p>
          </div>
        </div>

        <div className="settings-security-box">
          <div className="settings-security-icon">
            <Lock size={20} />
          </div>

          <div className="settings-security-content">
            <strong>Password Management</strong>
            <p>
              Password changes and account security controls
              will be connected after backend authentication.
            </p>
          </div>

          <span className="settings-coming-soon">Coming Soon</span>
        </div>
      </section>

      <section className="settings-card">
        <div className="settings-section-heading">
          <Globe size={21} />
          <div>
            <h2>Preferences</h2>
            <p>Customize your regional and display preferences.</p>
          </div>
        </div>

        <div className="settings-form">
          <label>
            Language
            <select
              name="language"
              value={preferences.language}
              onChange={handlePreferenceChange}
            >
              <option value="English">English</option>
            </select>
          </label>

          <label>
            Date Format
            <select
              name="dateFormat"
              value={preferences.dateFormat}
              onChange={handlePreferenceChange}
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </label>

          <label>
            Time Format
            <select
              name="timeFormat"
              value={preferences.timeFormat}
              onChange={handlePreferenceChange}
            >
              <option value="12-hour">12-hour</option>
              <option value="24-hour">24-hour</option>
            </select>
          </label>
        </div>

        <button
          className="settings-save-btn"
          onClick={handleSavePreferences}
        >
          <Save size={17} />
          Save Preferences
        </button>
      </section>

      <section className="settings-card">
        <div className="settings-section-heading">
          <Info size={21} />
          <div>
            <h2>Application Information</h2>
            <p>Information about PulseWorks-AI.</p>
          </div>
        </div>

        <div className="settings-info-grid">
          <div className="settings-info-item">
            <span>Application Name</span>
            <strong>PulseWorks-AI</strong>
          </div>

          <div className="settings-info-item">
            <span>Version</span>
            <strong>1.0.0</strong>
          </div>

          <div className="settings-info-item">
            <span>Environment</span>
            <strong>Development</strong>
          </div>

          <div className="settings-info-item">
            <span>System Status</span>
            <strong className="settings-online">
              <CheckCircle size={15} />
              Online
            </strong>
          </div>
        </div>
      </section>

      <section className="settings-card settings-account-card">
        <div className="settings-section-heading">
          <User size={21} />
          <div>
            <h2>Account</h2>
            <p>Manage your current session.</p>
          </div>
        </div>

        <button
          className="settings-logout-btn"
          onClick={handleLogout}
        >
          <LogOut size={17} />
          Logout
        </button>
      </section>

      <div className="settings-footer">
        PulseWorks-AI © 2026. All rights reserved.
      </div>

    </div>
  );
}

export default SettingsPage;