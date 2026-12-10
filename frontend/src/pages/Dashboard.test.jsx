import {
  describe,
  test,
  expect,
  vi,
  beforeEach,
} from "vitest";

import {
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";

import {
  MemoryRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";

import Dashboard from "./Dashboard";
import API from "../api/axios";
import socket from "../socket";

vi.mock("../api/axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../socket", () => ({
  default: {
    removeAllListeners: vi.fn(),
    disconnect: vi.fn(),
  },
}));

vi.mock("../components/Notifications", () => ({
  default: () => <div>Notifications</div>,
}));

function LocationDisplay() {
  const location = useLocation();

  return (
    <div data-testid="current-path">
      {location.pathname}
    </div>
  );
}

const sampleTasks = [
  {
    _id: "task123",
    title: "Build Login Page",
    description: "Create the login interface",
    assignedEmployee: {
      name: "Test Employee",
    },
    priority: "High",
    dueDate: "2026-12-20",
    status: "In Progress",
  },
  {
    _id: "task456",
    title: "Test Dashboard",
    description: "Test dashboard functionality",
    assignedEmployee: {
      name: "Another Employee",
    },
    priority: "Medium",
    dueDate: "2026-12-25",
    status: "Completed",
  },
];

function renderDashboard(role = "admin") {
  const user = {
    _id: "user123",
    name: "Test User",
    email: "test@test.com",
    role,
  };

  localStorage.setItem(
    "pulseworks_user",
    JSON.stringify(user)
  );

  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route
          path="/dashboard"
          element={<Dashboard />}
        />

        <Route
          path="/login"
          element={<h1>Login Page</h1>}
        />

        <Route
          path="/edit-task/:id"
          element={<h1>Edit Task Page</h1>}
        />

        <Route
          path="/tasks"
          element={<h1>Tasks Page</h1>}
        />
      </Routes>

      <LocationDisplay />
    </MemoryRouter>
  );
}

describe("Dashboard Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    window.confirm = vi.fn(() => true);
    window.alert = vi.fn();

    API.get.mockImplementation((url) => {
      if (url === "/tasks") {
        return Promise.resolve({
          data: {
            tasks: sampleTasks,
          },
        });
      }

      if (url === "/dashboard/stats") {
        return Promise.resolve({
          data: {
            stats: {
              totalTasks: 2,
              pendingTasks: 0,
              inProgressTasks: 1,
              completedTasks: 1,
            },
          },
        });
      }

      return Promise.resolve({
        data: {},
      });
    });
  });

  test("should render the dashboard page", async () => {
    renderDashboard();

    expect(
      screen.getByRole("heading", {
        name: "Dashboard",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText("PulseWorks")
    ).toBeInTheDocument();

    expect(
      await screen.findByText("Build Login Page")
    ).toBeInTheDocument();
  });

  test("should fetch tasks and dashboard statistics", async () => {
    renderDashboard();

    await waitFor(() => {
      expect(API.get).toHaveBeenCalledWith("/tasks");

      expect(API.get).toHaveBeenCalledWith(
        "/dashboard/stats"
      );
    });
  });

  test("should display task statistics", async () => {
    renderDashboard();

    await screen.findByText("Build Login Page");

    expect(screen.getByText("2")).toBeInTheDocument();

    expect(
      screen.getByText("Total assigned tasks")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Tasks waiting to start")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Currently in progress")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Successfully completed")
    ).toBeInTheDocument();

    expect(
      screen.getByText("50")
    ).toBeInTheDocument();
  });

  test("admin should see admin navigation and task creation options", async () => {
    renderDashboard("admin");

    await screen.findByText("Build Login Page");

    expect(
      screen.getByText("Employees")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Teams")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Projects")
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: /create new task/i,
      })
    ).toBeInTheDocument();

    // Admin sees one Delete button for each task.
    expect(
      screen.getAllByTitle("Delete Task")
    ).toHaveLength(2);
  });

  test("manager should see projects but not admin-only options", async () => {
    renderDashboard("manager");

    await screen.findByText("Build Login Page");

    expect(
      screen.getByText("Projects")
    ).toBeInTheDocument();

    expect(
      screen.queryByText("Employees")
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText("Teams")
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: /create new task/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByTitle("Delete Task")
    ).not.toBeInTheDocument();
  });

  test("employee should not see task creation or admin options", async () => {
    renderDashboard("employee");

    await screen.findByText("Build Login Page");

    expect(
      screen.queryByText("Employees")
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText("Teams")
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText("Projects")
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", {
        name: /create new task/i,
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByTitle("Delete Task")
    ).not.toBeInTheDocument();
  });

  test("should filter tasks using the search field", async () => {
    renderDashboard();

    await screen.findByText("Build Login Page");

    const searchInput = screen.getByPlaceholderText(
      "Search tasks..."
    );

    fireEvent.change(searchInput, {
      target: {
        value: "Dashboard",
      },
    });

    expect(
      screen.getByText("Test Dashboard")
    ).toBeInTheDocument();

    expect(
      screen.queryByText("Build Login Page")
    ).not.toBeInTheDocument();
  });

  test("should navigate to the edit task page", async () => {
    renderDashboard();

    await screen.findByText("Build Login Page");

    const editButtons = screen.getAllByTitle(
      "Edit / View Task"
    );

    fireEvent.click(editButtons[0]);

    expect(
      screen.getByRole("heading", {
        name: "Edit Task Page",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByTestId("current-path")
    ).toHaveTextContent("/edit-task/task123");
  });

  test("admin should delete a task successfully", async () => {
    API.delete.mockResolvedValue({
      data: {
        message: "Task deleted successfully",
      },
    });

    renderDashboard("admin");

    await screen.findByText("Build Login Page");

    fireEvent.click(
      screen.getAllByTitle("Delete Task")[0]
    );

    await waitFor(() => {
      expect(API.delete).toHaveBeenCalledWith(
        "/tasks/task123"
      );
    });

    await waitFor(() => {
      expect(
        screen.queryByText("Build Login Page")
      ).not.toBeInTheDocument();
    });

    expect(window.alert).toHaveBeenCalledWith(
      "Task deleted successfully!"
    );
  });

  test("should logout and redirect to login page", async () => {
    API.post.mockResolvedValue({
      data: {
        message: "Logged out successfully",
      },
    });

    localStorage.setItem(
      "pulseworks_token",
      "test-token"
    );

    renderDashboard("admin");

    await screen.findByText("Build Login Page");

    fireEvent.click(
      screen.getByRole("button", {
        name: /logout/i,
      })
    );

    await waitFor(() => {
      expect(API.post).toHaveBeenCalledWith(
        "/auth/logout"
      );
    });

    expect(
      await screen.findByRole("heading", {
        name: "Login Page",
      })
    ).toBeInTheDocument();

    expect(
      localStorage.getItem("pulseworks_user")
    ).toBeNull();

    expect(
      localStorage.getItem("pulseworks_token")
    ).toBeNull();

    expect(
      socket.removeAllListeners
    ).toHaveBeenCalledWith("newNotification");

    expect(
      socket.disconnect
    ).toHaveBeenCalled();
  });
});