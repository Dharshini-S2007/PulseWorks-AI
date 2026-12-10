import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";

import Login from "./Login";
import API from "../api/axios";

vi.mock("../api/axios", () => ({
  default: {
    post: vi.fn(),
  },
}));

// Helper to check which page the user is redirected to
function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

// Render Login inside a router
function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<h1>Admin Dashboard</h1>} />
        <Route
          path="/employee-dashboard"
          element={<h1>Employee Dashboard</h1>}
        />
      </Routes>
      <LocationDisplay />
    </MemoryRouter>
  );
}

describe("Login Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  test("should render the login page", () => {
    renderLogin();

    expect(
      screen.getByRole("heading", { name: /welcome back/i })
    ).toBeInTheDocument();

    expect(screen.getAllByText("PulseWorks")).toHaveLength(2);
  });

  test("should display email and password fields", () => {
    renderLogin();

    expect(
      screen.getByPlaceholderText("Enter your email")
    ).toBeInTheDocument();

    expect(
      screen.getByPlaceholderText("Enter your password")
    ).toBeInTheDocument();
  });

  test("should display the Sign In button", () => {
    renderLogin();

    expect(
      screen.getByRole("button", { name: /sign in/i })
    ).toBeInTheDocument();
  });

  test("should show password when the eye button is clicked", () => {
    renderLogin();

    const passwordInput = screen.getByPlaceholderText(
      "Enter your password"
    );

    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(
      screen.getByRole("button", { name: "" })
    );

    expect(passwordInput).toHaveAttribute("type", "text");
  });

  test("should show validation error when fields are empty", async () => {
    renderLogin();

    const form = screen.getByRole("button", {
      name: /sign in/i,
    }).closest("form");

    fireEvent.submit(form);

    expect(
      await screen.findByText("Please enter your email and password.")
    ).toBeInTheDocument();

    expect(API.post).not.toHaveBeenCalled();
  });

  test("should login successfully as admin", async () => {
    const user = {
      _id: "admin123",
      name: "Test Admin",
      email: "admin@test.com",
      role: "admin",
    };

    API.post.mockResolvedValue({
      data: { user },
    });

    renderLogin();

    fireEvent.change(
      screen.getByPlaceholderText("Enter your email"),
      { target: { value: "ADMIN@TEST.COM" } }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Enter your password"),
      { target: { value: "password123" } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: /sign in/i })
    );

    await waitFor(() => {
      expect(API.post).toHaveBeenCalledWith("/auth/login", {
        email: "admin@test.com",
        password: "password123",
      });
    });

    await waitFor(() => {
      expect(screen.getByText("Admin Dashboard")).toBeInTheDocument();
    });

    expect(localStorage.getItem("pulseworks_user")).toBe(
      JSON.stringify(user)
    );
  });

  test("should redirect employee to employee dashboard", async () => {
    const user = {
      _id: "employee123",
      name: "Test Employee",
      email: "employee@test.com",
      role: "employee",
    };

    API.post.mockResolvedValue({
      data: { user },
    });

    renderLogin();

    fireEvent.change(
      screen.getByPlaceholderText("Enter your email"),
      { target: { value: "employee@test.com" } }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Enter your password"),
      { target: { value: "password123" } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: /sign in/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText("Employee Dashboard")
      ).toBeInTheDocument();
    });
  });

  test("should display server error for failed login", async () => {
    API.post.mockRejectedValue({
      response: {
        data: {
          message: "Invalid email or password.",
        },
      },
    });

    renderLogin();

    fireEvent.change(
      screen.getByPlaceholderText("Enter your email"),
      { target: { value: "wrong@test.com" } }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Enter your password"),
      { target: { value: "wrongpassword" } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: /sign in/i })
    );

    expect(
      await screen.findByText("Invalid email or password.")
    ).toBeInTheDocument();
  });

  test("should reject an invalid user role", async () => {
    API.post.mockResolvedValue({
      data: {
        user: {
          _id: "invalid123",
          role: "unknown",
        },
      },
    });

    renderLogin();

    fireEvent.change(
      screen.getByPlaceholderText("Enter your email"),
      { target: { value: "test@test.com" } }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Enter your password"),
      { target: { value: "password123" } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: /sign in/i })
    );

    expect(
      await screen.findByText("Invalid user role.")
    ).toBeInTheDocument();

    expect(localStorage.getItem("pulseworks_user")).toBeNull();
  });
});