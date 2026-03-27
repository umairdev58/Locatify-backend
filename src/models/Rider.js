const mongoose = require('mongoose');

/**
 * Rider Schema
 * Represents a delivery rider with phone-based authentication
 */
const riderSchema = new mongoose.Schema({
  phone: {
    type: String,
    required: true,
    unique: true,
    index: true,
    trim: true,
  },
  phone_verified: {
    type: Boolean,
    default: false,
    required: true,
  },
  status: {
    type: String,
    enum: ['BASIC_VERIFIED', 'FULL_VERIFIED'],
    default: 'BASIC_VERIFIED',
    required: true,
  },
}, { timestamps: true });

// Index for faster queries
riderSchema.index({ phone: 1 });

module.exports = mongoose.model('Rider', riderSchema);

