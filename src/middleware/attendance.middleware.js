const { body } = require("express-validator");

// Check-in/Check-out validation rules
const attendanceValidationRules = [
  body("latitude")
    .exists()
    .withMessage("Latitude is required")
    .isFloat({ min: -90, max: 90 })
    .withMessage("Latitude must be between -90 and 90"),

  body("longitude")
    .exists()
    .withMessage("Longitude is required")
    .isFloat({ min: -180, max: 180 })
    .withMessage("Longitude must be between -180 and 180"),

  body("address")
    .optional()
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage("Address must be between 5 and 200 characters"),
];

//early checkout validation
const validateEarlyCheckout = [
  body("reason")
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage("Reason must be between 10 and 500 characters"),
];

//early checkout approval validation
const validateEarlyCheckoutApproval = [
    body('status')
      .isIn(['approved', 'rejected'])
      .withMessage('Invalid status'),
    body('comment')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Comment cannot exceed 500 characters')
  ]

// Forgot checkout validation
const validateForgotCheckout = [
  body("checkoutTime")
    .isISO8601()
    .withMessage("Checkout time must be a valid date")
    .custom((value) => {
      const checkoutDate = new Date(value);
      const now = new Date();
      // Checkout time must be in the past
      if (checkoutDate > now) {
        throw new Error('Checkout time cannot be in the future');
      }
      // Checkout time should not be older than 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      if (checkoutDate < thirtyDaysAgo) {
        throw new Error('Checkout time cannot be older than 30 days');
      }
      return true;
    }),
  body("reason")
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage("Reason must be between 10 and 500 characters")
];

// Forgot checkout approval validation
const validateForgotCheckoutApproval = [
  body('status')
    .isIn(['approved', 'rejected'])
    .withMessage('Invalid status'),
  body('comment')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Comment cannot exceed 500 characters'),
  body('markAsHalfDay')
    .optional()
    .isBoolean()
    .withMessage('markAsHalfDay must be a boolean value')
];

module.exports = { 
  attendanceValidationRules, 
  validateEarlyCheckout, 
  validateEarlyCheckoutApproval,
  validateForgotCheckout,
  validateForgotCheckoutApproval
};