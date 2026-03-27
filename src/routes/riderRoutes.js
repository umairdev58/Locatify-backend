const express = require('express');
const { body } = require('express-validator');
const riderController = require('../controllers/riderController');
const validate = require('../middleware/validate');
const { otpRequestRateLimit, otpVerifyRateLimit, dailyOTPLimit } = require('../middleware/rateLimit');
const riderAuth = require('../middleware/riderAuth');

const router = express.Router();

/**
 * @route   POST /api/rider/request-otp
 * @desc    Request OTP for phone number
 * @access  Public
 * 
 * Request Body:
 * {
 *   "phone": "03001234567" // Pakistani mobile number
 * }
 * 
 * Response:
 * {
 *   "message": "OTP sent successfully",
 *   "phone": "+923001234567",
 *   "expiresIn": 300
 * }
 */
router.post(
  '/request-otp',
  [
    body('phone')
      .notEmpty()
      .withMessage('Phone number is required')
      .isString()
      .withMessage('Phone number must be a string'),
  ],
  validate,
  dailyOTPLimit, // Daily limit check
  otpRequestRateLimit, // 60 second cooldown
  riderController.requestOTP
);

/**
 * @route   POST /api/rider/verify-otp
 * @desc    Verify OTP and authenticate rider
 * @access  Public
 * 
 * Request Body:
 * {
 *   "phone": "03001234567",
 *   "otp": "123456"
 * }
 * 
 * Response:
 * {
 *   "message": "OTP verified successfully",
 *   "token": "jwt_token_here",
 *   "rider": {
 *     "id": "rider_id",
 *     "phone": "+923001234567",
 *     "phone_verified": true,
 *     "status": "BASIC_VERIFIED"
 *   }
 * }
 */
router.post(
  '/verify-otp',
  [
    body('phone')
      .notEmpty()
      .withMessage('Phone number is required')
      .isString()
      .withMessage('Phone number must be a string'),
    body('otp')
      .notEmpty()
      .withMessage('OTP is required')
      .isString()
      .withMessage('OTP must be a string')
      .isLength({ min: 6, max: 6 })
      .withMessage('OTP must be 6 digits')
      .matches(/^\d{6}$/)
      .withMessage('OTP must contain only digits'),
  ],
  validate,
  otpVerifyRateLimit, // Prevent brute force
  riderController.verifyOTP
);

/**
 * @route   GET /api/rider/profile
 * @desc    Get authenticated rider's profile
 * @access  Private (Rider)
 * 
 * Headers:
 *   Authorization: Bearer <token>
 * 
 * Response:
 * {
 *   "rider": {
 *     "id": "rider_id",
 *     "phone": "+923001234567",
 *     "phone_verified": true,
 *     "status": "BASIC_VERIFIED",
 *     "created_at": "2024-01-01T00:00:00.000Z"
 *   }
 * }
 */
router.get(
  '/profile',
  riderAuth,
  riderController.getProfile
);

module.exports = router;

