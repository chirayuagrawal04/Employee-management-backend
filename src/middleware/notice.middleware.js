const mongoose = require("mongoose");
const { body, query } = require("express-validator");

// Validation rules for creating a notice
const createNoticeValidation = [
  body("title")
    .trim()
    .notEmpty()
    .withMessage("Title is required")
    .isLength({ min: 3, max: 200 })
    .withMessage("Title must be between 3 and 200 characters"),

  body("content")
    .trim()
    .notEmpty()
    .withMessage("Content is required")
    .isLength({ min: 10 })
    .withMessage("Content must be at least 10 characters long"),

  body("category")
    // .optional()
    .isIn(["GENERAL", "IMPORTANT", "URGENT"])
    .withMessage("Invalid category. Must be GENERAL, IMPORTANT, or URGENT"),

  body("visibleTo")
  .notEmpty()
    .withMessage("visibleTo must have one role"),

  body("expiryDate")
    .optional()
    .isISO8601()
    .withMessage("Invalid date format. Use ISO 8601 format (YYYY-MM-DD)")
    .custom((value) => {
      const expiryDate = new Date(value);
      const currentDate = new Date();
      return expiryDate > currentDate;
    })
    .withMessage("Expiry date must be in the future"),

  body("isPinned")
    .optional()
    .isBoolean()
    .withMessage("isPinned must be a boolean value"),
];

// Validation rules for updating a notice
const updateNoticeValidation = [
  body("title")
    .optional()
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage("Title must be between 3 and 200 characters"),

  body("content")
    .optional()
    .trim()
    .isLength({ min: 10 })
    .withMessage("Content must be at least 10 characters long"),

  body("category")
    .optional()
    .isIn(["GENERAL", "IMPORTANT", "URGENT"])
    .withMessage("Invalid category. Must be GENERAL, IMPORTANT, or URGENT"),

    body("visibleTo")
    .isArray()
    .withMessage("visibleTo must be an array"),


  body("expiryDate")
    .optional()
    .isISO8601()
    .withMessage("Invalid date format. Use ISO 8601 format (YYYY-MM-DD)")
    .custom((value) => {
      const expiryDate = new Date(value);
      const currentDate = new Date();
      return expiryDate > currentDate;
    })
    .withMessage("Expiry date must be in the future"),

  body("isPinned")
    .optional()
    .isBoolean()
    .withMessage("isPinned must be a boolean value"),

  body("status")
    .optional()
    .isIn(["DRAFT", "PUBLISHED", "ARCHIVED"])
    .withMessage("Invalid status. Must be DRAFT, PUBLISHED, or ARCHIVED"),
];

// Validation rules for get notices query parameters
const getNoticesValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),

  query("status")
    .optional()
    .isIn(["DRAFT", "PUBLISHED", "ARCHIVED"])
    .withMessage("Invalid status"),

  query("category")
    .optional()
    .isIn(["GENERAL", "IMPORTANT", "URGENT"])
    .withMessage("Invalid category"),

  query("visibleTo")
    .optional()
    .isIn(["ALL", "STUDENTS", "FACULTY", "STAFF"])
    .withMessage("Invalid visibleTo value"),
];

module.exports = {
  createNoticeValidation,
  updateNoticeValidation,
  getNoticesValidation,
};
