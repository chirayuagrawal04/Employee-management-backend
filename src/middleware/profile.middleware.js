const { body, param, query } = require("express-validator");
const { compareHashPassword } = require("../utils/passwordHash");
const Staff = require("../models/staff");

// Validation middleware for profile update
const validateProfileUpdate = [
  param("id").trim().notEmpty().withMessage("user id is required"),
  
  body("employeeId").optional().trim().notEmpty().withMessage("Employee ID is required"),
  body("personalInfo.*.").optional().trim(),
  body("personalInfo.email")
    .optional()
    .isEmail()
    .withMessage("Invalid email format"),
  body("personalInfo.phone")
    .optional()
    .isMobilePhone()
    .withMessage("Invalid phone number"),

  body("emergencyContacts")
    .optional()
    .isArray()
    .withMessage("Emergency contacts must be an array"),
  body("emergencyContacts.*.name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Contact name is required"),
  body("emergencyContacts.*.phone")
    .optional()
    .isMobilePhone()
    .withMessage("Invalid emergency contact number"),

  body("employmentInfo.*.").optional().trim(),
  body("employmentInfo.joiningDate")
    .optional()
    .isISO8601()
    .withMessage("Invalid date format"),

  // body("documents")
  //   .optional()
  //   .isArray()
  //   .withMessage("Documents must be an array")
  //   .custom((documents) => {
  //     if (documents.length === 0) {
  //       throw new Error("documents can not be empty");
  //     }
  //     return true;
  //   }),

  body("documents")
    .optional()
    .isArray()
    .withMessage("Documents must be an list"),

  body("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be a boolean"),
];

// Validation middleware to update email
const validateEmailUpdate = [
  param("employeeId").trim().notEmpty().withMessage("Employee ID is required"),

  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Invalid email format")
    .normalizeEmail()
    .custom(async (email, { req }) => {
      // Check if email is already in use by another employee
      const existingStaff = await Staff.findOne({
        "personalInfo.email": email,
        employeeId: { $ne: req.params.employeeId },
      });

      if (existingStaff) {
        throw new Error("Email is already in use by another employee");
      }
      return true;
    }),
];

//validating password update via Admin or HR
const validatePasswordUpdate = [
  // Validate Employee ID
  param("employeeId")
    .trim()
    .notEmpty()
    .withMessage("Employee ID is required")
    .isString()
    .withMessage("Employee ID must be a string"),

  // Validate Password
  body("password")
    .trim()
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage(
      "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
    ),
];

const validateChangePasswordUpdate = [
  // Validate Current Password
  body("currentPassword")
    .trim()
    .notEmpty()
    .withMessage("Current password is required")
    .custom(async (value, { req }) => {
      const staff = req.staff;
      
      if (!staff) {
        throw new Error("Employee not found");
      }

      const isValidPassword = await compareHashPassword(
        value,
        staff.authentication.password
      );

      if (!isValidPassword) {
        throw new Error("Current password is incorrect");
      }

      return true;
    }),

  // Validate New Password
  body("password")
    .trim()
    .notEmpty()
    .withMessage("New password is required")
    .isLength({ min: 8, max: 128 })
    .withMessage("Password must be between 8 and 128 characters long")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
    .withMessage(
      "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
    )
    .custom((value, { req }) => {
      if (value === req.body.currentPassword) {
        throw new Error("New password cannot be the same as current password");
      }
      return true;
    }),

  // Validate Confirm Password
  body("confirmPassword")
    .trim()
    .notEmpty()
    .withMessage("Confirm password is required")
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error("Passwords do not match");
      }
      if (value === req.body.currentPassword) {
        throw new Error("New password cannot be the same as current password");
      }
      return true;
    }),
];


const validateSearchProfile = [
  // Validate query parameters
  query('search').optional().trim().isString().withMessage('Search term must be a string'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
]

module.exports = {
  validateChangePasswordUpdate,
  validateEmailUpdate,
  validateProfileUpdate,
  validatePasswordUpdate,
  validateSearchProfile
};
