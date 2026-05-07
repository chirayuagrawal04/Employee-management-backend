const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Staff Holiday Schema
const StaffLeaveSchema = new Schema({
  staff: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Staff',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  reason: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Staff',
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Preventing duplicate entries for the same staff on the same day
StaffLeaveSchema.index({ staff: 1, date: 1 }, { unique: true });

// Create the model
const StaffLeave = mongoose.model('StaffLeave', StaffLeaveSchema);

module.exports = StaffLeave;