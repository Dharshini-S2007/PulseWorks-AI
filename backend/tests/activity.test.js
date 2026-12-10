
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
const Activity = require("../models/Activity");

let mongoServer;

let admin;
let employee;
let employee2;

let adminCookie;
let employeeCookie;
let employee2Cookie;

const createCookie = (user) => {
  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return `pulseworks_token=${token}`;
};

const createActivity = async (performedBy, recipients, message = "Test activity") => {
  return Activity.create({
    activityType: "TASK_CREATED",
    message,
    performedBy,
    recipients
  });
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri(), {
    runtimeAdapters: { os: os }
  });
});

beforeEach(async () => {
  await Activity.deleteMany({});
  await User.deleteMany({});

  admin = await User.create({
    name: "Test Admin",
    email: "admin@test.com",
    password: "hashedpassword",
    role: "admin",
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
    status: "Active"
  });

  adminCookie = createCookie(admin);
  employeeCookie = createCookie(employee);
  employee2Cookie = createCookie(employee2);
});

afterAll(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});


// ==========================================
// GET ACTIVITY FEED TESTS
// ==========================================

describe("GET /api/activities", () => {

  test("should return activities for the logged-in user", async () => {
    await createActivity(admin._id, [employee._id], "Employee activity");

    const response = await request(app)
      .get("/api/activities")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBe(1);
    expect(response.body.activities).toHaveLength(1);
    expect(response.body.activities[0].message).toBe("Employee activity");
  });

  test("should not return activities belonging to another user", async () => {
    await createActivity(admin._id, [employee2._id], "Private activity");

    const response = await request(app)
      .get("/api/activities")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.count).toBe(0);
    expect(response.body.activities).toHaveLength(0);
  });

  test("should return activities in newest-first order", async () => {
    await createActivity(admin._id, [employee._id], "First activity");

    await createActivity(admin._id, [employee._id], "Second activity");

    const response = await request(app)
      .get("/api/activities")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.activities[0].message).toBe("Second activity");
    expect(response.body.activities[1].message).toBe("First activity");
  });

  test("should return maximum 20 activities", async () => {
    for (let i = 1; i <= 25; i++) {
      await createActivity(
        admin._id,
        [employee._id],
        `Activity ${i}`
      );
    }

    const response = await request(app)
      .get("/api/activities")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.count).toBe(20);
    expect(response.body.activities).toHaveLength(20);
  });

  test("should reject unauthenticated users", async () => {
    const response = await request(app)
      .get("/api/activities");

    expect(response.statusCode).toBe(401);
  });

});


// ==========================================
// GET NOTIFICATIONS TESTS
// ==========================================

describe("GET /api/activities/notifications", () => {

  test("should return notifications for the logged-in user", async () => {
    await createActivity(admin._id, [employee._id], "New notification");

    const response = await request(app)
      .get("/api/activities/notifications")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.notifications).toHaveLength(1);
    expect(response.body.notifications[0].message).toBe("New notification");
  });

  test("should calculate unread notification count correctly", async () => {
    const activity1 = await createActivity(
      admin._id,
      [employee._id],
      "Unread notification"
    );

    const activity2 = await createActivity(
      admin._id,
      [employee._id],
      "Read notification"
    );

    await Activity.findByIdAndUpdate(activity2._id, {
      $addToSet: { readBy: employee._id }
    });

    const response = await request(app)
      .get("/api/activities/notifications")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.notifications).toHaveLength(2);
    expect(response.body.unreadCount).toBe(1);
  });

  test("should not return another user's notifications", async () => {
    await createActivity(admin._id, [employee2._id], "Other user's notification");

    const response = await request(app)
      .get("/api/activities/notifications")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.notifications).toHaveLength(0);
    expect(response.body.unreadCount).toBe(0);
  });

  test("should return maximum 50 notifications", async () => {
    for (let i = 1; i <= 55; i++) {
      await createActivity(
        admin._id,
        [employee._id],
        `Notification ${i}`
      );
    }

    const response = await request(app)
      .get("/api/activities/notifications")
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.notifications).toHaveLength(50);
  });

  test("should reject unauthenticated users", async () => {
    const response = await request(app)
      .get("/api/activities/notifications");

    expect(response.statusCode).toBe(401);
  });

});


// ==========================================
// MARK NOTIFICATION AS READ TESTS
// ==========================================

describe("PUT /api/activities/notifications/:id/read", () => {

  test("should mark a user's notification as read", async () => {
    const activity = await createActivity(
      admin._id,
      [employee._id],
      "Mark this as read"
    );

    const response = await request(app)
      .put(`/api/activities/notifications/${activity._id}/read`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Notification marked as read.");

    const updatedActivity = await Activity.findById(activity._id);

    expect(
      updatedActivity.readBy.some(
        (id) => id.toString() === employee._id.toString()
      )
    ).toBe(true);
  });

  test("should not mark another user's notification as read", async () => {
    const activity = await createActivity(
      admin._id,
      [employee2._id],
      "Private notification"
    );

    const response = await request(app)
      .put(`/api/activities/notifications/${activity._id}/read`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Notification not found.");
  });

  test("should return 404 for a non-existing notification", async () => {
    const fakeId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .put(`/api/activities/notifications/${fakeId}/read`)
      .set("Cookie", employeeCookie);

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("Notification not found.");
  });

  test("should reject unauthenticated users", async () => {
    const fakeId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .put(`/api/activities/notifications/${fakeId}/read`);

    expect(response.statusCode).toBe(401);
  });

});
