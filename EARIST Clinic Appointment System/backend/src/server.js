const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config(); // fallback to current working directory
const express = require('express');
const cors = require('cors');
const { getDb, pruneExpiredOtpRecords, backupDatabase } = require('./config/db');
const { seedDatabase } = require('./config/seed');

const authRoutes = require('./routes/auth.routes');
const doctorRoutes = require('./routes/doctor.routes');
const appointmentRoutes = require('./routes/appointment.routes');
const adminRoutes = require('./routes/admin.routes');
const systemRoutes = require('./routes/system.routes');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust Cloudflare / reverse proxy headers for accurate client IP rate limiting
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// Middleware
const allowedOrigins = (process.env.CORS_ORIGIN || 'https://e-clinic.ragetech.dev,http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true
}));
app.use(express.json({ limit: '100kb' }));

// Initialize SQLite database and seed initial EARIST staff/accounts
try {
  getDb();
  seedDatabase();
  pruneExpiredOtpRecords();
  backupDatabase();
  // Periodic maintenance: prune old OTPs and ensure daily backup
  setInterval(() => {
    try {
      pruneExpiredOtpRecords();
      backupDatabase();
    } catch (e) {
      console.error('[maintenance] Scheduled maintenance error:', e.message);
    }
  }, 6 * 60 * 60 * 1000).unref();
} catch (err) {
  console.error('[server] Database startup error:', err);
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/system', systemRoutes);

// Health check endpoint (verifies SQLite connectivity)
app.get('/api/health', (req, res) => {
  try {
    getDb().prepare('SELECT 1').get();
    res.json({
      status: 'healthy',
      database: 'connected',
      service: 'EARIST Manila Clinic Appointment System API',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(503).json({
      status: 'unhealthy',
      database: 'disconnected',
      service: 'EARIST Manila Clinic Appointment System API',
      timestamp: new Date().toISOString()
    });
  }
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error('[error]', err.stack);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    message: status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal Server Error'
      : (err.message || 'Internal Server Error')
  });
});

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` EARIST-Manila Clinic System API running on port ${PORT}`);
  console.log(` URL: http://localhost:${PORT}/api/health`);
  console.log(`====================================================`);
});

module.exports = app;
