const request = require("supertest");
const app = require("../app");

describe("PulseWorks-AI Backend API Tests", () => {

  test("GET / should return backend running message", async () => {
    const response = await request(app).get("/");

    expect(response.statusCode).toBe(200);

    expect(response.text).toBe(
      "PulseWorks-AI Backend Running Successfully!"
    );
  });

  test("GET /api/test should return successful API response", async () => {
    const response = await request(app).get("/api/test");

    expect(response.statusCode).toBe(200);

    expect(response.body).toEqual({
      success: true,
      message: "PulseWorks-AI API is working!"
    });
  });

});