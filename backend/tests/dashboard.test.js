
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const jwt = require("jsonwebtoken");
const os = require("os");

process.env.JWT_SECRET = "pulseworks_test_secret";
process.env.GEMINI_API_KEY = "test_api_key";
process.env.NODE_ENV = "test";

jest.setTimeout(120000);

const app = require("../app");

const User = require("../models/User");
const Team = require("../models/Team");
const Project = require("../models/Project");
const Task = require("../models/Task");

let mongoServer;

let admin;
let manager;
let employee;
let employee2;

let adminCookie;
let managerCookie;
let employeeCookie;

const createCookie = (user) => {
  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return `pulseworks_token=${token}`;
};

const createProject = async (projectManager, name, status = "Active") => {
  return Project.create({
    name,
    description: `${name} description`,
    startDate: new Date("2026-01-01"),
    endDate: new Date("2027-12-31"),
    projectManager,
    teams: [],
    status,
    progress: 0
  });
};

const createTask = async ({
  title,
  assignedEmployee,
  createdBy,
  status = "Pending",
  dueDate = new Date("2027-12-31")
}) => {
  return Task.create({
    title,
    description: `${title} description`,
    assignedEmployee,
    createdBy,
    priority: "Medium",
    status,
    dueDate
  });
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri(), {
    runtimeAdapters: { os: os }
  });
});

beforeEach(async () => {
  await Task.deleteMany({});
  await Project.deleteMany({});
  await Team.deleteMany({});
  await User.deleteMany({});

  admin = await User.create({
    name: "Test Admin",
    email: "admin@test.com",
    password: "hashedpassword",
    role: "admin",
    status: "Active"
  });

  manager = await User.create({
    name: "Test Manager",
    email: "manager@test.com",
    password: "hashedpassword",
    role: "manager",
    status: "Active"
  });

  employee = await User.create({
    name: "Test Employee",
    email: "employee@test.com",
    password: "hashedpassword",
    role: "employee",
    status: "Active"
  });

  employee2 = await User.create({
    name: "Second Employee",
    email: "employee2@test.com",
    password: "hashedpassword",
    role: "employee",
    status: "Inactive"
  });

  adminCookie = createCookie(admin);
  managerCookie = createCookie(manager);
  employeeCookie = createCookie(employee);
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});


// ==========================================
// ADMIN DASHBOARD TESTS
// ==========================================

describe("GET /api/dashboard/stats - Admin", () => {

  test("should return admin dashboard statistics", async () => {
    const team = await Team.create({
      name: "Testing Team",
      teamLeader: manager._id,
      members: [manager._id, employee._id]
    });

    await createProject(manager._id, "Active Project", "Active");
    await createProject(manager._id, "Completed Project", "Completed");

    await createTask({
      title: "Pending Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Pending"
    });

    await createTask({
      title: "Progress Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "In Progress"
    });

    await createTask({
      title: "Review Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "In Review"
    });

    await createTask({
      title: "Completed Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Completed"
    });

    const response = await request(app)
      .get("/api/dashboard/stats")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.stats.role).toBe("admin");
    expect(response.body.stats.totalUsers).toBe(4);
    expect(response.body.stats.activeUsers).toBe(3);
    expect(response.body.stats.totalTeams).toBe(1);
    expect(response.body.stats.totalProjects).toBe(2);
    expect(response.body.stats.activeProjects).toBe(1);
    expect(response.body.stats.completedProjects).toBe(1);

    expect(response.body.stats.totalTasks).toBe(4);
    expect(response.body.stats.pendingTasks).toBe(1);
    expect(response.body.stats.inProgressTasks).toBe(1);
    expect(response.body.stats.inReviewTasks).toBe(1);
    expect(response.body.stats.completedTasks).toBe(1);
  });

  test("should count overdue tasks but exclude completed tasks", async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

    await createTask({
      title: "Overdue Pending",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Pending",
      dueDate: yesterday
    });

    await createTask({
      title: "Overdue Completed",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Completed",
      dueDate: yesterday
    });

    const response = await request(app)
      .get("/api/dashboard/stats")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.stats.overdueTasks).toBe(1);
  });

});


