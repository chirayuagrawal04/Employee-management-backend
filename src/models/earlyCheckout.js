// earlyCheckoutSchema.js
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const earlyCheckoutRequestSchema = new Schema(
  {
    staff: {
      type: Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
    },
    approver: {
      type: Schema.Types.ObjectId,
      ref: "Staff",
      required: false,
    },
    attendanceId: {
      type: Schema.Types.ObjectId,
      ref: "Attendance",
      required: true,
    },
    requestedCheckoutTime: {
      type: Date,
      required: true,
    },
    actualWorkingHours: {
      type: Number,  // Calculated hours between check-in and requested checkout
      required: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      minLength: 10,
      maxLength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    approverComment: {
      type: String,
      trim: true,
    },
    approvedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

const EarlyCheckoutRequest = mongoose.model("EarlyCheckoutRequest", earlyCheckoutRequestSchema);

module.exports = EarlyCheckoutRequest;