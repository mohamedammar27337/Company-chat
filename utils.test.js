/**
 * Unit tests for utility functions — no database required
 */
process.env.JWT_SECRET = "test_jwt_secret_32_chars_minimum!!";
process.env.JWT_REFRESH_SECRET = "test_refresh_secret_32chars_min!!";
process.env.NODE_ENV = "test";

const { generateAccessToken, generateRefreshToken, verifyAccessToken, verifyRefreshToken, generateTokenPair } = require("../utils/jwt");

// ─────────────────────────────────────────────────────────────────────────────
describe("JWT Utils", () => {
  const userId = "507f1f77bcf86cd799439011";
  const role = "member";

  it("generates a valid access token", () => {
    const token = generateAccessToken(userId, role);
    expect(typeof token).toBe("string");
    expect(token.split(".").length).toBe(3); // JWT has 3 parts
  });

  it("generates a valid refresh token", () => {
    const token = generateRefreshToken(userId);
    expect(typeof token).toBe("string");
    expect(token.split(".").length).toBe(3);
  });

  it("verifies a valid access token and returns correct payload", () => {
    const token = generateAccessToken(userId, role);
    const decoded = verifyAccessToken(token);
    expect(decoded.userId).toBe(userId);
    expect(decoded.role).toBe(role);
  });

  it("verifies a valid refresh token", () => {
    const token = generateRefreshToken(userId);
    const decoded = verifyRefreshToken(token);
    expect(decoded.userId).toBe(userId);
  });

  it("throws on invalid access token", () => {
    expect(() => verifyAccessToken("invalid.token.here")).toThrow();
  });

  it("throws on tampered access token", () => {
    const token = generateAccessToken(userId, role);
    const parts = token.split(".");
    parts[1] = Buffer.from(JSON.stringify({ userId: "hacker", role: "admin" })).toString("base64");
    expect(() => verifyAccessToken(parts.join("."))).toThrow();
  });

  it("generateTokenPair returns both tokens", () => {
    const { accessToken, refreshToken } = generateTokenPair(userId, role);
    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();
    expect(accessToken).not.toBe(refreshToken);
  });

  it("access token contains correct role", () => {
    const adminToken = generateAccessToken(userId, "admin");
    const decoded = verifyAccessToken(adminToken);
    expect(decoded.role).toBe("admin");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("Response Utils", () => {
  const { sendSuccess, sendError, sendUnauthorized, sendForbidden, sendNotFound, sendValidationError } = require("../utils/response");

  const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  it("sendSuccess returns 200 with success:true", () => {
    const res = mockRes();
    sendSuccess(res, { data: { user: "test" }, message: "OK" });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, message: "OK" })
    );
  });

  it("sendSuccess accepts custom status code", () => {
    const res = mockRes();
    sendSuccess(res, { statusCode: 201, message: "Created" });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it("sendError returns 500 with success:false", () => {
    const res = mockRes();
    sendError(res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false })
    );
  });

  it("sendError accepts custom status and message", () => {
    const res = mockRes();
    sendError(res, { statusCode: 409, message: "تعارض" });
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "تعارض" })
    );
  });

  it("sendUnauthorized returns 401", () => {
    const res = mockRes();
    sendUnauthorized(res);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("sendForbidden returns 403", () => {
    const res = mockRes();
    sendForbidden(res);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("sendNotFound returns 404", () => {
    const res = mockRes();
    sendNotFound(res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("sendValidationError returns 422 with errors array", () => {
    const res = mockRes();
    const errors = [{ field: "phone", message: "رقم غير صحيح" }];
    sendValidationError(res, errors);
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ errors })
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("OTP Model Static Methods", () => {
  it("generateCode produces a 6-digit numeric string", () => {
    const OTP = require("../models/OTP");
    const code = OTP.generateCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(parseInt(code)).toBeGreaterThanOrEqual(100000);
    expect(parseInt(code)).toBeLessThanOrEqual(999999);
  });

  it("generateCode produces different codes on each call", () => {
    const OTP = require("../models/OTP");
    const codes = new Set(Array.from({ length: 20 }, () => OTP.generateCode()));
    expect(codes.size).toBeGreaterThan(10); // At least 10 unique out of 20
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("Input Validation Middleware", () => {
  const express = require("express");
  const supertest = require("supertest");
  const { validateSendOTP, validateVerifyOTP, validateRegister } = require("../middleware/validators");

  const makeApp = (validators) => {
    const app = express();
    app.use(express.json());
    app.post("/test", ...validators, (req, res) => res.json({ success: true }));
    return app;
  };

  describe("validateSendOTP", () => {
    it("accepts valid E.164 phone", async () => {
      const app = makeApp(validateSendOTP);
      const res = await supertest(app).post("/test").send({ phone: "+201012345678" });
      expect(res.status).toBe(200);
    });

    it("rejects missing phone", async () => {
      const app = makeApp(validateSendOTP);
      const res = await supertest(app).post("/test").send({});
      expect(res.status).toBe(422);
    });

    it("rejects short phone number", async () => {
      const app = makeApp(validateSendOTP);
      const res = await supertest(app).post("/test").send({ phone: "+201" });
      expect(res.status).toBe(422);
    });

    it("rejects non-numeric phone", async () => {
      const app = makeApp(validateSendOTP);
      const res = await supertest(app).post("/test").send({ phone: "notaphone" });
      expect(res.status).toBe(422);
    });
  });

  describe("validateVerifyOTP", () => {
    it("accepts valid 6-digit code", async () => {
      const app = makeApp(validateVerifyOTP);
      const res = await supertest(app).post("/test").send({ phone: "+201012345678", code: "123456" });
      expect(res.status).toBe(200);
    });

    it("rejects 5-digit code", async () => {
      const app = makeApp(validateVerifyOTP);
      const res = await supertest(app).post("/test").send({ phone: "+201012345678", code: "12345" });
      expect(res.status).toBe(422);
    });

    it("rejects alphabetic code", async () => {
      const app = makeApp(validateVerifyOTP);
      const res = await supertest(app).post("/test").send({ phone: "+201012345678", code: "abc123" });
      expect(res.status).toBe(422);
    });
  });

  describe("validateRegister", () => {
    it("accepts valid registration data", async () => {
      const app = makeApp(validateRegister);
      const res = await supertest(app).post("/test").send({
        fullName: "Mohamed Ammar",
        phone: "+201012345678",
        jobTitle: "Content Creator",
        inviteToken: "abc123token",
      });
      expect(res.status).toBe(200);
    });

    it("rejects missing fullName", async () => {
      const app = makeApp(validateRegister);
      const res = await supertest(app).post("/test").send({
        phone: "+201012345678",
        jobTitle: "Editor",
        inviteToken: "abc123",
      });
      expect(res.status).toBe(422);
      expect(res.body.errors[0].field).toBe("fullName");
    });

    it("rejects fullName that is too short", async () => {
      const app = makeApp(validateRegister);
      const res = await supertest(app).post("/test").send({
        fullName: "A",
        phone: "+201012345678",
        jobTitle: "Editor",
        inviteToken: "abc123",
      });
      expect(res.status).toBe(422);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("Error Handler Middleware", () => {
  const express = require("express");
  const supertest = require("supertest");
  const { errorHandler, notFound } = require("../middleware/errorHandler");

  it("404 handler catches unknown routes", async () => {
    const app = express();
    app.use(notFound);
    const res = await supertest(app).get("/unknown-route");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it("error handler catches thrown errors", async () => {
    const app = express();
    app.get("/error", () => { throw new Error("Test error"); });
    app.use(errorHandler);
    const res = await supertest(app).get("/error");
    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });

  it("error handler returns 401 for JWT errors", async () => {
    const app = express();
    app.get("/jwt-error", () => {
      const err = new Error("invalid token");
      err.name = "JsonWebTokenError";
      throw err;
    });
    app.use(errorHandler);
    const res = await supertest(app).get("/jwt-error");
    expect(res.status).toBe(401);
  });

  it("error handler returns 413 for file size errors", async () => {
    const app = express();
    app.get("/size-error", () => {
      const err = new Error("File too large");
      err.code = "LIMIT_FILE_SIZE";
      throw err;
    });
    app.use(errorHandler);
    const res = await supertest(app).get("/size-error");
    expect(res.status).toBe(413);
  });
});
