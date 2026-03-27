const jwt = require('jsonwebtoken');
const Rider = require('../models/Rider');

/**
 * Rider Authentication Middleware
 * Verifies JWT token and attaches rider to request
 * Riders have LIMITED access compared to fully verified users
 */
const riderAuth = async (req, res, next) => {
  const header = req.header('Authorization') || req.headers.authorization;
  const token = header ? header.replace('Bearer ', '').trim() : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verify token is for a rider
    if (decoded.type !== 'rider') {
      return res.status(401).json({ message: 'Invalid token type' });
    }

    const rider = await Rider.findById(decoded.riderId);

    if (!rider) {
      return res.status(401).json({ message: 'Rider not found' });
    }

    // Attach rider info to request
    req.riderId = rider._id;
    req.rider = rider;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' });
    }
    return res.status(401).json({ message: 'Authentication failed', detail: error.message });
  }
};

module.exports = riderAuth;

