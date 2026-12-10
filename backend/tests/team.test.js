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

let mongoServer;
let admin;
let employee;
let employee2;
let adminCookie;
let employeeCookie;
let team;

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
});

beforeEach(async () => {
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
  employeeCookie = generateCookie(employee._id);
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Team Management API Tests", () => {

  // CREATE TEAM

  test("POST /api/teams - Admin can create team", async () => {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", adminCookie)
      .send({
        name: "Development Team",
        description: "Software development team",
        teamLeader: employee._id.toString(),
        members: [employee._id.toString(), employee2._id.toString()]
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.team.name).toBe("Development Team");
    expect(response.body.team.members.length).toBe(2);
  });

  test("POST /api/teams - Reject non-admin access", async () => {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", employeeCookie)
      .send({
        name: "Unauthorized Team",
        members: []
      });

    expect(response.statusCode).toBe(403);
  });

  test("POST /api/teams - Reject missing team name", async () => {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", adminCookie)
      .send({
        description: "Team without a name",
        members: []
      });

    expect(response.statusCode).toBe(400);
  });

  test("POST /api/teams - Reject duplicate team members", async () => {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", adminCookie)
      .send({
        name: "Duplicate Members Team",
        members: [
          employee._id.toString(),
          employee._id.toString()
        ]
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
      "Duplicate team members are not allowed."
    );
  });

  test("POST /api/teams - Automatically include team leader as member", async () => {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", adminCookie)
      .send({
        name: "Leader Team",
        teamLeader: employee._id.toString(),
        members: []
      });

    expect(response.statusCode).toBe(201);

    const memberIds = response.body.team.members.map(
      member => member._id
    );

    expect(memberIds).toContain(employee._id.toString());
  });


  // GET TEAMS

  test("GET /api/teams - Admin can get all teams", async () => {
    await Team.create({
      name: "Testing Team",
      members: [employee._id]
    });

    const response = await request(app)
      .get("/api/teams")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.totalTeams).toBe(1);
  });

  test("GET /api/teams - Search teams by name", async () => {
    await Team.create({
      name: "Cybersecurity Team",
      description: "Security testing",
      members: []
    });

    const response = await request(app)
      .get("/api/teams?search=Cybersecurity")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.teams.length).toBe(1);
    expect(response.body.teams[0].name).toBe("Cybersecurity Team");
  });

  test("GET /api/teams - Reject invalid status filter", async () => {
    const response = await request(app)
      .get("/api/teams?status=Unknown")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("GET /api/teams - Reject employee access", async () => {
    const response = await request(app)
      .get("/api/teams")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(403);
  });


  // GET SINGLE TEAM

  test("GET /api/teams/:id - Get team by ID", async () => {
    team = await Team.create({
      name: "Support Team",
      members: [employee._id]
    });

    const response = await request(app)
      .get(`/api/teams/${team._id}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.team.name).toBe("Support Team");
  });

  test("GET /api/teams/:id - Reject invalid ID", async () => {
    const response = await request(app)
      .get("/api/teams/invalid-id")
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(400);
  });

  test("GET /api/teams/:id - Return 404 for unknown team", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .get(`/api/teams/${unknownId}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(404);
  });


  // UPDATE TEAM

  test("PUT /api/teams/:id - Admin can update team", async () => {
    team = await Team.create({
      name: "Old Team",
      members: [employee._id]
    });

    const response = await request(app)
      .put(`/api/teams/${team._id}`)
      .set("Cookie", adminCookie)
      .send({
        name: "Updated Team",
        description: "Updated description"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.team.name).toBe("Updated Team");
  });

  test("PUT /api/teams/:id - Reject empty team name", async () => {
    team = await Team.create({
      name: "Existing Team",
      members: []
    });

    const response = await request(app)
      .put(`/api/teams/${team._id}`)
      .set("Cookie", adminCookie)
      .send({
        name: "   "
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/teams/:id - Reject invalid status", async () => {
    team = await Team.create({
      name: "Status Team",
      members: []
    });

    const response = await request(app)
      .put(`/api/teams/${team._id}`)
      .set("Cookie", adminCookie)
      .send({
        status: "Unknown"
      });

    expect(response.statusCode).toBe(400);
  });

  test("PUT /api/teams/:id - Reject invalid member ID", async () => {
    team = await Team.create({
      name: "Member Team",
      members: []
    });

    const response = await request(app)
      .put(`/api/teams/${team._id}`)
      .set("Cookie", adminCookie)
      .send({
        members: ["invalid-id"]
      });

    expect(response.statusCode).toBe(400);
  });


  // DELETE TEAM

  test("DELETE /api/teams/:id - Admin can delete unused team", async () => {
    team = await Team.create({
      name: "Unused Team",
      members: []
    });

    const response = await request(app)
      .delete(`/api/teams/${team._id}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    const deletedTeam = await Team.findById(team._id);
    expect(deletedTeam).toBeNull();
  });

  test("DELETE /api/teams/:id - Return 404 for unknown team", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .delete(`/api/teams/${unknownId}`)
      .set("Cookie", adminCookie);

    expect(response.statusCode).toBe(404);
  });

  test("DELETE /api/teams/:id - Reject employee access", async () => {
    team = await Team.create({
      name: "Protected Team",
      members: []
    });

    const response = await request(app)
      .delete(`/api/teams/${team._id}`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(403);
  });

});