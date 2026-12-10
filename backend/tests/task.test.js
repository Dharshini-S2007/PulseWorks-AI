const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const os = require("os");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "pulseworks_test_secret";
process.env.GEMINI_API_KEY = "test_api_key";
process.env.NODE_ENV = "test";

jest.setTimeout(120000);

const app = require("../app");

const User = require("../models/User");
const Task = require("../models/Task");
const Team = require("../models/Team");
const Project = require("../models/Project");
const Activity = require("../models/Activity");

let mongoServer;

let admin;
let manager;
let manager2;
let employee;
let employee2;

let adminCookie;
let managerCookie;
let manager2Cookie;
let employeeCookie;
let employee2Cookie;

let team;
let project;
let task;

const generateCookie = (userId) => {
  const token = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return `pulseworks_token=${token}`;
};

const projectData = (managerId, teams = []) => ({
  name: "PulseWorks Project",
  description: "Project management application",
  startDate: "2026-01-01",
  endDate: "2027-12-31",
  projectManager: managerId.toString(),
  teams
});

const taskData = (employeeId, extra = {}) => ({
  title: "Build Dashboard",
  description: "Develop the dashboard module",
  assignedEmployee: employeeId.toString(),
  priority: "High",
  dueDate: "2027-12-31",
  ...extra
});

const createTaskInDatabase = async (overrides = {}) => {
  return Task.create({
    title: "Build Dashboard",
    description: "Develop the dashboard module",
    assignedEmployee: employee._id,
    priority: "Medium",
    status: "Pending",
    dueDate: "2027-12-31",
    createdBy: admin._id,
    ...overrides
  });
};


// DATABASE SETUP

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri(), {
    runtimeAdapters: {
      os: os
    }
  });
});

beforeEach(async () => {
  await Task.deleteMany({});
  await Activity.deleteMany({});
  await Project.deleteMany({});
  await Team.deleteMany({});
  await User.deleteMany({});

  const hashedPassword = await bcrypt.hash("Test@123", 10);

  admin = await User.create({
    name: "Test Admin",
    email: "admin@test.com",
    password: hashedPassword,
    role: "admin",
    designation: "Administrator",
    status: "Active"
  });

  manager = await User.create({
    name: "Manager One",
    email: "manager1@test.com",
    password: hashedPassword,
    role: "manager",
    designation: "Project Manager",
    status: "Active"
  });

  manager2 = await User.create({
    name: "Manager Two",
    email: "manager2@test.com",
    password: hashedPassword,
    role: "manager",
    designation: "Project Manager",
    status: "Active"
  });

  employee = await User.create({
    name: "Employee One",
    email: "employee1@test.com",
    password: hashedPassword,
    role: "employee",
    designation: "Developer",
    status: "Active"
  });

  employee2 = await User.create({
    name: "Employee Two",
    email: "employee2@test.com",
    password: hashedPassword,
    role: "employee",
    designation: "Tester",
    status: "Active"
  });

  adminCookie = generateCookie(admin._id);
  managerCookie = generateCookie(manager._id);
  manager2Cookie = generateCookie(manager2._id);
  employeeCookie = generateCookie(employee._id);
  employee2Cookie = generateCookie(employee2._id);

  team = await Team.create({
    name: "Development Team",
    description: "Development team",
    members: [employee._id, employee2._id],
    status: "Active"
  });

  project = await Project.create(
    projectData(manager._id, [team._id])
  );
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});


// TASK MANAGEMENT TESTS

