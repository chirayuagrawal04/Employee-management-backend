const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Timesheet Entry Schema
const timesheetSchema = new Schema(
  {
    staff: {
      type: Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
      index: true,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    project: {
      type: String,
      required() {
        return this.attendance !== "Leave";
      },
      trim: true,
    },
    task: {
      type: String,
      required() {
        return this.attendance !== "Leave";
      },
      trim: true,
    },
    taskDetails: {
      type: String,
      required() {
        return this.attendance !== "Leave";
      },
      trim: true,
    },
    status: {
      type: String,
      enum: ["", "In Progress", "Resolved", "On Hold"],
      default: "",
    },
    attendance: {
      type: String,
      enum: ["Present", "WFH", "Leave", "Holiday"],
      default: "Present",
    },
    clocked: {
      type: String,
      enum: ["", "Yes", "No"],
      default: "Yes",
    },
    remark: {
      type: String,
      required: false,
      trim: true,
    },
    approvalStatus: {
      type: String,
      enum: ["Draft", "Submitted", "Approved", "Rejected"],
      default: "Draft",
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "Staff",
      default: null,
    },
    rejectionReason: {
      type: String,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for unique entries per staff per date
timesheetSchema.index({ staff: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Timesheet", timesheetSchema);
