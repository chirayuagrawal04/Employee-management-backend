const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../../src/app");
const {
  compareHashPassword,
  generateToken,
} = require("../../src/utils/passwordHash");

jest.mock("../../src/models/staff", () => {
  const actualStaff = jest.requireActual("../../src/models/staff");
  return {
    ...actualStaff,
    findOne: jest.fn(),
  };
});

const Staff = require("../../src/models/staff");

jest.mock("../../src/utils/passwordHash", () => ({
  compareHashPassword: jest.fn(),
  generateToken: jest.fn(),
}));

process.env.JWT_SECRET = "test-secret";

describe("Auth Router - Login", () => {
  let mockStaff;
  let mockRole;
  let server;

  beforeAll(async () => {
    if (!app.get("port")) {
      app.set("port", process.env.PORT || 0);
    }
    server = app.listen(app.get("port"));
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockRole = new mongoose.Types.ObjectId();
    mockStaff = {
      _id: new mongoose.Types.ObjectId(),
      personalInfo: {
        email: "test@example.com",
      },
      authentication: {
        password: "hashedPassword@123",
      },
      employmentInfo: {
        roles: mockRole,
      },
      isActive: true,
    };

    const mockChain = {
      select: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(mockStaff),
    };
    Staff.findOne.mockReturnValue(mockChain);
  });

  describe("POST /api/v1/auth/login", () => {
    it("should successfully login with valid credentials", async () => {
      compareHashPassword.mockResolvedValue(true);
      generateToken.mockReturnValue("mock-jwt-token");

      const response = await request(server).post("/api/v1/auth/login").send({
        email: "test@example.com",
        password: "hashedPassword@123",
      });

      expect(Staff.findOne).toHaveBeenCalledWith({
        "personalInfo.email": "test@example.com",
      });
      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Logged In Successfully");
    });

    it("should return 400 when password format is invalid", async () => {
      const response = await request(server).post("/api/v1/auth/login").send({
        email: "test@example.com",
        password: "weak", // Invalid password format
      });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Validation Error");
    });

    it("should return 400 when email format is invalid", async () => {
      const response = await request(server).post("/api/v1/auth/login").send({
        email: "invalid-email", // Invalid email format
        password: "ValidPassword@123",
      });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Validation Error");
    });

    it("should return 401 when credentials are valid but user doesn't exist", async () => {
      const mockChain = {
        select: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(null), // User not found
      };
      Staff.findOne.mockReturnValue(mockChain);

      const response = await request(server).post("/api/v1/auth/login").send({
        email: "nonexistent@example.com",
        password: "ValidPassword@123",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid Credentials");
    });

    it("should return 401 when credentials are not valid for wrong password ", async () => {
      compareHashPassword.mockResolvedValue(false);
      const response = await request(server).post("/api/v1/auth/login").send({
        email: "test@example.com",
        password: "Valid@Password123",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid Credentials");
    });

    it("should return 403 when account is inactive", async () => {
      const inactiveStaff = {
        ...mockStaff,
        isActive: false,
      };

      const mockChain = {
        select: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(inactiveStaff),
      };
      Staff.findOne.mockReturnValue(mockChain);

      const response = await request(server).post("/api/v1/auth/login").send({
        email: "test@example.com",
        password: "hashedPassword@123",
      });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe("Account Inactive");
    });

    test("should handle server errors", async () => {
      Staff.findOne.mockImplementation(() => {
        throw new Error("Database error");
      });

      const response = await request(server).post("/api/v1/auth/login").send({
        email: "test@example.com",
        password: "hashedPassword@123",
      });

      expect(response.status).toBe(500);
    });
  });
});
