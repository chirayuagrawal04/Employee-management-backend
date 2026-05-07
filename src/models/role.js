const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Role Schema
const roleSchema = new Schema({
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    permissions: [{
      type: String,
      enum: ['create', 'read', 'update', 'delete'],
      required: true
    }],
    description: {
      type: String,
      required: true
    },
    isActive: {
      type: Boolean,
      default: true
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  });

// Create model
const Role = mongoose.model('Role', roleSchema);

module.exports = Role;