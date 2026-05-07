const express = require("express");
const mongoose = require("mongoose");
const { validationResult } = require("express-validator");

const {createNoticeValidation} = require("../middleware/notice.middleware");
const authMiddleware = require("../middleware/auth.middleware");
const adminMiddleware = require("../middleware/admin.middleware");

const ResponseHandler = require("../utils/response.handler");

const Notice = require("../models/notice");

const noticeRouter = express.Router();


/**
 * @route   POST /api/v1/notices/save-notice
 * @desc    Save a new notice as a draft
 * @access  Protected (Requires authentication & admin access)
 * @middleware authMiddleware - Ensures user is authenticated
 * @middleware adminMiddleware - Ensures user has admin privileges
 * @middleware createNoticeValidation - Validates request body
 */
noticeRouter.post(
  "/save-notice",
  authMiddleware, // Authentication middleware (ensures the user is logged in)
  adminMiddleware, // Authorization middleware (ensures the user is an admin)
  createNoticeValidation, // Request body validation middleware
  async (req, res, next) => {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          errors.array()
        );
      }
      console.log(req.body);
      // Extract necessary fields from request body
      const { expiryDate, isPinned } = req.body;

      // Construct the notice object
      let noticeObj = {
        ...req.body, // Spread all request body fields
        // visibleTo: JSON.parse(req.body.visibleTo),
        publishedBy: req.staff._id, // Assign the currently logged-in staff member as the creator
        // status: "DRAFT", // Set status to "DRAFT" (not published yet)
        expiryDate: expiryDate ? new Date(expiryDate) : null, // Convert expiryDate to Date format or set to null
        isPinned: isPinned === "true", // Convert "true" string to a boolean value
      };

      // Save the draft notice in the database
      const notice = await Notice.create(noticeObj);

      // Send a success response with the created notice
      return ResponseHandler.success(
        res,
        notice,
        "Notice saved successfully",
        201
      );
    } catch (error) {
      // Forward any errors to the error-handling middleware
      next(error);
    }
  }
);
  

/**
 * @route   POST /api/v1/notices/publish-notice
 * @desc    Publish a new notice
 * @access  Protected (Requires authentication & admin access)
 * @middleware authMiddleware - Ensures user is authenticated
 * @middleware adminMiddleware - Ensures user has admin privileges
 * @middleware createNoticeValidation - Validates request body
 */
noticeRouter.post(
  "/publish-notice",
  authMiddleware, // Authentication middleware (ensures the user is logged in)
  adminMiddleware, // Authorization middleware (ensures the user is an admin)
  createNoticeValidation, // Request body validation middleware
  async (req, res, next) => {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          errors.array()
        );
      }

      // Extract necessary fields from request body
      const { expiryDate, isPinned } = req.body;

      // Construct the notice object
      let noticeObj = {
        ...req.body, // Spread all request body fields
        publishedBy: req.staff._id, // Assign the currently logged-in staff member as the publisher
        status: "PUBLISHED", // Set default status to "PUBLISHED"
        expiryDate: expiryDate ? new Date(expiryDate) : null, // Convert expiryDate to Date format or set to null
        isPinned: isPinned === "true", // Convert "true" string to a boolean value
      };

      // Save the new notice in the database
      const notice = await Notice.create(noticeObj);

      // Send a success response with the created notice
      return ResponseHandler.success(
        res,
        notice,
        "Notice saved successfully",
        201
      );
    } catch (error) {
      // Forward any errors to the error-handling middleware
      next(error);
    }
  }
);
  

/**
 * @route   GET /api/v1/notice
 * @desc    Fetch all notices with optional filters (pagination, status, category, visibility)
 * @access  Protected (Requires authentication)
 */
