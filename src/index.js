'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const logger = require('./middleware/logger');
const { apiKeyAuth } = require('./middleware/auth');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Routes
const companyRoutes = require('./routes/companyRoutes');
const ledgerRoutes = require('./routes/ledgerRoutes');
const stockRoutes = require('./routes/stockRoutes');
const voucherRoutes = require('./routes/voucherRoutes');

// ─────────────────────────────────────────
//  Bootstrap Express
// ─────────────────────────────────────────
const app = express();

// Security headers
app.use(helmet());

// CORS
app.use(
  cors({
    origin: config.cors.origins.includes('*') ? '*' : config.cors.origins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-API-Key'],
  })
);

// HTTP request logger
app.use(
  morgan('combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
  })
);

// Body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use(
  rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests – try again later.' },
  })
);

// ─────────────────────────────────────────
//  Public Routes (no auth)
// ─────────────────────────────────────────
app.get('/api/health', (req, res) =>
  res.json({ success: true, message: 'Tally middleware is running', timestamp: new Date() })
);

// ─────────────────────────────────────────
//  Protected Routes (API key required)
// ─────────────────────────────────────────
app.use('/api', apiKeyAuth);

app.use('/api', companyRoutes);           // GET /api/health, /api/tally/ping, /api/companies
app.use('/api/ledgers', ledgerRoutes);    // GET/POST /api/ledgers
app.use('/api/stock', stockRoutes);       // GET/POST /api/stock
app.use('/api/vouchers', voucherRoutes);  // GET/POST /api/vouchers

// ─────────────────────────────────────────
//  Error Handling
// ─────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ─────────────────────────────────────────
//  Start Server
// ─────────────────────────────────────────
const server = app.listen(config.port,'0.0.0.0', () => {
  logger.info(`Tally Middleware listening on port ${config.port}`);
  logger.info(`Tally target → ${config.tally.baseUrl}`);
  logger.info(`API Key auth → ${config.auth.apiKey ? 'ENABLED' : 'DISABLED (dev mode)'}`);
});

// Graceful shutdown
const shutdown = (signal) => {
  logger.info(`${signal} received – shutting down gracefully`);
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = app; // for testing
