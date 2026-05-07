const express = require("express");
const { validationResult } = require("express-validator");

const Staff = require("../models/staff");
const { compareHashPassword, hashPassword } = require("../utils/passwordHash");
const { generateToken } = require("../utils/token");
const ResponseHandler = require("../utils/response.handler");

const {loginValidation} = require("../middleware/staffAuth.middleware");
const {validateStaffRegistration} = require("../middleware/register.middleware");
const authMiddleware = require("../middleware/auth.middleware");
const adminMiddleware = require("../middleware/admin.middleware");
const EmailService = require("../utils/emailService");
const { EMAIL_TYPES } = require("../constants/constant");

const authRouter = express.Router();

/**
 * @route POST /api/v1/auth/register
 * @description This API is used to register new staff
 * @access Admin only
 */
authRouter.post("/register", authMiddleware, adminMiddleware, validateStaffRegistration, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ResponseHandler.error(
        res,
        "Validation Error",
        400,
        errors.array()
      );
    }

    // Extract authentication details
    const { authentication, ...staffData } = req.body;
    
    // Store original password to send in welcome email
    const originalPassword = authentication?.password;

    // Hash password
    const hashedPassword = await hashPassword(authentication?.password);

    // Create staff object with hashed password
    const staffObj = {
      ...staffData,
      authentication: {
        ...authentication,
        password: hashedPassword,
      },
    };

    // Check if email already exists
    const existingStaff = await Staff.findOne({
      "personalInfo.email": staffObj.personalInfo.email,
    });

    if (existingStaff) {
      return ResponseHandler.error(res, "Email already exists", 409);
    }

    // Check if employeeId is unique
    const existingEmployeeId = await Staff.findOne({
      employeeId: staffObj.employeeId,
    });

    if (existingEmployeeId) {
      return ResponseHandler.error(res, "Employee ID already exists", 409);
    }

    // Create and save new staff
    const staff = new Staff(staffObj);

    await staff.save();

    // Send welcome email with credentials
    await EmailService.sendEmail({
      to: [staffObj.personalInfo.email],
      type: EMAIL_TYPES.WELCOME,
      context: {
        name: staffObj.personalInfo.firstName,
        email: staffObj.personalInfo.email,
        temporaryPassword: originalPassword,
        websiteUrl: process.env.FRONTEND_URL
      },
    });

    return ResponseHandler.success(res, null, "Register Successfully", 201);
  } catch (error) {
    console.log(error);
    next(error);
  }
});

/**
 * @route POST /api/v1/auth/login
 * @description This API is used to login
 * @access All
 */
authRouter.post("/login", loginValidation, async (req, res, next) => {
  const { email, password } = req.body;

  try {
    // Finding staff data using email
    const staff = await Staff.findOne({ "personalInfo.email": email })
      .select("+authentication.password")
      .populate({
        path: "employmentInfo.roles",
        select: "name _id",
        model: "Role",
      })
      .lean();

    // Checking staff exists or not
    if (!staff) {
      return ResponseHandler.error(
        res,
        "Invalid Credentials",
        401,
        "Invalid Credentials"
      );
    }

    // Checking if staff is active
    if (staff.isActive === false) {
      return ResponseHandler.error(
        res,
        "Account Inactive",
        403,
        "Your account is currently inactive"
      );
    }

    const isPasswordMatch = await compareHashPassword(
      password,
      staff?.authentication?.password
    );

    //If password does not match
    if (!isPasswordMatch) {
      return ResponseHandler.error(
        res,
        "Invalid Credentials",
        401,
        "Invalid Credentials"
      );
    }

    //generating token on staff id provided by db
    const token = generateToken("_id", staff?._id);

    const response = staff;
    delete response.authentication;
    delete response.documents;
    delete response.createdAt;
    delete response.updatedAt;

    return ResponseHandler.success(
      res,
      { data: response, token },
      "Logged In Successfully",
      200
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/v1/auth/logout
 * @description This API is used to logout
 * @access All
 */
authRouter.get("/logout", authMiddleware, (req, res, next) => {
  try {
    return ResponseHandler.success(res, null, "Logout Successfully", 200);
  } catch (error) {
    next(error);
  }
});

module.exports = authRouter;
