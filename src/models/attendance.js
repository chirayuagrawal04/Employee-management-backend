const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const attendanceSchema = new Schema(
  {
    staff: {
      type: Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
    },
    checkIn: {
      time: {
        type: Date,
        required: true,
      },
      location: {
        coordinates: {
          type: [Number], // [longitude, latitude]
          required: true,
        },
        address: {
          type: String,
          required: false,
        }
      },
      ipAddress: {
        type: String,
        required: true,
      }
    },
    checkOut: {
      time: {
        type: Date,
      },
      location: {
        coordinates: {
          type: [Number], // [longitude, latitude]
        },
        address: {
          type: String,
        }
      },
      ipAddress: {
        type: String,
      }
    },
    status: {
      type: String,
      enum: ['ongoing', 'completed'],
      default: 'ongoing'
    },
    workHours: {
      type: Number, // stored in hours
      default: 0
    },
    date: {
      type: Date,
      required: true
    }
  },
  {
    timestamps: true,
  }
);

// Validate 9-hour difference when checking out
// attendanceSchema.pre('save', function(next) {
//   if (this.checkOut.time && this.status === 'completed') {
//     const hoursDifference = (this.checkOut.time - this.checkIn.time) / (1000 * 60 * 60);
//     if (hoursDifference < 9) {
//       throw new Error('Check-out time must be at least 9 hours after check-in time');
//     }
//     this.workHours = hoursDifference;
//   }
//   next();
// });

// Create indexes for efficient querying
attendanceSchema.index({ staff: 1, date: -1 });
attendanceSchema.index({ 'checkIn.location.coordinates': '2dsphere' });
attendanceSchema.index({ 'checkOut.location.coordinates': '2dsphere' });

// Helper methods
attendanceSchema.statics.checkIn = async function(staffId, latitude, longitude, address, ipAddress) {
  // Check if there's already an ongoing attendance for today
  const existingAttendance = await this.findOne({
    staff: staffId,
    status: 'ongoing'
  });

  if (existingAttendance) {
    throw new Error('Already checked in for today');
  }

  return await this.create({
    staff: staffId,
    checkIn: {
      time: new Date(),
      location: {
        coordinates: [longitude, latitude],
        address: address
      },
      ipAddress: ipAddress
    },
    date: new Date()
  });
};

attendanceSchema.statics.checkOut = async function(staffId, latitude, longitude, address, ipAddress) {
  const attendance = await this.findOne({
    staff: staffId,
    status: 'ongoing'
  });

  if (!attendance) {
    throw new Error('No active check-in found');
  }

  attendance.checkOut = {
    time: new Date(),
    location: {
      coordinates: [longitude, latitude],
      address: address
    },
    ipAddress: ipAddress
  };
  attendance.status = 'completed';
  
  return await attendance.save();
};

const Attendance = mongoose.model("Attendance", attendanceSchema);

module.exports = Attendance;