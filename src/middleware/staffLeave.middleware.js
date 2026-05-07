const { body, param, query, validationResult } = require("express-validator");
const mongoose = require("mongoose");

const validateLeaveEntries = [
  body("fromDate")
    .notEmpty()
    .withMessage("fromDate is required")
    .isISO8601()
    .withMessage("fromDate must be a valid date in ISO 8601 format"),

  body("toDate")
    .notEmpty()
    .withMessage("toDate is required")
    .isISO8601()
    .withMessage("toDate must be a valid date in ISO 8601 format")
    .custom((value, { req }) => {
      const fromDate = new Date(req.body.fromDate);
      const toDate = new Date(value);
      if (toDate < fromDate) {
        throw new Error("toDate must be after or equal to fromDate");
      }
      return true;
    }),

  body("reason")
    .notEmpty()
    .withMessage("reason is required")
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage("reason must be between 3 and 500 characters"),
];

const validateStaffLeave = [
  // Validate and sanitize parameters and query
  param("staffId")
    .custom((value) => mongoose.Types.ObjectId.isValid(value))
    .withMessage("Invalid staffId format"),

  query("from")
    .optional()
    .isISO8601()
    .withMessage("from date must be a valid date in ISO 8601 format"),

  query("to")
    .optional()
    .isISO8601()
    .withMessage("to date must be a valid date in ISO 8601 format")
    .custom((value, { req }) => {
      if (req.query.from && value) {
        const fromDate = new Date(req.query.from);
        const toDate = new Date(value);
        if (toDate < fromDate) {
          throw new Error("to date must be after or equal to from date");
        }
      }
      return true;
    }),
];

const validateDeleteLeave = [
  // Validate holiday ID
  param("id")
    .custom((value) => mongoose.Types.ObjectId.isValid(value))
    .withMessage("Invalid holiday id format"),
];

const validateStaffLeaveQuery = [
  // Validation for query parameters
  query("staffId")
    .optional()
    .custom((value) => {
      if (!isValidObjectId(value)) {
        throw new Error("Invalid staffId format");
      }
      return true;
    }),
  query("status")
    .optional()
    .isIn(["pending", "approved", "rejected"])
    .withMessage("Status must be either pending, approved, or rejected"),
  query("fromDate")
    .optional()
    .isDate()
    .withMessage("fromDate must be a valid date in YYYY-MM-DD format"),
  query("toDate")
    .optional()
    .isDate()
    .withMessage("toDate must be a valid date in YYYY-MM-DD format"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be a positive integer"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("limit must be a positive integer between 1 and 100"),
  query("sortBy")
    .optional()
    .isIn([
      "date",
      "createdAt",
      "staffId",
      "reason",
      "isApproved",
      "approvedAt",
    ])
    .withMessage("sortBy must be a valid field name"),
  query("sortOrder")
    .optional()
    .isIn(["asc", "desc"])
    .withMessage("sortOrder must be asc or desc"),
];

module.exports = {
  validateLeaveEntries,
  validateStaffLeave,
  validateDeleteLeave,
  validateStaffLeaveQuery,
};