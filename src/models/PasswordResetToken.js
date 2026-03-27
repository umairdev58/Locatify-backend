const mongoose = require('mongoose');

/**
 * Password Reset Token Schema
 * Stores email-based reset tokens / OTPs for users.
 */
const passwordResetTokenSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      index: true,
      trim: true,
      lowercase: true,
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
  },
  { timestamps: true }
);

// TTL index - automatically delete documents after expires_at
passwordResetTokenSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

// Index for faster queries
passwordResetTokenSchema.index({ email: 1, expires_at: 1 });

module.exports = mongoose.model('PasswordResetToken', passwordResetTokenSchema);