noticeRouter.get("/", authMiddleware, async (req, res, next) => {
  try {
    // Extract query parameters with default values
    const { page = 1, limit = 10, status = "PUBLISHED" } = req.query;

    // Start building the base query
    const query = {
      $or: [
        { expiryDate: { $gt: new Date() } },
        { expiryDate: null }, // Include notices with no expiry date
      ],
    };

    // Fix the role condition check
    const isAdminOrHR =
      req.staff?.employmentInfo?.roles?.name === "HR" ||
      req.staff?.employmentInfo?.roles?.name === "Admin";

    // Apply status filter only for non-Admin/HR users
    if (!isAdminOrHR) {
      query.status = status;
    }

    // If not admin or HR, filter by role
    if (!isAdminOrHR && req.staff?.employmentInfo?.roles?._id) {
      query.visibleTo = req.staff.employmentInfo.roles._id;
    }

    // Fetch notices with proper pagination and sorting
    const notices = await Notice.find(query)
      .sort({ isPinned: -1, publishDate: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .populate({
        path: "publishedBy",
        select: "personalInfo.firstName personalInfo.lastName",
      })
      .select("_id title content category publishedBy publishDate status")
      .lean();

    // Get total count for pagination
    const total = await Notice.countDocuments(query);

    return ResponseHandler.success(
      res,
      {
        notices,
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
        currentPage: parseInt(page),
      },
      "Fetched notices successfully",
      200
    );
  } catch (error) {
    console.log("Error:", error);
    next(error);
  }
});

/**
 * @route   GET /api/v1/notices/:id
 * @desc    Fetch a specific notice by its ID
 * @access  Protected (Requires authentication)
 */
noticeRouter.get("/:id", authMiddleware, async (req, res, next) => {
  try {
    // Fetch the notice by ID and populate the 'publishedBy' field with 'name' and 'email'
    const notice = await Notice.findById(req.params.id)
      .populate({
        path: "publishedBy",
        select: "personalInfo.firstName personalInfo.lastName",
      })
      .lean();

    // If no notice is found, return a 404 error response
    if (!notice) {
      return ResponseHandler.error(res, "Notice not found", 404);
    }

    // Return success response with the fetched notice
    return ResponseHandler.success(
      res,
      notice,
      "Fetched notice successfully",
      200
    );
  } catch (error) {
    // Pass any errors to the error-handling middleware
    next(error);
  }
});


/**
 * @route   PUT /api/v1/notices/:id
 * @desc    Update an existing notice by ID
 * @access  Protected (Requires authentication & admin access)
 * @middleware authMiddleware - Ensures user is authenticated
 * @middleware adminMiddleware - Ensures user has admin privileges
 * @middleware createNoticeValidation - Validates request body
 */
noticeRouter.put(
  "/:id",
  authMiddleware, // Authentication middleware (ensures the user is logged in)
  adminMiddleware, // Authorization middleware (ensures the user is an admin)
  createNoticeValidation, // Request body validation middleware
  async (req, res, next) => {
    try {
      // Extract notice ID from request parameters
      const noticeId = req.params.id;

      // Validate the provided notice ID format
      if (!mongoose.Types.ObjectId.isValid(noticeId)) {
        return ResponseHandler.error(res, "Invalid notice ID format", 400);
      }

      // Construct the update data object
      const updateData = {
        title: req.body.title, // Updated title
        content: req.body.content, // Updated content
        category: req.body.category, // Updated category
        visibleTo: req.body.visibleTo, // update visibleTo
        status: req.body.status, // Updated status (DRAFT or PUBLISHED)
        lastModified: new Date(), // Set last modified timestamp
        ...(req.body.expiryDate && {
          expiryDate: new Date(req.body.expiryDate), // Convert expiry date to a valid Date object
        }),
        isPinned: Boolean(req.body.isPinned) || req.body.isPinned === "true", // boolean conversion
        ...(req.body.attachments && { attachments: req.body.attachments }), // add attachments if provided
      };

      // Use lean query for better performance when retrieving updated notice
      const notice = await Notice.findByIdAndUpdate(noticeId, updateData, {
        new: true, // Return the updated notice
        runValidators: true, // Ensure validation rules are applied
        context: "query", // Context mode to ensure proper validation
      })
        .lean() // Use lean query for better performance
        .populate({
          path: 'visibleTo',
          select: 'name -_id', // Only select necessary fields
        });

      // If notice is not found, return an error response
      if (!notice) {
        return ResponseHandler.error(res, "Notice not found", 404);
      }

      // Send a success response with the updated notice
      return ResponseHandler.success(
        res,
        notice,
        "Updated notice successfully",
        200
      );
    } catch (error) {
      // Forward any errors to the error-handling middleware
      next(error);
    }
  }
);

// /**
//  * @route   DELETE /api/v1/notices/:id
//  * @desc    Delete a notice by ID
//  * @access  Protected (Requires authentication & admin access)
//  * @middleware authMiddleware - Ensures user is authenticated
//  * @middleware adminMiddleware - Ensures user has admin privileges
//  */
// noticeRouter.delete(
//   "/:id",
//   authMiddleware, // Middleware to authenticate user
//   adminMiddleware, // Middleware to check if the user has admin privileges
//   async (req, res, next) => {
//     try {
//       const { id } = req.params;

//       // Validate if the provided ID is a valid MongoDB ObjectId
//       if (!mongoose.Types.ObjectId.isValid(id)) {
//         return ResponseHandler.error(res, "Invalid notice ID format", 400);
//       }

//       // Retrieve the notice to check its existence
//       const getNotice = await Notice.findById(id);
//       if (!getNotice) {
//         return ResponseHandler.error(res, "Notice not found", 404);
//       }

//       // Prevent archiving if the notice is already archived
//       if (getNotice.status === "ARCHIVED") {
//         return ResponseHandler.error(res, "Notice is already archived", 400);
//       }

//       // Update the notice status to "ARCHIVED"
//       const notice = await Notice.findByIdAndUpdate(
//         id,
//         {
//           status: "ARCHIVED", // Soft delete by setting status
//           lastModified: new Date(), // Update last modified timestamp
//         },
//         {
//           new: true, // Return the updated document
//           runValidators: true, // Ensure validation rules apply
//           context: "query", // Context set for validation
//         }
//       );

//       // Safety check: Ensure notice was updated successfully
//       if (!notice) {
//         return ResponseHandler.error(res, "Notice not found", 404);
//       }

//       // Optional: Unpin the notice if it was pinned
//       if (notice.isPinned) {
//         await Notice.updateOne(
//           { _id: notice._id },
//           { isPinned: false } // Remove pinned status
//         );
//       }

//       // Respond with success message
//       return ResponseHandler.success(
//         res,
//         notice,
//         "Notice archived successfully",
//         200
//       );
//     } catch (error) {
//       next(error); // Pass error to global error handler
//     }
//   }
// );

/**
 * @route   DELETE /api/v1/notices/:id
 * @desc    Delete a notice by ID
 * @access  Protected (Requires authentication & admin access)
 * @middleware authMiddleware - Ensures user is authenticated
 * @middleware adminMiddleware - Ensures user has admin privileges
 */
noticeRouter.delete(
  "/:id",
  authMiddleware, // Middleware to authenticate user
  adminMiddleware, // Middleware to check if the user has admin privileges
  async (req, res, next) => {
    try {
      const { id } = req.params;
      
      // Validate if the provided ID is a valid MongoDB ObjectId
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return ResponseHandler.error(res, "Invalid notice ID format", 400);
      }
      
      // Retrieve the notice to check its existence
      const getNotice = await Notice.findById(id);
      if (!getNotice) {
        return ResponseHandler.error(res, "Notice not found", 404);
      }
      
      // Permanently delete the notice from the database
      const deletedResult = await Notice.findByIdAndDelete(id);
      
      // Safety check: Ensure notice was deleted successfully
      if (!deletedResult) {
        return ResponseHandler.error(res, "Failed to delete notice", 500);
      }
      
      // Respond with success message
      return ResponseHandler.success(
        res,
        { id: id },
        "Notice deleted permanently",
        200
      );
    } catch (error) {
      next(error); // Pass error to global error handler
    }
  }
);
  
module.exports = noticeRouter;