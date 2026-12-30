const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();
const connectDB = require('./config/db');

const app = express();

// Explicit CORS configuration (same-origin /api on Vercel + explicit ALLOWED_ORIGINS)
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true); // Same-origin, curl, server-to-server
      if (allowedOrigins.length === 0) {
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || /\.vercel\.app$/.test(origin)) {
          return cb(null, true);
        }
        return cb(null, false);
      }
      return cb(null, allowedOrigins.includes(origin));
    },
    credentials: true,
  }),
);

// Basic security headers for API responses
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Ensure MongoDB is connected on every serverless invocation
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('MongoDB Connection Error:', err.message);
    res.status(503).json({ error: 'Database unavailable. Check MONGO_URI configuration.' });
  }
});

// Root info route
app.get('/api', (req, res) => {
  res.json({
    message: 'SignUpAlpha Backend is running!',
    version: '1.0.0',
    endpoints: {
      signup: 'POST /api/auth/signup',
      verify: 'POST /api/auth/verify',
      login: 'POST /api/auth/login',
      me: 'GET /api/auth/me (protected)',
      health: 'GET /api/health',
    },
  });
});

// Health check — tests DB connection
app.get('/api/health', async (req, res) => {
  try {
    await connectDB();
  } catch (err) {
    return res.status(503).json({
      server: 'Running',
      database: 'Disconnected',
      error: 'Could not connect to MongoDB. Check MONGO_URI env var.',
    });
  }
  const dbStatus = mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected';
  res.json({
    server: 'Running',
    database: dbStatus,
    time: new Date().toISOString(),
  });
});

// Mount API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/deals', require('./routes/deals'));
app.use('/api/opportunities', require('./routes/opportunities'));
app.use('/api/applications', require('./routes/applications'));

// Local development server only (Vercel imports `module.exports = app`)
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log('Server listening on http://localhost:' + PORT);
      });
    })
    .catch((err) => {
      console.error('Startup DB error:', err.message);
      process.exit(1);
    });
}

module.exports = app;
