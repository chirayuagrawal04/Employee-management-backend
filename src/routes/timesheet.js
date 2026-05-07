const express = require("express");
const Timesheet = require("../models/timesheet");
const Staff = require("../models/staff");
const ResponseHandler = require("../utils/response.handler");
const authMiddleware = require("../middleware/auth.middleware");
const adminMiddleware = require("../middleware/admin.middleware");

const timesheetRouter = express.Router();

/**
 * @route POST /api/v1/timesheet
 * @description Create or update a timesheet entry
 * @access Private (authenticated staff)
 */
timesheetRouter.post("/", authMiddleware, async (req, res) => {
  try {
    const { date, project, task, taskDetails, status, attendance, clocked, remark } = req.body;
    const staffId = req.staff._id;
    const attendanceValue = attendance || "Present";
    const isLeaveEntry = String(attendanceValue).trim().toLowerCase() === "leave";
    const projectValue = isLeaveEntry ? "" : project?.trim();
    const taskValue = isLeaveEntry ? "" : task?.trim();
    const taskDetailsValue = isLeaveEntry ? "" : taskDetails?.trim();
    const statusValue = isLeaveEntry ? "" : status || "";
    const clockedValue = isLeaveEntry ? "" : clocked || "Yes";
    const remarkValue = isLeaveEntry ? "" : remark || "";

    // Validate required fields
    if (!date) {
      return ResponseHandler.error(res, "Date is required", 400);
    }

    if (!isLeaveEntry && (!projectValue || !taskValue || !taskDetailsValue)) {
      return ResponseHandler.error(
        res,
        "Date, Project, Task, and Task Details are required",
        400
      );
    }

    // Parse date to start of day
    const entryDate = new Date(date);
    entryDate.setUTCHours(0, 0, 0, 0);

    console.log("Saving timesheet for staff:", staffId, "date:", entryDate);

    // Check if entry already exists
    const existingEntry = await Timesheet.findOne({
      staff: staffId,
      date: entryDate,
    });

    let timesheet;
    if (existingEntry) {
      // Update existing entry
      timesheet = await Timesheet.findByIdAndUpdate(
        existingEntry._id,
        {
          project: projectValue,
          task: taskValue,
          taskDetails: taskDetailsValue,
          status: statusValue,
          attendance: attendanceValue,
          clocked: clockedValue,
          remark: remarkValue,
          updatedAt: new Date(),
        },
        { new: true }
      );
      console.log("Updated timesheet:", timesheet);
    } else {
      // Create new entry
      timesheet = new Timesheet({
        staff: staffId,
        date: entryDate,
        project: projectValue,
        task: taskValue,
        taskDetails: taskDetailsValue,
        status: statusValue,
        attendance: attendanceValue,
        clocked: clockedValue,
        remark: remarkValue,
        approvalStatus: "Draft",
      });
      await timesheet.save();
      console.log("Created timesheet:", timesheet);
    }

    return ResponseHandler.success(res, timesheet, "Timesheet entry saved successfully");
  } catch (error) {
    console.error("Error in createOrUpdateTimesheet:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

/**
 * @route GET /api/v1/timesheet/:year/:month
 * @description Get all timesheet entries for a specific month
 * @access Private (authenticated staff)
 */
timesheetRouter.get("/:year/:month", authMiddleware, async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);
    const staffId = req.staff._id;

    // Validate month and year
    if (month < 1 || month > 12 || year < 2000) {
      return ResponseHandler.error(res, "Invalid month or year", 400);
    }

    // Get first and last day of month (using UTC to match storage)
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    console.log("Fetching timesheets for staff:", staffId, "year:", year, "month:", month, "dateRange:", startDate, "-", endDate);

    const timesheets = await Timesheet.find({
      staff: staffId,
      date: {
        $gte: startDate,
        $lte: endDate,
      },
    }).sort({ date: 1 });

    console.log("Found", timesheets.length, "entries");

    return ResponseHandler.success(res, timesheets, "Timesheet entries retrieved successfully");
  } catch (error) {
    console.error("Error in getTimesheetByMonth:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

/**
 * @route GET /api/v1/timesheet/entry/:entryId
 * @description Get a specific timesheet entry
 * @access Private
 */
timesheetRouter.get("/entry/:entryId", authMiddleware, async (req, res) => {
  try {
    const { entryId } = req.params;
    const staffId = req.staff._id;

    const timesheet = await Timesheet.findOne({
      _id: entryId,
      staff: staffId,
    });

    if (!timesheet) {
      return ResponseHandler.error(res, "Timesheet entry not found", 404);
    }

    return ResponseHandler.success(res, timesheet, "Timesheet entry retrieved successfully");
  } catch (error) {
    console.error("Error in getTimesheetById:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

/**
 * @route DELETE /api/v1/timesheet/:entryId
 * @description Delete a timesheet entry
 * @access Private
 */
timesheetRouter.delete("/:entryId", authMiddleware, async (req, res) => {
  try {
    const { entryId } = req.params;
    const staffId = req.staff._id;

    const timesheet = await Timesheet.findOneAndDelete({
      _id: entryId,
      staff: staffId,
    });

    if (!timesheet) {
      return ResponseHandler.error(res, "Timesheet entry not found", 404);
    }

    return ResponseHandler.success(res, null, "Timesheet entry deleted successfully");
  } catch (error) {
    console.error("Error in deleteTimesheet:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

/**
 * @route GET /api/v1/timesheet/admin/all/:year/:month
 * @description Get all employees' timesheet entries for a month (Admin only)
 * @access Private (Admin only)
 */
timesheetRouter.get("/admin/all/:year/:month", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);

    // Validate month and year
    if (month < 1 || month > 12 || year < 2000) {
      return ResponseHandler.error(res, "Invalid month or year", 400);
    }

    // Get first and last day of month
    const startDate = new Date(year, month - 1, 1);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(year, month, 0);
    endDate.setHours(23, 59, 59, 999);

    const timesheets = await Timesheet.find({
      date: {
        $gte: startDate,
        $lte: endDate,
      },
    })
      .populate("staff", "employeeId personalInfo.firstName personalInfo.lastName employmentInfo.position")
      .sort({ date: 1, staff: 1 });

    return ResponseHandler.success(res, timesheets, "All timesheet entries retrieved successfully");
  } catch (error) {
    console.error("Error in getAllTimesheetsForMonth:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

/**
 * @route GET /api/v1/timesheet/admin/employee/:staffId/:year/:month
 * @description Get specific employee's timesheet entries (Admin only)
 * @access Private (Admin only)
 */
timesheetRouter.get("/admin/employee/:staffId/:year/:month", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const staffId = req.params.staffId;
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);

    // Validate month and year
    if (month < 1 || month > 12 || year < 2000) {
      return ResponseHandler.error(res, "Invalid month or year", 400);
    }

    // Get first and last day of month
    const startDate = new Date(year, month - 1, 1);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(year, month, 0);
    endDate.setHours(23, 59, 59, 999);

    const timesheets = await Timesheet.find({
      staff: staffId,
      date: {
        $gte: startDate,
        $lte: endDate,
      },
    })
      .populate("staff", "employeeId personalInfo.firstName personalInfo.lastName employmentInfo.position")
      .sort({ date: 1 });

    return ResponseHandler.success(res, timesheets, "Employee timesheet entries retrieved successfully");
  } catch (error) {
    console.error("Error in getEmployeeTimesheetByMonth:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

/**
 * @route PUT /api/v1/timesheet/admin/approve/:entryId
 * @description Approve a timesheet entry (Admin only)
 * @access Private (Admin only)
 */
timesheetRouter.put("/admin/approve/:entryId", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { entryId } = req.params;
    const adminId = req.staff._id;

    const timesheet = await Timesheet.findByIdAndUpdate(
      entryId,
      {
        approvalStatus: "Approved",
        approvedBy: adminId,
        updatedAt: new Date(),
      },
      { new: true }
    ).populate("staff", "employeeId personalInfo.firstName personalInfo.lastName");

    if (!timesheet) {
      return ResponseHandler.error(res, "Timesheet entry not found", 404);
    }

    return ResponseHandler.success(res, timesheet, "Timesheet entry approved successfully");
  } catch (error) {
    console.error("Error in approveTimesheet:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

/**
 * @route PUT /api/v1/timesheet/admin/reject/:entryId
 * @description Reject a timesheet entry (Admin only)
 * @access Private (Admin only)
 */
timesheetRouter.put("/admin/reject/:entryId", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { entryId } = req.params;
    const { rejectionReason } = req.body;
    const adminId = req.staff._id;

    if (!rejectionReason) {
      return ResponseHandler.error(res, "Rejection reason is required", 400);
    }

    const timesheet = await Timesheet.findByIdAndUpdate(
      entryId,
      {
        approvalStatus: "Rejected",
        approvedBy: adminId,
        rejectionReason,
        updatedAt: new Date(),
      },
      { new: true }
    ).populate("staff", "employeeId personalInfo.firstName personalInfo.lastName");

    if (!timesheet) {
      return ResponseHandler.error(res, "Timesheet entry not found", 404);
    }

    return ResponseHandler.success(res, timesheet, "Timesheet entry rejected successfully");
  } catch (error) {
    console.error("Error in rejectTimesheet:", error);
    return ResponseHandler.error(res, error.message, 500);
  }
});

module.exports = timesheetRouter;
