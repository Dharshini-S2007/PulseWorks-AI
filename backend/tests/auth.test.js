const os = require("os");
jest.setTimeout(120000);
const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { MongoMemoryServer } = require("mongodb-memory-server");

// Set test environment variables before importing the app
process.env.JWT_SECRET = "pulseworks_test_secret";
process.env.GEMINI_API_KEY = "test_api_key";
process.env.NODE_ENV = "test";

const app = require("../app");
const User = require("../models/User");

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri(), {
  runtimeAdapters: {
    os: os
  }
});
});

afterEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Authentication API Tests", () => {

  // Create a test user
  const createTestUser = async (status = "Active") => {
    const hashedPassword = await bcrypt.hash("Test@123", 10);

    return await User.create({
      name: "Test Admin",
      email: "admin@test.com",
      password: hashedPassword,
      role: "admin",
      designation: "Administrator",
      status
    });
  };

  test("POST /api/auth/login - Successful login", async () => {
    await createTestUser();

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "admin@test.com",
        password: "Test@123"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Login successful!");

    expect(response.headers["set-cookie"]).toBeDefined();
    expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
  });

  test("POST /api/auth/login - Incorrect password", async () => {
    await createTestUser();

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "admin@test.com",
        password: "WrongPassword"
      });

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("POST /api/auth/login - Unregistered email", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "unknown@test.com",
        password: "Test@123"
      });

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("POST /api/auth/login - Missing credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "",
        password: ""
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test("POST /api/auth/login - Inactive account", async () => {
    await createTestUser("Inactive");

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "admin@test.com",
        password: "Test@123"
      });

    expect(response.statusCode).toBe(403);
    expect(response.body.message).toBe("Your account is inactive.");
  });

  test("GET /api/auth/me - Reject unauthenticated user", async () => {
    const response = await request(app)
      .get("/api/auth/me");

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("GET /api/auth/me - Return authenticated user", async () => {
    await createTestUser();

    const agent = request.agent(app);

    await agent
      .post("/api/auth/login")
      .send({
        email: "admin@test.com",
        password: "Test@123"
      });

    const response = await agent.get("/api/auth/me");

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.user.email).toBe("admin@test.com");
    expect(response.body.user.password).toBeUndefined();
  });

  test("POST /api/auth/logout - Successful logout", async () => {
    const response = await request(app)
      .post("/api/auth/logout");

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Logout successful.");

    expect(response.headers["set-cookie"]).toBeDefined();
    expect(response.headers["set-cookie"][0]).toContain("pulseworks_token=");
  });

});