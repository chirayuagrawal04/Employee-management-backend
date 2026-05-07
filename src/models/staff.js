const mongoose = require("mongoose");
const validator = require("validator");
const crypto = require("node:crypto");
const { isEmail } = validator;
const Schema = mongoose.Schema;

const Attendance = require("../models/attendance");

// Staff Schema
const staffSchema = new Schema(
  {
    employeeId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    personalInfo: {
      firstName: {
        type: String,
        required: true,
        trim: true,
      },
      lastName: {
        type: String,
        required: true,
        trim: true,
      },
      email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true,
        validate: {
          validator: function (value) {
            return isEmail(value);
          },
          message: (props) => `${props.value} is not a valid email!`,
        },
      },
      phone: {
        type: String,
        required: true,
        validate: {
          validator: function (v) {
            return /\d{10}/.test(v);
          },
          message: (props) => `${props.value} is not a valid phone number!`,
        },
      },
      dateOfBirth: {
        type: Date,
        required: true,
      },
      gender: {
        type: String,
        required: true,
        validate: {
          validator: function (value) {
            return ["male", "female"].includes(value);
          },
          message: (props) => `Gender should be either male or female`,
        },
      },
      address: {
        street: String,
        city: String,
        state: String,
        country: String,
        zipCode: String,
      },
    },
    employmentInfo: {
      department: {
        type: String,
        enum: [
          "HR",
          "Sales & Business Development",
          "Product Engineering",
          "Account & Finance",
          "Marketing",
          "Design & UX",
          "Research & Development",
        ],
        required: true,
        index: true
      },
      position: {
        type: String,
        required: true,
      },
      roles: {
        type: Schema.Types.ObjectId,
        ref: "Role",
        required: true,
      },
      joiningDate: {
        type: Date,
        required: true,
        default: Date.now,
      },
      employmentStatus: {
        type: String,
        enum: ["active", "on-leave", "terminated"],
        default: "active",
      },
      reportsTo: {
        type: Schema.Types.ObjectId,
        ref: "Staff",
      },
    },
    documents: [
      {
        type: {
          type: String,
          required: true,
        },
        documentUrl: String,
      },
    ],
    emergencyContacts: [
      {
        name: {
          type: String,
          required: true,
        },
        relationship: String,
        phone: {
          type: String,
          required: true,
        },
        email: String,
      },
    ],
    authentication: {
      password: {
        type: String,
        required: true,
        select: false, // Won't be included in query results by default
      },
      lastPasswordChange: {
        type: Date,
        default: Date.now,
      },
      passwordResetToken: String,
      passwordResetExpires: Date,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    location: {
      type: String,
      enum: ["office", "remote"],
      default: "office",
      required: true,
    },
    workingHours: {
      type:Number,
      default:9,
      required: true,
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Method to generate password reset token
staffSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString("hex");

  // Save encrypted token in database
  this.authentication.passwordResetToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  // Token expires in 1 hour
  this.authentication.passwordResetExpires = Date.now() + 3600000;

  return resetToken; // Return unencrypted token to send via email
};

// Method to validate reset token
staffSchema.methods.validateResetToken = function (token) {
  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

  return (
    this.authentication.passwordResetToken === hashedToken &&
    this.authentication.passwordResetExpires > Date.now()
  );
};

// check-in method
staffSchema.methods.checkIn = async function (
  latitude,
  longitude,
  address,
  ipAddress
) {
  return await Attendance.checkIn(
    this._id,
    latitude,
    longitude,
    address,
    ipAddress
  );
};

//check-out method
staffSchema.methods.checkOut = async function (
  latitude,
  longitude,
  address,
  ipAddress
) {
  return await Attendance.checkOut(
    this._id,
    latitude,
    longitude,
    address,
    ipAddress
  );
};

// Get attendance history
staffSchema.methods.getAttendanceHistory = async function (startDate, endDate) {
  return await Attendance.find({
    staff: this._id,
    date: {
      $gte: startDate,
      $lte: endDate,
    },
  }).sort({ date: -1 });
};

// Create model
const Staff = mongoose.model("Staff", staffSchema);

module.exports = Staff;