// ==========================================
// MANAGER DASHBOARD TESTS
// ==========================================

describe("GET /api/dashboard/stats - Manager", () => {

  test("should return manager-specific project and task statistics", async () => {
    await createProject(manager._id, "Manager Active Project", "Active");
    await createProject(manager._id, "Manager Completed Project", "Completed");

    await createProject(admin._id, "Admin Project", "Active");

    await createTask({
      title: "Manager Pending Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Pending"
    });

    await createTask({
      title: "Manager Progress Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "In Progress"
    });

    await createTask({
      title: "Admin Task",
      assignedEmployee: employee._id,
      createdBy: admin._id,
      status: "Pending"
    });

    const response = await request(app)
      .get("/api/dashboard/stats")
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.stats.role).toBe("manager");
    expect(response.body.stats.totalProjects).toBe(2);
    expect(response.body.stats.activeProjects).toBe(1);
    expect(response.body.stats.completedProjects).toBe(1);

    expect(response.body.stats.totalTasks).toBe(2);
    expect(response.body.stats.pendingTasks).toBe(1);
    expect(response.body.stats.inProgressTasks).toBe(1);
  });

  test("should count only the manager's overdue tasks", async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

    await createTask({
      title: "Manager Overdue Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Pending",
      dueDate: yesterday
    });

    await createTask({
      title: "Admin Overdue Task",
      assignedEmployee: employee._id,
      createdBy: admin._id,
      status: "Pending",
      dueDate: yesterday
    });

    const response = await request(app)
      .get("/api/dashboard/stats")
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.stats.overdueTasks).toBe(1);
  });

});


// ==========================================
// EMPLOYEE DASHBOARD TESTS
// ==========================================

describe("GET /api/dashboard/stats - Employee", () => {

  test("should return only the employee's assigned task statistics", async () => {
    await createTask({
      title: "Employee Pending Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Pending"
    });

    await createTask({
      title: "Employee Progress Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "In Progress"
    });

    await createTask({
      title: "Employee Review Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "In Review"
    });

    await createTask({
      title: "Employee Completed Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Completed"
    });

    await createTask({
      title: "Other Employee Task",
      assignedEmployee: employee2._id,
      createdBy: manager._id,
      status: "Pending"
    });

    const response = await request(app)
      .get("/api/dashboard/stats")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.stats.role).toBe("employee");
    expect(response.body.stats.totalTasks).toBe(4);
    expect(response.body.stats.pendingTasks).toBe(1);
    expect(response.body.stats.inProgressTasks).toBe(1);
    expect(response.body.stats.inReviewTasks).toBe(1);
    expect(response.body.stats.completedTasks).toBe(1);
  });

  test("should count employee overdue and upcoming tasks correctly", async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await createTask({
      title: "Overdue Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Pending",
      dueDate: yesterday
    });

    await createTask({
      title: "Upcoming Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Pending",
      dueDate: tomorrow
    });

    await createTask({
      title: "Completed Future Task",
      assignedEmployee: employee._id,
      createdBy: manager._id,
      status: "Completed",
      dueDate: tomorrow
    });

    const response = await request(app)
      .get("/api/dashboard/stats")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.stats.overdueTasks).toBe(1);
    expect(response.body.stats.upcomingTasks).toBe(1);
  });

});


// ==========================================
// AUTHENTICATION TESTS
// ==========================================

describe("GET /api/dashboard/stats - Authentication", () => {

  test("should reject unauthenticated users", async () => {
    const response = await request(app)
      .get("/api/dashboard/stats");

    expect(response.statusCode).toBe(401);
  });

  test("should reject an invalid authentication token", async () => {
    const response = await request(app)
      .get("/api/dashboard/stats")
      .set("Cookie", "pulseworks_token=invalid_token");

    expect(response.statusCode).toBe(401);
  });

});
