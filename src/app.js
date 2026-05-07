const express = require("express");
const cors = require('cors')
const cookieParser = require("cookie-parser");

require('dotenv').config();

const connectDB = require("../src/config/database");
const errorMiddleware = require("../src/middleware/error.middleware");     
const authRouter = require("../src/routes/auth");
const roleRouter = require("../src/routes/role");
const profileRouter = require("../src/routes/profile");
const attendanceRouter = require("../src/routes/attendance");
const holidayRouter = require("../src/routes/holiday");
const noticeRouter = require("../src/routes/notice");
const staffLeaveRouter = require("../src/routes/staffLeave");
const timesheetRouter = require("../src/routes/timesheet");
const morgan = require("morgan");
const { initializeCronJobs } = require("../src/cron");

//Initialization of express
const app = express();
const PORT = process.env.PORT;

// Middleware
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser()); //to parse the cookie easy from header we are using this
const corsOptions = {
  origin: ["http://localhost:5173", "http://localhost:5174", "http://192.168.0.106"], // Add other allowed origins here
  credentials: true,
};
app.use(cors(corsOptions));
app.use(morgan('dev')); // Add morgan middleware for logging

//Rotes
app.use('/v1/auth', authRouter);
app.use('/v1/role', roleRouter);
app.use('/v1/profile', profileRouter);
app.use('/v1/attendance', attendanceRouter);
app.use("/v1/holiday", holidayRouter);
app.use("/v1/notice", noticeRouter);
app.use("/v1/staff-leave", staffLeaveRouter);
app.use("/v1/timesheet", timesheetRouter);

// 404 handler (should come after routes, before error handler)
app.use((req, res) => {
  res.status(404).json({
      success: false,
      message: 'Route not found',
      path: req.originalUrl
  });
});

// Error handling middleware should be last
app.use(errorMiddleware);

// Database connection and server startup
async function startServer() {
  try {
    await connectDB();
    console.log("Connected to Database");

    // Initialize all cron jobs
    initializeCronJobs();

    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
  }
}

startServer();

module.exports = app;
