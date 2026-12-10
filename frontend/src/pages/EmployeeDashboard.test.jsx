import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

import EmployeeDashboard from "./EmployeeDashboard";
import API from "../api/axios";
import socket from "../socket";

// Mock API
vi.mock("../api/axios", () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
  },
}));

// Mock socket
vi.mock("../socket", () => ({
  default: {
    removeAllListeners: vi.fn(),
    disconnect: vi.fn(),
  },
}));

// Mock Notifications
vi.mock("../components/Notifications", () => ({
  default: () => <div>Notifications</div>,
}));

// Sample tasks
const sampleTasks = [
  {
    _id: "task1",
    title: "Complete React Project",
    description: "Finish frontend development",
    status: "Pending",
    priority: "High",
    dueDate: "2027-01-15",
  },
  {
    _id: "task2",
    title: "Complete Testing",
    description: "Write component tests",
    status: "Completed",
    priority: "Medium",
    dueDate: "2027-01-20",
  },
];

const renderDashboard = () => {
  return render(
    <MemoryRouter initialEntries={["/employee-dashboard"]}>
      <Routes>
        <Route
          path="/employee-dashboard"
          element={<EmployeeDashboard />}
        />

        <Route
          path="/login"
          element={<div>Login Page</div>}
        />

        <Route
          path="/projects"
          element={<div>Projects Page</div>}
        />
      </Routes>
    </MemoryRouter>
  );
};

describe("EmployeeDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    localStorage.clear();

    localStorage.setItem(
      "pulseworks_user",
      JSON.stringify({
        _id: "employee1",
        name: "Test Employee",
        role: "employee",
      })
    );

    API.get.mockResolvedValue({
      data: {
        tasks: sampleTasks,
      },
    });

    API.put.mockResolvedValue({
      data: {
        message: "Task updated successfully",
      },
    });

    API.post.mockResolvedValue({
      data: {
        message: "Logged out successfully",
      },
    });

    vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  // 1. Render dashboard
  it("should render the employee dashboard", async () => {
    renderDashboard();

    expect(
      screen.getByText("PulseWorks-AI")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Employee Workspace")
    ).toBeInTheDocument();

    expect(
      await screen.findByText("Welcome back, Test Employee!")
    ).toBeInTheDocument();
  });

  // 2. Fetch assigned tasks
  it("should fetch and display assigned tasks", async () => {
    renderDashboard();

    expect(API.get).toHaveBeenCalledWith("/tasks");

    expect(
      await screen.findAllByText("Complete React Project")
    ).toHaveLength(2);

    expect(
      screen.getAllByText("Complete Testing")
    ).toHaveLength(2);
  });

  // 3. Display task statistics
  it("should display task statistics", async () => {
    renderDashboard();

    await screen.findAllByText("Complete React Project");

    expect(screen.getByText("Total Tasks")).toBeInTheDocument();
    expect(screen.getByText("Completed",{selector:"p"})).toBeInTheDocument();

    expect(
      screen.getByText("Pending / In Progress")
    ).toBeInTheDocument();

    expect(screen.getByText("Overdue")).toBeInTheDocument();

    expect(screen.getByText("2")).toBeInTheDocument();
  });

  // 4. Display completed work
  it("should display completed tasks", async () => {
    renderDashboard();

    expect(
      await screen.findByText("Completed Work")
    ).toBeInTheDocument();

    expect(
      await screen.findAllByText("Complete Testing")
    ).toHaveLength(2);

    expect(
      screen.getByText("Completed successfully")
    ).toBeInTheDocument();
  });

  // 5. Update task status
  it("should update task status successfully", async () => {
    renderDashboard();

    await screen.findAllByText("Complete React Project");

    const statusDropdowns = screen.getAllByRole("combobox");

    fireEvent.change(statusDropdowns[0], {
      target: {
        value: "In Progress",
      },
    });

    await waitFor(() => {
      expect(API.put).toHaveBeenCalledWith(
        "/tasks/task1",
        {
          status: "In Progress",
        }
      );
    });

    await waitFor(() => {
      expect(statusDropdowns[0]).toHaveValue("In Progress");
    });
  });

  // 6. Refresh tasks
  it("should refresh assigned tasks when Refresh is clicked", async () => {
    renderDashboard();

    await screen.findAllByText("Complete React Project");

    expect(API.get).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", {
        name: /refresh/i,
      })
    );

    await waitFor(() => {
      expect(API.get).toHaveBeenCalledTimes(2);
    });
  });

  // 7. Display empty state
  it("should display an empty message when no tasks are assigned", async () => {
    API.get.mockResolvedValue({
      data: {
        tasks: [],
      },
    });

    renderDashboard();

    expect(
      await screen.findByText("No tasks assigned yet")
    ).toBeInTheDocument();

    expect(
      screen.getByText("No completed tasks yet.")
    ).toBeInTheDocument();

    expect(
      screen.getByText("No upcoming tasks.")
    ).toBeInTheDocument();
  });

  // 8. Logout
  it("should logout and navigate to login page", async () => {
    renderDashboard();

    await screen.findAllByText("Complete React Project");

    fireEvent.click(
      screen.getByRole("button", {
        name: /logout/i,
      })
    );

    await waitFor(() => {
      expect(API.post).toHaveBeenCalledWith("/auth/logout");
    });

    await waitFor(() => {
      expect(socket.removeAllListeners).toHaveBeenCalledWith(
        "newNotification"
      );

      expect(socket.disconnect).toHaveBeenCalled();

      expect(
        localStorage.getItem("pulseworks_user")
      ).toBeNull();

      expect(
        localStorage.getItem("pulseworks_token")
      ).toBeNull();

      expect(
        screen.getByText("Login Page")
      ).toBeInTheDocument();
    });
  });

  // 9. Redirect non-employees
  it("should redirect users who are not employees to login", async () => {
    localStorage.setItem(
      "pulseworks_user",
      JSON.stringify({
        _id: "admin1",
        name: "Test Admin",
        role: "admin",
      })
    );

    renderDashboard();

    expect(
      await screen.findByText("Login Page")
    ).toBeInTheDocument();

    expect(API.get).not.toHaveBeenCalled();
  });

  // 10. Handle task fetching errors
  it("should display an alert when task fetching fails", async () => {
    API.get.mockRejectedValue({
      response: {
        data: {
          message: "Unable to fetch tasks",
        },
      },
    });

    renderDashboard();

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith(
        "Unable to fetch tasks"
      );
    });
  });

  // 11. Navigate to projects
  it("should navigate to projects when My Projects is clicked", async () => {
    renderDashboard();

    await screen.findAllByText("Complete React Project");

    fireEvent.click(
      screen.getByRole("button", {
        name: /my projects/i,
      })
    );

    expect(
      screen.getByText("Projects Page")
    ).toBeInTheDocument();
  });
});