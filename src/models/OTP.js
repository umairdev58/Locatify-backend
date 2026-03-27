const mongoose = require('mongoose');

/**
 * OTP Schema
 * Stores OTP records with hashed OTP values for security
 * OTPs expire after 5 minutes and track verification attempts
 */
const otpSchema = new mongoose.Schema({
  phone: {
    type: String,
    required: true,
    index: true,
    trim: true,
  },
  otp_hash: {
    type: String,
    required: true,
  },
  attempts: {
    type: Number,
    default: 0,
    required: true,
  },
  expires_at: {
    type: Date,
    required: true,
  },
}, { timestamps: true });

// TTL index - automatically delete documents after expires_at
otpSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

// Index for faster queries
otpSchema.index({ phone: 1, expires_at: 1 });

module.exports = mongoose.model('OTP', otpSchema);

