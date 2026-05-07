const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const forgotCheckoutRequestSchema = new Schema(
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
      type: Number,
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
    markAsHalfDay: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Create an index for efficient querying
forgotCheckoutRequestSchema.index({ staff: 1, createdAt: -1 });

const ForgotCheckoutRequest = mongoose.model("ForgotCheckoutRequest", forgotCheckoutRequestSchema);

module.exports = ForgotCheckoutRequest; 