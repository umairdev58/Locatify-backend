const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const os = require('os');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const addressRoutes = require('./routes/addressRoutes');
const placeRoutes = require('./routes/placeRoutes');
const riderRoutes = require('./routes/riderRoutes');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

connectDB();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

/**
 * Health Check Endpoint
 * GET /api/health
 * Returns the health status of the application and database
 */
app.get('/api/health', async (req, res) => {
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

  // Check database connection
  try {
    const dbState = mongoose.connection.readyState;
    // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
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
});

app.use('/api/auth', authRoutes);
app.use('/api/address', addressRoutes);
app.use('/api/place', placeRoutes);
app.use('/api/rider', riderRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'Locator MVP backend is live' });
});

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error', err);
  res.status(500).json({ message: 'Internal server error' });
});

const server = app.listen(PORT, () => {
  const addressInfo = server.address();
  const bindAddress = typeof addressInfo === 'string' ? addressInfo : addressInfo?.address ?? 'localhost';
  const bindPort = typeof addressInfo === 'string' ? PORT : addressInfo?.port ?? PORT;
  console.log(`Backend listening on http://${bindAddress}:${bindPort}`);

  const interfaces = os.networkInterfaces();
  const visibleAddresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        visibleAddresses.push(`${net.address}:${bindPort}`);
      }
    }
  }

  if (visibleAddresses.length) {
    console.log(`Reachable via: ${visibleAddresses.join(', ')}`);
  } else {
    console.log('Reachable address could not be determined automatically.');
  }
});
