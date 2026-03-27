const bcrypt = require('bcryptjs');
const crypto = require('crypto');

/**
 * OTP Service
 * Handles OTP generation, hashing, and validation
 */

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;

/**
 * Generate a random 6-digit OTP
 * @returns {string} 6-digit OTP string
 */
const generateOTP = () => {
  // Generate random number between 100000 and 999999
  const otp = crypto.randomInt(100000, 999999).toString();
  return otp;
};

/**
 * Hash an OTP using bcrypt
 * @param {string} otp - Plain text OTP
 * @returns {Promise<string>} Hashed OTP
 */
const hashOTP = async (otp) => {
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(otp, salt);
};

/**
 * Verify an OTP against its hash
 * @param {string} otp - Plain text OTP to verify
 * @param {string} hash - Hashed OTP to compare against
 * @returns {Promise<boolean>} True if OTP matches
 */
const verifyOTP = async (otp, hash) => {
  return await bcrypt.compare(otp, hash);
};

/**
 * Calculate OTP expiry time (5 minutes from now)
 * @returns {Date} Expiry date
 */
const getOTPExpiry = () => {
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + OTP_EXPIRY_MINUTES);
  return expiry;
};

/**
 * Check if OTP has expired
 * @param {Date} expiresAt - Expiry date
 * @returns {boolean} True if expired
 */
const isOTPExpired = (expiresAt) => {
  return new Date() >= expiresAt;
};

module.exports = {
  generateOTP,
  hashOTP,
  verifyOTP,
  getOTPExpiry,
  isOTPExpired,
  OTP_LENGTH,
  OTP_EXPIRY_MINUTES,
  MAX_ATTEMPTS,
};

