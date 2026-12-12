import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation
} from "react-router-dom";

import { useEffect } from "react";
import socket from "./socket";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import CreateTask from "./pages/CreateTask";
import EditTask from "./pages/EditTask";
import Tasks from "./pages/Tasks";
import Employees from "./pages/Employees";
import Teams from "./pages/Teams";
import SettingsPage from "./pages/Settings";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import AIAssistant from "./pages/AIAssistant";
import Projects from "./pages/Projects";
import SystemBanner from "./components/SystemBanner";
import ActivityFeed from "./pages/ActivityFeed";
import DocumentManagement from "./pages/DocumentManagement";
import DocumentQA from "./pages/DocumentQA";

// Socket connection manager
function SocketManager() {
  const location = useLocation();

  useEffect(() => {
    const user = JSON.parse(
      localStorage.getItem("pulseworks_user") || "null"
    );

    if (!user) {
      socket.removeAllListeners("newNotification");
      socket.disconnect();
      return;
    }

    if (!socket.connected) {
      socket.connect();
    }

    const handleNotification = (notification) => {
      console.log("New notification received:", notification);

      window.dispatchEvent(
        new CustomEvent("newNotification", {
          detail: notification
        })
      );
    };

    socket.off("newNotification", handleNotification);
    socket.on("newNotification", handleNotification);

    return () => {
      socket.off("newNotification", handleNotification);
    };
  }, [location.pathname]);

  return null;
}

// Protected Route
function ProtectedRoute({ children, allowedRoles }) {
  const user = JSON.parse(
    localStorage.getItem("pulseworks_user") || "null"
  );

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === "admin" || user.role === "manager") {
      return <Navigate to="/dashboard" replace />;
    }

    return <Navigate to="/employee-dashboard" replace />;
  }

  return (
    <>
      <SystemBanner />
      {children}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <SocketManager />

      <Routes>
        <Route path="/" element={<Landing />} />

        <Route path="/login" element={<Login />} />

        {/* Admin and Manager Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager"]}>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Employee Dashboard */}
        <Route
          path="/employee-dashboard"
          element={
            <ProtectedRoute allowedRoles={["employee"]}>
              <EmployeeDashboard />
            </ProtectedRoute>
          }
        />

        {/* Create Task */}
        <Route
          path="/create-task"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager"]}>
              <CreateTask />
            </ProtectedRoute>
          }
        />

        {/* Edit Task */}
        <Route
          path="/edit-task/:id"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager", "employee"]}>
              <EditTask />
            </ProtectedRoute>
          }
        />

        {/* Tasks */}
        <Route
          path="/tasks"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager"]}>
              <Tasks />
            </ProtectedRoute>
          }
        />

        {/* Employee Management */}
        <Route
          path="/employees"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <Employees />
            </ProtectedRoute>
          }
        />

        {/* Team Management */}
        <Route
          path="/teams"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <Teams />
            </ProtectedRoute>
          }
        />

        {/* Projects */}
        <Route
          path="/projects"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager", "employee"]}>
              <Projects />
            </ProtectedRoute>
          }
        />

        {/* Settings */}
        <Route
          path="/settings"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager", "employee"]}>
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        {/* AI Assistant */}
        <Route
          path="/ai-assistant"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager", "employee"]}>
              <AIAssistant />
            </ProtectedRoute>
          }
        />

        {/* Document Management */}
        <Route
          path="/documents"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager", "employee"]}>
              <DocumentManagement />
            </ProtectedRoute>
          }
        />

        {/* Document Q&A */}
        <Route
          path="/document-qa"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager", "employee"]}>
              <DocumentQA />
            </ProtectedRoute>
          }
        />

        {/* Activity Feed */}
        <Route
          path="/activity-feed"
          element={
            <ProtectedRoute allowedRoles={["admin", "manager", "employee"]}>
              <ActivityFeed />
            </ProtectedRoute>
          }
        />

        <Route
          path="/signup"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;