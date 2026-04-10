const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

/**
 * Shared handler for GET /api/health and GET /health
 */
async function healthCheck(req, res) {
  const healthStatus = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0',
    services: {
      api: 'ok',
      database: 'unknown',
    },
  };

  try {
    const dbState = mongoose.connection.readyState;
    if (dbState === 1) {
      healthStatus.services.database = 'connected';
    } else if (dbState === 2) {
      healthStatus.services.database = 'connecting';
    } else {
      healthStatus.services.database = 'disconnected';
      healthStatus.status = 'degraded';
    }
  } catch (error) {
    healthStatus.services.database = 'error';
    healthStatus.status = 'degraded';
    healthStatus.databaseError = error.message;
  }

  const statusCode = healthStatus.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(healthStatus);
}

router.get('/health', healthCheck);

module.exports = { router, healthCheck };
