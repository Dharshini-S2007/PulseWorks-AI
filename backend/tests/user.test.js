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
const Activity = require("../models/Activity");

let mongoServer;
let admin;
let employee;
let adminCookie;
let employeeCookie;

const generateCookie = (userId) => {
  const token = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return `pulseworks_token=${token}`;
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri(), {
    runtimeAdapters: {
      os: os
    }
  });

  app.set("io", {
    to: () => ({
      emit: jest.fn()
    })
  });
});

beforeEach(async () => {
  await User.deleteMany({});
  await Activity.deleteMany({});

  const hashedPassword = await bcrypt.hash("Test@123", 10);

  admin = await User.create({
    name: "Test Admin",
    email: "admin@test.com",
    password: hashedPassword,
    role: "admin",
    designation: "Administrator",
    status: "Active"
  });

  employee = await User.create({
    name: "Test Employee",
    email: "employee@test.com",
    password: hashedPassword,
    role: "employee",
    designation: "Developer",
    status: "Active"
  });

  adminCookie = generateCookie(admin._id);
  employeeCookie = generateCookie(employee._id);
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("User Management API Tests", () => {

  // CREATE EMPLOYEE

  test("POST /api/users - Admin can create employee", async () => {
    const response = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        name: "New Employee",
        email: "newemployee@test.com",
        password: "Password@123",
        designation: "Tester"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.user.role).toBe("employee");
    expect(response.body.user.email).toBe("newemployee@test.com");
    expect(response.body.user.password).toBeUndefined();
  });

  test("POST /api/users - Reject employee creation by non-admin", async () => {
    const response = await request(app)
      .post("/api/users")
      .set("Cookie", employeeCookie)
      .send({
        name: "Another Employee",
        email: "another@test.com",
        password: "Password@123",
        designation: "Developer"
      });

    expect(response.statusCode).toBe(403);
  });

  test("POST /api/users - Reject missing required fields", async () => {
    const response = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        name: "New Employee",
        email: "newemployee@test.com"
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/users - Reject duplicate email", async () => {
    const response = await request(app)
      .post("/api/users")
      .set("Cookie", adminCookie)
      .send({
        name: "Duplicate Employee",
        email: "employee@test.com",
        password: "Password@123",
        designation: "Developer"
      });

    expect(response.statusCode).toBe(409);
  });


  // CREATE MANAGER

  test("POST /api/users/manager - Admin can create manager", async () => {
    const response = await request(app)
      .post("/api/users/manager")
      .set("Cookie", adminCookie)
      .send({
        name: "New Manager",
        email: "manager@test.com",
        password: "Password@123",
        designation: "Project Manager"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.user.role).toBe("manager");
  });


  // GET USERS

  test("GET /api/users/all - Admin can get all users", async () => {
    const response = await request(app)
      .get("/api/users/all")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.users.length).toBe(2);
    expect(response.body.totalUsers).toBe(2);
  });

  test("GET /api/users/all - Search users by name", async () => {
    const response = await request(app)
      .get("/api/users/all?search=Employee")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.users.length).toBe(1);
    expect(response.body.users[0].name).toBe("Test Employee");
  });

  test("GET /api/users/all - Filter users by role", async () => {
    const response = await request(app)
      .get("/api/users/all?role=employee")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.users.length).toBe(1);
    expect(response.body.users[0].role).toBe("employee");
  });

  test("GET /api/users/all - Reject invalid role filter", async () => {
    const response = await request(app)
      .get("/api/users/all?role=invalid")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });


  // GET EMPLOYEES

  test("GET /api/users - Admin can get employees", async () => {
    const response = await request(app)
      .get("/api/users")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBe(1);
  });

  test("GET /api/users - Employee cannot access employee list", async () => {
    const response = await request(app)
      .get("/api/users")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(403);
  });


  // UPDATE USER

  test("PUT /api/users/manage/:id - Admin can update user", async () => {
    const response = await request(app)
      .put(`/api/users/manage/${employee._id}`)
      .set("Cookie", adminCookie)
      .send({
        name: "Updated Employee",
        designation: "Senior Developer"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.user.name).toBe("Updated Employee");
  });

  test("PUT /api/users/manage/:id - Reject invalid role", async () => {
    const response = await request(app)
      .put(`/api/users/manage/${employee._id}`)
      .set("Cookie", adminCookie)
      .send({
        role: "superuser"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/users/manage/:id - Return 404 for unknown user", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .put(`/api/users/manage/${unknownId}`)
      .set("Cookie", adminCookie)
      .send({
        name: "Updated Name"
      });

    expect(response.statusCode).toBe(404);
  });


  // DELETE USER

  test("DELETE /api/users/manage/:id - Admin can delete unassigned user", async () => {
    const response = await request(app)
      .delete(`/api/users/manage/${employee._id}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    const deletedUser = await User.findById(employee._id);

    expect(deletedUser).toBeNull();
  });

  test("DELETE /api/users/manage/:id - Return 404 for unknown user", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .delete(`/api/users/manage/${unknownId}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(404);
  });

});