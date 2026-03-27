/**
 * Rate Limiting Middleware
 * Prevents abuse of OTP endpoints
 */

// In-memory store for rate limiting (use Redis in production)
const rateLimitStore = new Map();

/**
 * Clean up expired entries from rate limit store
 */
const cleanupRateLimitStore = () => {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (value.expiresAt < now) {
      rateLimitStore.delete(key);
    }
  }
};

// Clean up every 5 minutes
setInterval(cleanupRateLimitStore, 5 * 60 * 1000);

/**
 * Rate limiter middleware factory
 * @param {Object} options - Rate limit options
 * @param {number} options.windowMs - Time window in milliseconds
 * @param {number} options.maxRequests - Maximum requests per window
 * @param {string} options.message - Error message
 * @returns {Function} Express middleware
 */
const createRateLimiter = ({ windowMs, maxRequests, message }) => {
  return (req, res, next) => {
    // Use phone number as key if available, otherwise use IP
    const key = req.body?.phone || req.ip || 'unknown';
    const now = Date.now();

    // Clean up old entries
    cleanupRateLimitStore();

    const record = rateLimitStore.get(key);

    if (!record) {
      // First request
      rateLimitStore.set(key, {
        count: 1,
        expiresAt: now + windowMs,
        resetAt: now + windowMs,
      });
      return next();
    }

    if (now > record.expiresAt) {
      // Window expired, reset
      rateLimitStore.set(key, {
        count: 1,
        expiresAt: now + windowMs,
        resetAt: now + windowMs,
      });
      return next();
    }

    if (record.count >= maxRequests) {
      // Rate limit exceeded
      const retryAfter = Math.ceil((record.expiresAt - now) / 1000);
      return res.status(429).json({
        message: message || 'Too many requests',
        retryAfter,
      });
    }

    // Increment count
    record.count++;
    rateLimitStore.set(key, record);
    next();
  };
};

/**
 * OTP request rate limiter (60 seconds cooldown per phone)
 */
const otpRequestRateLimit = createRateLimiter({
  windowMs: 60 * 1000, // 60 seconds
  maxRequests: 1,
  message: 'Please wait before requesting another OTP',
});

/**
 * OTP verification rate limiter (prevent brute force)
 */
const otpVerifyRateLimit = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  maxRequests: 10,
  message: 'Too many verification attempts. Please try again later.',
});

/**
 * Daily OTP request limit (per phone number)
 */
const dailyOTPLimit = createRateLimiter({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  maxRequests: 10, // Max 10 OTP requests per day per phone
  message: 'Daily OTP request limit exceeded. Please try again tomorrow.',
});

module.exports = {
  otpRequestRateLimit,
  otpVerifyRateLimit,
  dailyOTPLimit,
  createRateLimiter,
};

