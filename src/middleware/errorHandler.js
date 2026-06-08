'use strict';

const logger = require('./logger');

/**
 * Express centralised error handler (must be registered LAST – 4-arg signature).
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  logger.error(`[ErrorHandler] ${req.method} ${req.path} - ${err.message}`);

  const status = err.status || err.statusCode || 500;
  const message =
    process.env.NODE_ENV === 'production' && status === 500
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error';

  res.status(status).json({
    success: false,
    error: message,
  });
}

/**
 * 404 handler – register just before errorHandler.
 */
function notFoundHandler(req, res) {
  logger.warn(`[404] Route not found: ${req.method} ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = { errorHandler, notFoundHandler };
