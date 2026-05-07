const express = require("express");
const authMiddleware = require("../middleware/auth.middleware");
const adminMiddleware = require("../middleware/admin.middleware");
const { validationResult } = require("express-validator");
const StaffLeave = require("../models/staffLeave");
const ResponseHandler = require("../utils/response.handler");
const EmailService = require("../utils/emailService");
const { EMAIL_TYPES } = require("../constants/constant");

const staffLeaveRouter = express.Router();

const {
  validateLeaveEntries,
  validateStaffLeave,
  validateDeleteLeave,
  validateStaffLeaveQuery
} = require("../middleware/staffLeave.middleware");
const Staff = require("../models/staff");

// Helper function to create date entries for each day in the range
function getDatesInRange(startDate, endDate) {
  const dates = [];
  const currentDate = new Date(startDate);
  currentDate.setHours(12, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(12, 0, 0, 0);

  while (currentDate <= end) {
    dates.push(new Date(currentDate));
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return dates;
}

// POST - Request holiday leave
staffLeaveRouter.post(
  "/request",
  authMiddleware,
  validateLeaveEntries,
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ResponseHandler.error(
        res,
        "Validation Error",
        400,
        errors.array()
      );
    }

    try {
      const { fromDate, toDate, reason } = req.body;
      const staffId = req?.staff?._id;

      // Get the complete staff data to send email notifications
      const staffData = await Staff.findById(staffId)
        .populate('employmentInfo.reportsTo', 'personalInfo.firstName personalInfo.lastName personalInfo.email')
        .lean();

      if (!staffData) {
        return ResponseHandler.error(res, "Staff not found", 404);
      }

      const from = new Date(fromDate).setHours(12, 0, 0, 0);
      const to = new Date(toDate).setHours(12, 0, 0, 0);

      // Get all dates in the range
      const holidayDates = getDatesInRange(from, to);

      // Check if any dates in the range already exist for this staff
      const existingEntries = await StaffLeave.find({
        staff: staffId,
        date: { $gte: from, $lte: to },
      });


      if (existingEntries.length > 0) {
        // Extract the conflicting dates
        const conflictingDates = existingEntries.map(
          (entry) => new Date(entry.date).toISOString().split("T")[0]
        );

        return ResponseHandler.error(
          res,
          `Cannot create leave request: You already have leave for these days`,
          409 
        );
      }

      // No conflicts, create all entries
      const holidayEntries = holidayDates.map((date) => ({
        staff: staffId,
        date,
        reason,
        status: 'pending',
      }));

      const result = await StaffLeave.insertMany(holidayEntries);

      // Send confirmation email to the staff member
      await EmailService.sendEmail({
        to: [staffData.personalInfo.email],
        type: EMAIL_TYPES.LEAVE_REQUEST,
        context: {
          name: staffData.personalInfo.firstName,
          fromDate,
          toDate,
          reason
        },
      });

      // Get HR team members to notify them
      const hrMembers = await Staff.find({
        'employmentInfo.department': 'HR',
        'personalInfo.email': { $ne: 'admin@mindefy.tech' },
        isActive: true
      }).select('personalInfo.email personalInfo.firstName personalInfo.lastName').lean();

      // Prepare recipient list (HR + Manager)
      const notificationRecipients = [];
      
      // Add HR team members to recipients
      hrMembers.forEach(hr => {
        notificationRecipients.push(hr.personalInfo.email);
      });
      
      // Add reporting manager to recipients if exists
      if (staffData.employmentInfo.reportsTo) {
        notificationRecipients.push(staffData.employmentInfo.reportsTo.personalInfo.email);
      }

      // Remove duplicates from the notification list
      const uniqueRecipients = [...new Set(notificationRecipients)];
      
      // Only send notification if there are recipients
      if (uniqueRecipients.length > 0) {
        // Send notification to HR and manager
        await EmailService.sendEmail({
          to: uniqueRecipients,
          type: EMAIL_TYPES.LEAVE_REQUEST,
          context: {
            staffName: `${staffData.personalInfo.firstName} ${staffData.personalInfo.lastName}`,
            staffId: staffData.employeeId,
            fromDate,
            toDate,
            totalDays: holidayDates.length,
            reason
          },
        });
      }

      return ResponseHandler.success(
        res,
        null,
        `Successfully requested ${result.length} holiday`,
        201
      );
    } catch (error) {
      next(error);
    }
  }
);

