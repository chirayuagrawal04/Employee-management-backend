const { body } = require("express-validator");
const {
  EMPLOYEE_DEPARTMENT_ARRAY,
  EMPLOYEE_LOCATION,
} = require("../constants/constant");

// Validation middleware for staff registration
const validateStaffRegistration = [
  // Employee ID validation
  body("employeeId")
    .notEmpty()
    .withMessage("Employee ID is required")
    .isString()
    .withMessage("Employee ID must be a string")
    .trim(),

  // Personal Info validation
  body("personalInfo.firstName")
    .notEmpty()
    .withMessage("First name is required")
    .isString()
    .withMessage("First name must be a string")
    .trim(),

  body("personalInfo.lastName")
    .notEmpty()
    .withMessage("Last name is required")
    .isString()
    .withMessage("Last name must be a string")
    .trim(),

  body("personalInfo.email")
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Invalid email format")
    .normalizeEmail(),

  body("personalInfo.phone")
    .notEmpty()
    .withMessage("Phone number is required")
    .matches(/\d{10}/)
    .withMessage("Phone number must be 10 digits"),

  body("personalInfo.dateOfBirth")
    .notEmpty()
    .withMessage("Date of birth is required")
    .isISO8601()
    .withMessage("Invalid date format")
    .toDate(),

  body("personalInfo.gender")
    .notEmpty()
    .withMessage("Gender is required")
    .isIn(["male", "female"])
    .withMessage("Gender must be either male or female"),

  // Address validation (optional fields)
  body("personalInfo.address.street").optional().isString().trim(),
  body("personalInfo.address.city").optional().isString().trim(),
  body("personalInfo.address.state").optional().isString().trim(),
  body("personalInfo.address.country").optional().isString().trim(),
  body("personalInfo.address.zipCode").optional().isString().trim(),

  // Employment Info validation
  body("employmentInfo.department")
    .notEmpty()
    .withMessage("Department is required")
    .isIn(EMPLOYEE_DEPARTMENT_ARRAY)
    .withMessage("Invalid department"),

  body("employmentInfo.position")
    .notEmpty()
    .withMessage("Position is required")
    .isString()
    .withMessage("Position must be a string")
    .trim(),

  body("employmentInfo.roles")
    .notEmpty()
    .withMessage("Role is required")
    .isMongoId()
    .withMessage("Invalid role ID format"),

  body("employmentInfo.joiningDate")
    .optional()
    .isISO8601()
    .withMessage("Invalid date format")
    .toDate(),

  body("employmentInfo.employmentStatus")
    .optional()
    .isIn(["active", "on-leave", "terminated"])
    .withMessage("Invalid employment status"),

  body("employmentInfo.reportsTo")
    .optional()
    .isMongoId()
    .withMessage("Invalid manager ID format"),

  // Documents validation
  body("documents")
    .optional()
    .isArray()
    .withMessage("Documents must be an array"),

  body("documents.*.type")
    .optional()
    .isString()
    .withMessage("Document type must be a string"),

  body("documents.*.documentUrl")
    .optional()
    .isURL()
    .withMessage("Document URL must be a valid URL"),

  // Emergency contacts validation
  body("emergencyContacts")
    .optional()
    .isArray()
    .withMessage("Emergency contacts must be an array"),

  body("emergencyContacts.*.name")
    .optional()
    .isString()
    .withMessage("Emergency contact name must be a string"),

  body("emergencyContacts.*.relationship")
    .optional()
    .isString()
    .withMessage("Relationship must be a string"),

  body("emergencyContacts.*.phone")
    .optional()
    .matches(/\d{10}/)
    .withMessage("Emergency contact phone must be 10 digits"),

  body("emergencyContacts.*.email")
    .optional()
    .isEmail()
    .withMessage("Invalid emergency contact email format"),

  // Authentication validation
  body("authentication.password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long")
    .matches(/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*])/)
    .withMessage(
      "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
    ),

  // Location validation
  body("location")
    .optional()
    .isIn(EMPLOYEE_LOCATION)
    .withMessage("Location must be either office or remote"),
];

module.exports = { validateStaffRegistration };
