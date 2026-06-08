'use strict';

const config = require('../config');
const logger = require('./logger');

/**
 * API Key authentication middleware.
 *
 * Callers must supply:
 *   X-API-Key: <value matching API_KEY in .env>
 *
 * If API_KEY is empty in config, the check is skipped (useful during local dev).
 */
function apiKeyAuth(req, res, next) {
  if (!config.auth.apiKey) {
    // No key configured – skip auth (dev mode)
    logger.debug('[Auth] Dev mode - API Key auth disabled');
    return next();
  }

  const provided = req.headers['x-api-key'];
  if (!provided || provided !== config.auth.apiKey) {
    logger.warn(`[Auth] ❌ Unauthorized request from ${req.ip} – invalid/missing API key`);
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: invalid or missing X-API-Key header',
    });
  }

  logger.debug(`[Auth] ✅ Request from ${req.ip} authenticated successfully`);
  next();
}

module.exports = { apiKeyAuth };
