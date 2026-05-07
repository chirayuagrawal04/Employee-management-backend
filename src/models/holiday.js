const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const holidaySchema = new Schema({
    name: {
      type: String,
      required: true,
      trim: true
    },
    date: {
      type: Date,
      required: true
    },
    weekDay: {
      type: String,
      required: true,
      enum: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  });

  // Add index on date field for better query performance
holidaySchema.index({ date: 1 });

// Pre-save middleware to update the updatedAt timestamp
holidaySchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

const Holiday = mongoose.model('Holiday', holidaySchema);

module.exports = Holiday;