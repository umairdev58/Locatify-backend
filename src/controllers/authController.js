const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const {
  generateOTP,
  hashOTP,
  verifyOTP,
  getOTPExpiry,
  isOTPExpired,
  MAX_ATTEMPTS,
} = require('../utils/otpService');
const { sendPasswordResetEmail } = require('../utils/emailService');
const { OAuth2Client } = require('google-auth-library');

const createToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

exports.register = async (req, res) => {
  const { name, email, password, accountType } = req.body;

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already in use' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      accountType: accountType ?? 'user',
    });

    const token = createToken(user._id);
    return res.status(201).json({
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        accountType: user.accountType,
      },
    });
  } catch (error) {
    console.error('Register Error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = createToken(user._id);
    return res.status(200).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        accountType: user.accountType,
      },
    });
  } catch (error) {
    console.error('Login Error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Forgot Password - request reset OTP via email
 * POST /api/auth/forgot-password
 */
exports.forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const normalizedEmail = email?.toLowerCase?.().trim?.();
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Valid email is required' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      // Do not reveal whether user exists
      return res.status(200).json({
        message: 'If an account exists for this email, a reset code has been sent',
      });
    }

    // Delete any existing tokens for this email
    await PasswordResetToken.deleteMany({ email: normalizedEmail });

    const otp = generateOTP().slice(0, 5); // use 5 digits for this flow
    const otpHash = await hashOTP(otp);
    const expiresAt = getOTPExpiry();

    await PasswordResetToken.create({
      email: normalizedEmail,
      otp_hash: otpHash,
      attempts: 0,
      expires_at: expiresAt,
    });

    await sendPasswordResetEmail(normalizedEmail, otp);

    return res.status(200).json({
      message: 'If an account exists for this email, a reset code has been sent',
      expiresIn: 5 * 60,
    });
  } catch (error) {
    console.error('Forgot Password Error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Verify reset code
 * POST /api/auth/verify-reset-code
 */
exports.verifyResetCode = async (req, res) => {
  const { email, code } = req.body;

  try {
    const normalizedEmail = email?.toLowerCase?.().trim?.();
    if (!normalizedEmail || !code) {
      return res.status(400).json({ message: 'Email and code are required' });
    }

    const tokenRecord = await PasswordResetToken.findOne({ email: normalizedEmail });
    if (!tokenRecord) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    if (isOTPExpired(tokenRecord.expires_at)) {
      await PasswordResetToken.deleteOne({ _id: tokenRecord._id });
      return res.status(400).json({ message: 'Reset code has expired' });
    }

    if (tokenRecord.attempts >= MAX_ATTEMPTS) {
      return res.status(429).json({
        message: 'Maximum verification attempts exceeded. Please request a new code',
      });
    }

    const isValid = await verifyOTP(code, tokenRecord.otp_hash);
    if (!isValid) {
      tokenRecord.attempts += 1;
      await tokenRecord.save();

      const remainingAttempts = MAX_ATTEMPTS - tokenRecord.attempts;
      return res.status(400).json({
        message: 'Invalid reset code',
        remainingAttempts,
      });
    }

    // Mark as verified by keeping token for password reset (front-end still must send code)
    return res.status(200).json({
      message: 'Reset code verified',
    });
  } catch (error) {
    console.error('Verify Reset Code Error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Reset password using email + code + new password
 * POST /api/auth/reset-password
 */
exports.resetPassword = async (req, res) => {
  const { email, code, newPassword } = req.body;

  try {
    const normalizedEmail = email?.toLowerCase?.().trim?.();
    if (!normalizedEmail || !code || !newPassword) {
      return res
        .status(400)
        .json({ message: 'Email, code and new password are required' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ message: 'Invalid reset request' });
    }

    const tokenRecord = await PasswordResetToken.findOne({ email: normalizedEmail });
    if (!tokenRecord) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    if (isOTPExpired(tokenRecord.expires_at)) {
      await PasswordResetToken.deleteOne({ _id: tokenRecord._id });
      return res.status(400).json({ message: 'Reset code has expired' });
    }

    const isValid = await verifyOTP(code, tokenRecord.otp_hash);
    if (!isValid) {
      return res.status(400).json({ message: 'Invalid reset code' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    user.password = hashedPassword;
    await user.save();

    await PasswordResetToken.deleteOne({ _id: tokenRecord._id });

    return res.status(200).json({ message: 'Password has been reset successfully' });
  } catch (error) {
    console.error('Reset Password Error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Google login (id_token verification)
 * POST /api/auth/google-login
 *
 * Body:
 * {
 *   "idToken": "..."
 * }
 */
exports.googleLogin = async (req, res) => {
  const { idToken } = req.body;

  try {
    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    if (!googleClientId) {
      return res.status(500).json({ message: 'Server misconfiguration: GOOGLE_CLIENT_ID missing' });
    }

    if (!idToken) {
      return res.status(400).json({ message: 'idToken is required' });
    }

    const client = new OAuth2Client(googleClientId);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: googleClientId,
    });

    const payload = ticket?.getPayload?.();
    const email = payload?.email;
    const name = payload?.name || '';

    if (!email) {
      return res.status(400).json({ message: 'Google account email not found' });
    }

    // Enforce: Google users can only access "user" features
    const normalizedEmail = email.toLowerCase().trim();

    let user = await User.findOne({ email: normalizedEmail });
    if (user) {
      if (user.accountType !== 'user') {
        return res.status(403).json({
          message: 'Google login is only available for user accounts. Please use OTP or email login for other account types.',
        });
      }

      // Keep password as-is, but update name from Google if available.
      if (name && name.trim()) {
        user.name = name.trim();
        await user.save();
      }
    } else {
      // Auto-create as "user"
      // Password isn't used for Google login, but schema requires it.
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const hashedPassword = await bcrypt.hash(randomPassword, 12);

      user = await User.create({
        name: name && name.trim() ? name.trim() : normalizedEmail.split('@')[0],
        email: normalizedEmail,
        password: hashedPassword,
        accountType: 'user',
      });
    }

    const token = createToken(user._id);
    return res.status(200).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        accountType: user.accountType,
      },
    });
  } catch (error) {
    console.error('Google login Error', error?.message ?? error);
    return res.status(400).json({ message: 'Invalid Google token' });
  }
};