describe("Task Management API Tests", () => {

  // =====================================
  // CREATE TASK
  // =====================================

  test("POST /api/tasks - Admin can create task", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id));

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.task.title).toBe("Build Dashboard");
  });

  test("POST /api/tasks - Manager can create task", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", managerCookie)
      .send(taskData(employee._id, {
        project: project._id.toString(),
        team: team._id.toString()
      }));

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
  });

  test("POST /api/tasks - Reject employee access", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", employeeCookie)
      .send(taskData(employee._id));

    expect(response.statusCode).toBe(403);
  });

  test("POST /api/tasks - Reject missing required fields", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send({
        title: "Incomplete Task"
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Reject invalid priority", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id, {
        priority: "Urgent"
      }));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Reject invalid due date", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id, {
        dueDate: "invalid-date"
      }));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Reject invalid employee ID", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData("invalid-id"));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Reject inactive employee", async () => {
    await User.findByIdAndUpdate(employee._id, {
      status: "Inactive"
    });

    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Reject employee outside selected team", async () => {
    const anotherTeam = await Team.create({
      name: "Another Team",
      description: "Another team",
      members: [employee2._id],
      status: "Active"
    });

    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id, {
        team: anotherTeam._id.toString()
      }));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Reject invalid team ID", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id, {
        team: "invalid-id"
      }));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Reject invalid project ID", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id, {
        project: "invalid-id"
      }));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/tasks - Manager cannot assign task to another manager's project", async () => {
    const anotherProject = await Project.create(
      projectData(manager2._id, [team._id])
    );

    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", managerCookie)
      .send(taskData(employee._id, {
        project: anotherProject._id.toString(),
        team: team._id.toString()
      }));

    expect(response.statusCode).toBe(400);
  });


  // =====================================
  // GET TASKS
  // =====================================

  test("GET /api/tasks - Admin can view all tasks", async () => {
    await createTaskInDatabase();
    await createTaskInDatabase({
      title: "Test Application",
      assignedEmployee: employee2._id
    });

    const response = await request(app)
      .get("/api/tasks")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalTasks).toBe(2);
  });

  test("GET /api/tasks - Employee can view only assigned tasks", async () => {
    await createTaskInDatabase();

    await createTaskInDatabase({
      title: "Other Employee Task",
      assignedEmployee: employee2._id
    });

    const response = await request(app)
      .get("/api/tasks")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalTasks).toBe(1);
    expect(response.body.tasks[0].title).toBe("Build Dashboard");
  });

  test("GET /api/tasks - Manager can view only tasks created by them", async () => {
    await createTaskInDatabase({
      createdBy: manager._id
    });

    await createTaskInDatabase({
      title: "Other Manager Task",
      createdBy: manager2._id
    });

    const response = await request(app)
      .get("/api/tasks")
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalTasks).toBe(1);
  });

  test("GET /api/tasks - Search tasks by title", async () => {
    await createTaskInDatabase();

    const response = await request(app)
      .get("/api/tasks?search=Dashboard")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalTasks).toBe(1);
  });

  test("GET /api/tasks - Filter tasks by status", async () => {
    await createTaskInDatabase({
      status: "Completed"
    });

    await createTaskInDatabase({
      title: "Pending Task"
    });

    const response = await request(app)
      .get("/api/tasks?status=Completed")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalTasks).toBe(1);
  });

  test("GET /api/tasks - Filter tasks by priority", async () => {
    await createTaskInDatabase({
      priority: "High"
    });

    const response = await request(app)
      .get("/api/tasks?priority=High")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalTasks).toBe(1);
  });

  test("GET /api/tasks - Reject invalid status filter", async () => {
    const response = await request(app)
      .get("/api/tasks?status=Unknown")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("GET /api/tasks - Reject invalid priority filter", async () => {
    const response = await request(app)
      .get("/api/tasks?priority=Urgent")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("GET /api/tasks - Reject invalid project filter", async () => {
    const response = await request(app)
      .get("/api/tasks?project=invalid-id")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("GET /api/tasks - Pagination works", async () => {
    await createTaskInDatabase({ title: "Task One" });
    await createTaskInDatabase({ title: "Task Two" });
    await createTaskInDatabase({ title: "Task Three" });

    const response = await request(app)
      .get("/api/tasks?page=1&limit=2")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.tasks.length).toBe(2);
    expect(response.body.totalTasks).toBe(3);
    expect(response.body.totalPages).toBe(2);
  });


  // =====================================
  // GET SINGLE TASK
  // =====================================

  test("GET /api/tasks/:id - Admin can view task", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.task.title).toBe("Build Dashboard");
  });

  test("GET /api/tasks/:id - Employee can view own task", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
  });

  test("GET /api/tasks/:id - Employee cannot view another employee's task", async () => {
    task = await createTaskInDatabase({
      assignedEmployee: employee2._id
    });

    const response = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(403);
  });

  test("GET /api/tasks/:id - Manager cannot view another manager's task", async () => {
    task = await createTaskInDatabase({
      createdBy: manager2._id
    });

    const response = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(403);
  });

  test("GET /api/tasks/:id - Reject invalid task ID", async () => {
    const response = await request(app)
      .get("/api/tasks/invalid-id")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("GET /api/tasks/:id - Return 404 for unknown task", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .get(`/api/tasks/${unknownId}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(404);
  });


  // =====================================
  // UPDATE TASK
  // =====================================

  test("PUT /api/tasks/:id - Admin can update task", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", adminCookie)
      .send({
        title: "Updated Dashboard",
        priority: "High"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.task.title).toBe("Updated Dashboard");
    expect(response.body.task.priority).toBe("High");
  });

  test("PUT /api/tasks/:id - Manager can update own task", async () => {
    task = await createTaskInDatabase({
      createdBy: manager._id
    });

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", managerCookie)
      .send({
        title: "Manager Updated Task"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.task.title).toBe("Manager Updated Task");
  });

  test("PUT /api/tasks/:id - Manager cannot update another manager's task", async () => {
    task = await createTaskInDatabase({
      createdBy: manager2._id
    });

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", managerCookie)
      .send({
        title: "Unauthorized Update"
      });

    expect(response.statusCode).toBe(403);
  });

  test("PUT /api/tasks/:id - Employee can update own task status", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", employeeCookie)
      .send({
        status: "In Progress"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.task.status).toBe("In Progress");
  });

  test("PUT /api/tasks/:id - Employee cannot update task title", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", employeeCookie)
      .send({
        title: "Unauthorized Title"
      });

    expect(response.statusCode).toBe(403);
  });

  test("PUT /api/tasks/:id - Employee cannot update another employee's task", async () => {
    task = await createTaskInDatabase({
      assignedEmployee: employee2._id
    });

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", employeeCookie)
      .send({
        status: "Completed"
      });

    expect(response.statusCode).toBe(403);
  });

  test("PUT /api/tasks/:id - Reject invalid task status", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", adminCookie)
      .send({
        status: "Unknown"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/tasks/:id - Reject invalid task priority", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", adminCookie)
      .send({
        priority: "Urgent"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/tasks/:id - Reject invalid due date", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", adminCookie)
      .send({
        dueDate: "invalid-date"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/tasks/:id - Reject invalid task ID", async () => {
    const response = await request(app)
      .put("/api/tasks/invalid-id")
      .set("Cookie", adminCookie)
      .send({
        title: "Updated"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/tasks/:id - Return 404 for unknown task", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .put(`/api/tasks/${unknownId}`)
      .set("Cookie", adminCookie)
      .send({
        title: "Updated"
      });

    expect(response.statusCode).toBe(404);
  });


  // =====================================
  // PROJECT PROGRESS
  // =====================================

  test("POST /api/tasks - Creating task updates project progress", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", adminCookie)
      .send(taskData(employee._id, {
        project: project._id.toString(),
        team: team._id.toString()
      }));

    expect(response.statusCode).toBe(201);

    const updatedProject = await Project.findById(project._id);

    expect(updatedProject.progress).toBe(0);
  });

  test("PUT /api/tasks/:id - Completing task updates project progress", async () => {
    task = await createTaskInDatabase({
      project: project._id,
      team: team._id
    });

    const response = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set("Cookie", adminCookie)
      .send({
        status: "Completed"
      });

    expect(response.statusCode).toBe(200);

    const updatedProject = await Project.findById(project._id);

    expect(updatedProject.progress).toBe(100);
  });


  // =====================================
  // DELETE TASK
  // =====================================

  test("DELETE /api/tasks/:id - Admin can delete task", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .delete(`/api/tasks/${task._id}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    const deletedTask = await Task.findById(task._id);

    expect(deletedTask).toBeNull();
  });

  test("DELETE /api/tasks/:id - Reject manager access", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .delete(`/api/tasks/${task._id}`)
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(403);
  });

  test("DELETE /api/tasks/:id - Reject employee access", async () => {
    task = await createTaskInDatabase();

    const response = await request(app)
      .delete(`/api/tasks/${task._id}`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(403);
  });

  test("DELETE /api/tasks/:id - Reject invalid task ID", async () => {
    const response = await request(app)
      .delete("/api/tasks/invalid-id")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("DELETE /api/tasks/:id - Return 404 for unknown task", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .delete(`/api/tasks/${unknownId}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(404);
  });

});