const express = require("express");
const multer = require('multer');
const ExcelJS = require('exceljs');

const authMiddleware = require("../middleware/auth.middleware");
const adminMiddleware = require("../middleware/admin.middleware");

const ResponseHandler = require("../utils/response.handler");
const Holiday = require("../models/holiday");
const fs = require('fs');
const path = require('path');

const holidayRouter = express.Router();

// Create uploads directory if it doesn't exist
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file upload
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);  // Use the absolute path
  },
  filename: function (req, file, cb) {
    cb(null, `holidays-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    // Accept only Excel files
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.originalname.endsWith('.xlsx')) {
      cb(null, true);
    } else {
      cb(new Error('Please upload an Excel file (.xlsx)'), false);
    }
  }
}).single('file'); // Move single() into the main multer config

/**
 * @route POST /api/v1/holiday/import-holidays
 * @description This API is used to upload the holidays using excel sheet
 * @access Admin, HR
 */
holidayRouter.post(
  "/import-holidays",
  authMiddleware,
  adminMiddleware,
  (req, res, next) => {
    // Use upload as middleware with error handling
    upload(req, res, async function (err) {
      if (err instanceof multer.MulterError) {
        return ResponseHandler.error(res, `Upload error: ${err.message}`, 400);
      } else if (err) {
        return ResponseHandler.error(res, `Upload error: ${err.message}`, 400);
      }

      // Check if file exists after successful upload
      if (!req.file) {
        return ResponseHandler.error(res, "No file uploaded", 400);
      }

      try {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.readFile(req.file.path);

        const worksheet = workbook.getWorksheet(1);
        const holidays = [];

        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber > 1) {
            // Skip header row
            const values = row.values;

            let jsDate;
            if (typeof values[2] === "number") {
              jsDate = new Date((values[2] - 25569) * 86400000); // Convert serial to JS date
            } else {
              jsDate = new Date(values[2]); // If already a valid date
            }
            const holiday = {
              name: values[1],
              date: new Date(jsDate),
              weekDay: new Date(jsDate).toLocaleDateString("en-US", {
                weekday: "long",
              }),
            };
            holidays.push(holiday);
          }
        });

        const validHolidays = holidays.filter(
          (holiday) =>
            holiday.name && holiday.date && !isNaN(holiday.date.getTime())
        );

        const result = await Holiday.insertMany(validHolidays, {
          ordered: false,
        });

        // Clean up - delete the uploaded file
        fs.unlink(req.file.path, (err) => {
          if (err) console.error("Error deleting file:", err);
        });

        return ResponseHandler.success(
          res,
          result,
          `Successfully imported ${result.length} holidays`,
          201
        );
      } catch (error) {
        next(error);
      }
    });
  }
);

/**
 * @route GET /api/v1/holiday/holidays
 * @description This API is used to get holidays of the years it takes year as query
 * @access All
 */
holidayRouter.get("/holidays", authMiddleware, async (req, res, next) => {
  try {
    const currentYear = new Date().getFullYear(); // Get current year
    let years = req.query.year; // Get year from query parameter

    let filter = {};
    if (!years) {
      // If no year is specified, default to the current year
      filter.date = {
        $gte: new Date(`${currentYear}-01-01`),
        $lt: new Date(`${currentYear + 1}-01-01`),
      };
    } else {
      // Handle multiple years if provided (e.g., year=2024,2025)
      let yearArray = years.split(",").map((y) => parseInt(y.trim()));

      // Create an array of date ranges for the given years
      let yearFilters = yearArray.map((year) => ({
        date: {
          $gte: new Date(`${year}-01-01`),
          $lt: new Date(`${year + 1}-01-01`),
        },
      }));

      filter = { $or: yearFilters };
    }

    const holidays = await Holiday.find(filter).sort({ date: 1 });

    return ResponseHandler.success(
      res,
      holidays,
      `Holidays fetched successfully`,
      200
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @route DELETE /api/v1/holiday/:id
 * @description This API is used to delete a holiday by its ID
 * @access Admin, HR
 */
holidayRouter.delete("/delete-holiday/:id", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const holidayId = req.params.id;
    const deletedHoliday = await Holiday.findByIdAndDelete(holidayId);

    if (!deletedHoliday) {
      return ResponseHandler.error(res, "Holiday not found", 404);
    }

    return ResponseHandler.success(
      res,
      deletedHoliday,
      `Holiday deleted successfully`,
      200
    );
  } catch (error) {
    next(error);
  }
});

module.exports = holidayRouter;