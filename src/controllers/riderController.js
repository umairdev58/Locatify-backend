const jwt = require('jsonwebtoken');
const Rider = require('../models/Rider');
const OTP = require('../models/OTP');
const { generateOTP, hashOTP, verifyOTP, getOTPExpiry, isOTPExpired, MAX_ATTEMPTS } = require('../utils/otpService');
const { sendOTP } = require('../utils/smsService');
const { normalizePhone } = require('../utils/phoneUtils');

/**
 * Create JWT token for rider
 * @param {string} riderId - Rider ID
 * @returns {string} JWT token
 */
const createRiderToken = (riderId) => {
  return jwt.sign({ riderId, type: 'rider' }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

/**
 * Request OTP Endpoint
 * POST /api/rider/request-otp
 * 
 * Accepts a phone number, normalizes it, generates OTP, and sends via SMS
 * Enforces resend cooldown and daily limits
 */
exports.requestOTP = async (req, res) => {
  try {
    const { phone } = req.body;

    // Normalize phone number
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({
        message: 'Invalid phone number format. Please provide a valid Pakistani mobile number.',
      });
    }

    // Check for existing OTP that hasn't expired
    const existingOTP = await OTP.findOne({
      phone: normalizedPhone,
      expires_at: { $gt: new Date() },
    });

    if (existingOTP) {
      // Check resend cooldown (60 seconds)
      const timeSinceCreation = Date.now() - existingOTP.created_at.getTime();
      const cooldownMs = 60 * 1000; // 60 seconds

      if (timeSinceCreation < cooldownMs) {
        const remainingSeconds = Math.ceil((cooldownMs - timeSinceCreation) / 1000);
        return res.status(429).json({
          message: `Please wait ${remainingSeconds} seconds before requesting another OTP`,
          retryAfter: remainingSeconds,
        });
      }

      // Delete existing OTP to generate new one
      await OTP.deleteOne({ _id: existingOTP._id });
    }

    // Generate and hash OTP
    const otp = generateOTP();
    const otpHash = await hashOTP(otp);
    const expiresAt = getOTPExpiry();

    // Store OTP (hashed, never plaintext)
    await OTP.create({
      phone: normalizedPhone,
      otp_hash: otpHash,
      attempts: 0,
      expires_at: expiresAt,
    });

    // Send OTP via SMS
    await sendOTP(normalizedPhone, otp);

    // Return success (never return OTP in response)
    return res.status(200).json({
      message: 'OTP sent successfully',
      phone: normalizedPhone, // Return normalized phone for confirmation
      expiresIn: 5 * 60, // 5 minutes in seconds
    });
  } catch (error) {
    console.error('[Request OTP Error]', error);
    return res.status(500).json({
      message: 'Failed to send OTP. Please try again later.',
    });
  }
};

/**
 * Verify OTP Endpoint
 * POST /api/rider/verify-otp
 * 
 * Verifies phone number and OTP, creates rider account if needed,
 * and issues authentication token
 */
exports.verifyOTP = async (req, res) => {
  try {
    const { phone, otp } = req.body;

    // Normalize phone number
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({
        message: 'Invalid phone number format',
      });
    }

    // Validate OTP format
    if (!otp || typeof otp !== 'string' || otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: 'Invalid OTP format. OTP must be a 6-digit number',
      });
    }

    // Find OTP record
    const otpRecord = await OTP.findOne({ phone: normalizedPhone });

    if (!otpRecord) {
      return res.status(404).json({
        message: 'OTP not found. Please request a new OTP',
      });
    }

    // Check if OTP has expired
    if (isOTPExpired(otpRecord.expires_at)) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'OTP has expired. Please request a new OTP',
      });
    }

    // Check if max attempts exceeded
    if (otpRecord.attempts >= MAX_ATTEMPTS) {
      return res.status(429).json({
        message: 'Maximum verification attempts exceeded. Please request a new OTP',
        retryAfter: Math.ceil((otpRecord.expires_at.getTime() - Date.now()) / 1000),
      });
    }

    // Verify OTP
    const isValid = await verifyOTP(otp, otpRecord.otp_hash);

    if (!isValid) {
      // Increment attempts
      otpRecord.attempts += 1;
      await otpRecord.save();

      const remainingAttempts = MAX_ATTEMPTS - otpRecord.attempts;

      if (otpRecord.attempts >= MAX_ATTEMPTS) {
        return res.status(429).json({
          message: 'Maximum verification attempts exceeded. Please request a new OTP',
          retryAfter: Math.ceil((otpRecord.expires_at.getTime() - Date.now()) / 1000),
        });
      }

      return res.status(400).json({
        message: 'Invalid OTP',
        remainingAttempts,
      });
    }

    // OTP is valid - proceed with authentication
    // Find or create rider
    let rider = await Rider.findOne({ phone: normalizedPhone });

    if (!rider) {
      // Create new rider account
      rider = await Rider.create({
        phone: normalizedPhone,
        phone_verified: true,
        status: 'BASIC_VERIFIED',
      });
    } else {
      // Update existing rider
      rider.phone_verified = true;
      if (rider.status !== 'FULL_VERIFIED') {
        rider.status = 'BASIC_VERIFIED';
      }
      await rider.save();
    }

    // Delete OTP record after successful verification
    await OTP.deleteOne({ _id: otpRecord._id });

    // Generate authentication token
    const token = createRiderToken(rider._id);

    // Return success with token and rider info
    return res.status(200).json({
      message: 'OTP verified successfully',
      token,
      rider: {
        id: rider._id,
        phone: rider.phone,
        phone_verified: rider.phone_verified,
        status: rider.status,
      },
    });
  } catch (error) {
    console.error('[Verify OTP Error]', error);

    // Handle duplicate key error (race condition)
    if (error.code === 11000) {
      // Rider already exists, try to fetch and return
      try {
        const normalizedPhone = normalizePhone(req.body.phone);
        const rider = await Rider.findOne({ phone: normalizedPhone });
        if (rider) {
          const token = createRiderToken(rider._id);
          return res.status(200).json({
            message: 'OTP verified successfully',
            token,
            rider: {
              id: rider._id,
              phone: rider.phone,
              phone_verified: rider.phone_verified,
              status: rider.status,
            },
          });
        }
      } catch (retryError) {
        // Fall through to generic error
      }
    }

    return res.status(500).json({
      message: 'Failed to verify OTP. Please try again later.',
    });
  }
};

/**
 * Get Rider Profile
 * GET /api/rider/profile
 * 
 * Returns authenticated rider's profile information
 */
exports.getProfile = async (req, res) => {
  try {
    const rider = await Rider.findById(req.riderId).select('-__v');

    if (!rider) {
      return res.status(404).json({
        message: 'Rider not found',
      });
    }

    return res.status(200).json({
      rider: {
        id: rider._id,
        phone: rider.phone,
        phone_verified: rider.phone_verified,
        status: rider.status,
        created_at: rider.createdAt,
      },
    });
  } catch (error) {
    console.error('[Get Profile Error]', error);
    return res.status(500).json({
      message: 'Failed to fetch profile',
    });
  }
};

