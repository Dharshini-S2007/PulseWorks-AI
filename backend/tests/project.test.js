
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
const Team = require("../models/Team");
const Project = require("../models/Project");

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

let team;
let project;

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
  endDate: "2026-12-31",
  projectManager: managerId.toString(),
  teams
});

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri(), {
    runtimeAdapters: {
      os: os
    }
  });
});

beforeEach(async () => {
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

  team = await Team.create({
    name: "Development Team",
    description: "Development team",
    members: [employee._id],
    status: "Active"
  });
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Project Management API Tests", () => {

  // CREATE PROJECT

  test("POST /api/projects - Admin can create project", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send(projectData(manager._id, [team._id.toString()]));

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.project.name).toBe("PulseWorks Project");
  });

  test("POST /api/projects - Manager can create own project", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", managerCookie)
      .send({
        name: "Manager Project",
        description: "Created by manager",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        teams: []
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.project.projectManager._id)
      .toBe(manager._id.toString());
  });

  test("POST /api/projects - Reject employee access", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", employeeCookie)
      .send(projectData(manager._id));

    expect(response.statusCode).toBe(403);
  });

  test("POST /api/projects - Reject missing required fields", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send({
        description: "Missing project details"
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/projects - Reject invalid project dates", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send({
        ...projectData(manager._id),
        startDate: "2026-12-31",
        endDate: "2026-01-01"
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/projects - Reject invalid project status", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send({
        ...projectData(manager._id),
        status: "Unknown"
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/projects - Reject invalid manager ID", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send({
        ...projectData(manager._id),
        projectManager: "invalid-id"
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/projects - Reject inactive or unavailable manager", async () => {
    await User.findByIdAndUpdate(manager._id, {
      status: "Inactive"
    });

    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send(projectData(manager._id));

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/projects - Reject invalid team ID", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send({
        ...projectData(manager._id),
        teams: ["invalid-id"]
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/projects - Reject duplicate teams", async () => {
    const response = await request(app)
      .post("/api/projects")
      .set("Cookie", adminCookie)
      .send({
        ...projectData(manager._id),
        teams: [
          team._id.toString(),
          team._id.toString()
        ]
      });

    expect(response.statusCode).toBe(400);
  });


  // GET PROJECTS

  test("GET /api/projects - Admin can view all projects", async () => {
    await Project.create(projectData(manager._id));

    const response = await request(app)
      .get("/api/projects")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.totalProjects).toBe(1);
  });

  test("GET /api/projects - Manager can view own projects only", async () => {
    await Project.create(projectData(manager._id));
    await Project.create({
      ...projectData(manager2._id),
      name: "Other Manager Project"
    });

    const response = await request(app)
      .get("/api/projects")
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalProjects).toBe(1);
    expect(response.body.projects[0].name).toBe("PulseWorks Project");
  });

  test("GET /api/projects - Employee can view projects assigned to their teams", async () => {
    await Project.create(
      projectData(manager._id, [team._id])
    );

    await Project.create({
      ...projectData(manager._id),
      name: "Unassigned Project"
    });

    const response = await request(app)
      .get("/api/projects")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalProjects).toBe(1);
    expect(response.body.projects[0].name).toBe("PulseWorks Project");
  });

  test("GET /api/projects - Search projects by name", async () => {
    await Project.create(projectData(manager._id));

    const response = await request(app)
      .get("/api/projects?search=PulseWorks")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.projects.length).toBe(1);
  });

  test("GET /api/projects - Filter projects by status", async () => {
    await Project.create({
      ...projectData(manager._id),
      status: "Active"
    });

    const response = await request(app)
      .get("/api/projects?status=Active")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.totalProjects).toBe(1);
  });

  test("GET /api/projects - Reject invalid status filter", async () => {
    const response = await request(app)
      .get("/api/projects?status=Unknown")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });


  // GET SINGLE PROJECT

  test("GET /api/projects/:id - Get project by ID", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .get(`/api/projects/${project._id}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.project.name).toBe("PulseWorks Project");
  });

  test("GET /api/projects/:id - Reject invalid project ID", async () => {
    const response = await request(app)
      .get("/api/projects/invalid-id")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("GET /api/projects/:id - Return 404 for unknown project", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .get(`/api/projects/${unknownId}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(404);
  });

  test("GET /api/projects/:id - Manager cannot access another manager's project", async () => {
    project = await Project.create(projectData(manager2._id));

    const response = await request(app)
      .get(`/api/projects/${project._id}`)
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(403);
  });

  test("GET /api/projects/:id - Employee cannot access unassigned project", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .get(`/api/projects/${project._id}`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(403);
  });


  // UPDATE PROJECT

  test("PUT /api/projects/:id - Admin can update project", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .put(`/api/projects/${project._id}`)
      .set("Cookie", adminCookie)
      .send({
        name: "Updated Project",
        status: "Active"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.project.name).toBe("Updated Project");
    expect(response.body.project.status).toBe("Active");
  });

  test("PUT /api/projects/:id - Manager can update own project", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .put(`/api/projects/${project._id}`)
      .set("Cookie", managerCookie)
      .send({
        name: "Manager Updated Project"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.project.name).toBe("Manager Updated Project");
  });

  test("PUT /api/projects/:id - Manager cannot update another manager's project", async () => {
    project = await Project.create(projectData(manager2._id));

    const response = await request(app)
      .put(`/api/projects/${project._id}`)
      .set("Cookie", managerCookie)
      .send({
        name: "Unauthorized Update"
      });

    expect(response.statusCode).toBe(403);
  });

  test("PUT /api/projects/:id - Reject employee access", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .put(`/api/projects/${project._id}`)
      .set("Cookie", employeeCookie)
      .send({
        name: "Employee Update"
      });

    expect(response.statusCode).toBe(403);
  });

  test("PUT /api/projects/:id - Reject invalid project dates", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .put(`/api/projects/${project._id}`)
      .set("Cookie", adminCookie)
      .send({
        startDate: "2026-12-31",
        endDate: "2026-01-01"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/projects/:id - Reject invalid status", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .put(`/api/projects/${project._id}`)
      .set("Cookie", adminCookie)
      .send({
        status: "Unknown"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/projects/:id - Reject invalid team ID", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .put(`/api/projects/${project._id}`)
      .set("Cookie", adminCookie)
      .send({
        teams: ["invalid-id"]
      });

    expect(response.statusCode).toBe(400);
  });


  // DELETE PROJECT

  test("DELETE /api/projects/:id - Admin can delete project", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .delete(`/api/projects/${project._id}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    const deletedProject = await Project.findById(project._id);
    expect(deletedProject).toBeNull();
  });

  test("DELETE /api/projects/:id - Reject manager access", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .delete(`/api/projects/${project._id}`)
      .set("Cookie", managerCookie);

    expect(response.statusCode).toBe(403);
  });

  test("DELETE /api/projects/:id - Reject employee access", async () => {
    project = await Project.create(projectData(manager._id));

    const response = await request(app)
      .delete(`/api/projects/${project._id}`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(403);
  });

  test("DELETE /api/projects/:id - Return 404 for unknown project", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .delete(`/api/projects/${unknownId}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(404);
  });

});