// PUT - Approve or reject holiday requests (admin only)
staffLeaveRouter.put(
  "/leave-status/:leaveId",
  authMiddleware,
  adminMiddleware,
  async (req, res, next) => {
    try {
      const { leaveId } = req.params;
      const { status } = req.body;
      const adminId = req.staff._id; // Assuming the logged-in admin's ID is available in req.staff
      
      // Find the leave entry to get staff information
      const leaveEntry = await StaffLeave.findById(leaveId)
        .populate('staff', 'personalInfo.firstName personalInfo.lastName personalInfo.email _id');
      
      // Check if leave was found
      if (!leaveEntry) {
        return ResponseHandler.error(
          res,
          "No leave request found",
          404
        );
      }
      
      // Update the specific leave by its ID
      const result = await StaffLeave.findByIdAndUpdate(
        leaveId,
        {
          status,
          approvedBy: adminId,
          approvedAt: new Date()
        },
        { new: true } // Return the updated document
      );
      
      // Send email notification for the specific date
      if (leaveEntry.staff && leaveEntry.staff.personalInfo && leaveEntry.staff.personalInfo.email) {
        // Email type based on status
        const emailType = status.toLowerCase() === 'approved' 
          ? EMAIL_TYPES.LEAVE_REQUEST_APPROVED 
          : EMAIL_TYPES.LEAVE_REQUEST_REJECTED;
        
        await EmailService.sendEmail({
          to: [leaveEntry.staff.personalInfo.email],
          type: emailType,
          context: {
            name: leaveEntry.staff.personalInfo.firstName,
            fromDate: leaveEntry.date,
            toDate: leaveEntry.date, // Same date for single day
            reason: leaveEntry.reason
          },
        });
      }
      
      return ResponseHandler.success(
        res,
        result,
        `Successfully ${status} leave`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

// GET - Retrieve holidays with approval status
staffLeaveRouter.get(
  "/holidays/:staffId",
  authMiddleware,
  validateStaffLeave,
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ResponseHandler.error(
        res,
        "Validation Error",
        400,
        errors.array()
      );
    }

    try {
      const { staffId } = req.params;
      const { from, to, status } = req.query;

      const query = { staff: staffId };

      if (from || to) {
        query.date = {};
        if (from) query.date.$gte = new Date(from);
        if (to) query.date.$lte = new Date(to);
      }

      if (status !== undefined) {
        query.status = status;
      }

      const holidays = await StaffLeave.find(query)
        .populate('approvedBy', 'name')  // Assuming the Staff model has a name field
        .sort({ date: 1 });

      const responseData = {
        count: holidays.length,
        holidays,
      };

      return ResponseHandler.success(
        res,
        responseData,
        `Successfully fetched the holiday data`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

// DELETE - Remove a holiday entry (admin only)
staffLeaveRouter.delete(
  "/holidays/:id",
  authMiddleware,
  adminMiddleware,
  validateDeleteLeave,
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ResponseHandler.error(
        res,
        "Validation Error",
        400,
        errors.array()
      );
    }

    try {
      const { id } = req.params;

      const result = await StaffLeave.findByIdAndDelete(id);

      if (!result) {
        return ResponseHandler.error(res, "Holiday entry not found", 404);
      }

      return ResponseHandler.success(
        res,
        result,
        `Holiday entry successfully deleted`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

// GET - Retrieve all leave requests with pagination and sorting
staffLeaveRouter.get(
  '/',
  authMiddleware,
  validateStaffLeaveQuery,
  async (req, res, next) => {
    try {
      const {
        status,
        fromDate,
        toDate,
        page = 1,
        limit = 10,
        sortBy = 'date',
        sortOrder = 'desc'
      } = req.query;

      // Get the current staff user (the one making the request)
      const currentStaff = req.staff;
      
      if (!currentStaff) {
        return ResponseHandler.error(res, 'Authentication required', 401);
      }
      
      // Check if user has Admin or HR role
      const role = currentStaff.employmentInfo.roles.name;
      const isAdmin = role === 'Admin';
      const isHR = role === 'HR';
      
      // Build query filters
      const filter = {};
      
      // If user is Admin or HR, they can see ALL leave requests
      if (!(isAdmin || isHR)) {
        // Find all staff that report to the current user
        const subordinates = await Staff.find({ 
          'employmentInfo.reportsTo': currentStaff._id 
        }).select('_id');
        
        const subordinateIds = subordinates.map(sub => sub._id);
        
        // If they have subordinates, allow viewing their subordinates' leaves
        if (subordinateIds.length > 0) {
          filter.staff = { $in: subordinateIds };
        } else {
          // If they don't have subordinates, return empty result
          return ResponseHandler.success(
            res,
            {
              leaves: [],
              pagination: {
                total: 0,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: 0,
              },
            },
            `No leave requests found`,
            200
          );
        }
      }
      
      // Handle approval status as optional filter
      if (status !== undefined && status !== '') {
        filter.status = status;
      }
      
      // Date filtering
      if (fromDate || toDate) {
        filter.date = {};
        
        if (fromDate) {
          filter.date.$gte = new Date(fromDate);
        }
        
        if (toDate) {
          const endDateObj = new Date(toDate);
          endDateObj.setHours(23, 59, 59, 999); // End of day
          filter.date.$lte = endDateObj;
        }
      }
      
      // Prepare pagination
      const skip = (parseInt(page) - 1) * parseInt(limit);
      
      // Prepare sorting
      const sort = {};
      sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
      
      // Execute query with pagination and sorting
      const leaves = await StaffLeave.find(filter)
        .populate({
          path: 'staff',
          select: '_id personalInfo.firstName personalInfo.lastName employmentInfo.position employmentInfo.department'
        })
        .populate({
          path: 'approvedBy',
          select: '_id personalInfo.firstName personalInfo.lastName employmentInfo.position'
        })
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit));
      
      // Get total count for pagination
      const total = await StaffLeave.countDocuments(filter);
      
      return ResponseHandler.success(
        res,
        {
          leaves,
          pagination: {
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            pages: Math.ceil(total / parseInt(limit)),
          },
        },
        `Successfully fetched the leave data`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/staff-leave/monthly-stats
 * @description Get total leaves taken by each staff member for a specific month
 * @access Admin
 */
staffLeaveRouter.get(
  "/monthly-stats",
  authMiddleware,
  async (req, res, next) => {
    try {
      // Get month and year from query params, default to current month
      const { month, year, page = 1, limit = 10 } = req.query;
      let queryDate;

      if (month && year) {
        // If month and year are provided, use them
        queryDate = new Date(year, month - 1, 1); // month is 0-based in JS Date
        if (isNaN(queryDate.getTime())) {
          return ResponseHandler.error(
            res,
            "Invalid date format. Please provide valid month (1-12) and year",
            400
          );
        }
      } else {
        // Default to current month
        queryDate = new Date();
      }

      // Set the date range for the entire month
      const startOfMonth = new Date(queryDate.getFullYear(), queryDate.getMonth(), 1);
      const endOfMonth = new Date(queryDate.getFullYear(), queryDate.getMonth() + 1, 0);
      endOfMonth.setHours(23, 59, 59, 999);

      // Get the current staff user
      const currentStaff = req.staff;

      // Check if user has Admin or HR role
      const role = currentStaff.employmentInfo.roles.name;
      const isAdmin = role === "Admin";
      const isHR = role === "HR";

      // First, get all staff members based on role
      let staffQuery = {
        isActive: true,
      };
      if (!(isAdmin || isHR)) {
        staffQuery._id = currentStaff._id;
      }

      // Get all staff members with pagination
      const skip = (parseInt(page) - 1) * parseInt(limit);
      const allStaff = await Staff.find(staffQuery)
        .select('_id personalInfo.firstName personalInfo.lastName employmentInfo.department employmentInfo.position')
        .sort({ 'personalInfo.firstName': 1, 'personalInfo.lastName': 1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean();

      // Get total count of staff members for pagination
      const totalStaff = await Staff.countDocuments(staffQuery);

      // Get leave data for the month
      const leaveFilter = {
        date: {
          $gte: startOfMonth,
          $lte: endOfMonth
        },
        status: "approved"
      };

      if (!(isAdmin || isHR)) {
        leaveFilter.staff = currentStaff._id;
      }

      // Get all approved leaves for the month
      const monthlyLeaves = await StaffLeave.find(leaveFilter)
        .select('staff')
        .lean();

      // Create a map of staff leaves count
      const staffLeavesMap = new Map();
      monthlyLeaves.forEach(leave => {
        const staffId = leave.staff.toString();
        staffLeavesMap.set(staffId, (staffLeavesMap.get(staffId) || 0) + 1);
      });

      // Format response with all staff members
      const stats = allStaff.map(staff => ({
        _id: staff._id,
        staffName: `${staff.personalInfo.firstName} ${staff.personalInfo.lastName}`,
        department: staff.employmentInfo.department,
        position: staff.employmentInfo.position,
        totalLeaves: staffLeavesMap.get(staff._id.toString()) || 0
      }));

      // Calculate month summary
      const monthSummary = {
        totalLeaves: monthlyLeaves.length,
        totalStaff: totalStaff,
        staffWithLeaves: stats.filter(s => s.totalLeaves > 0).length,
        month: queryDate.getMonth() + 1,
        year: queryDate.getFullYear(),
        monthName: queryDate.toLocaleString("default", { month: "long" })
      };

      // Pagination metadata
      const pagination = {
        total: totalStaff,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(totalStaff / parseInt(limit))
      };

      return ResponseHandler.success(
        res,
        {
          stats,
          summary: monthSummary,
          pagination
        },
        `Monthly leave statistics for ${monthSummary.monthName} ${monthSummary.year}`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

module.exports = staffLeaveRouter;