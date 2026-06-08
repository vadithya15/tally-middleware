'use strict';

const tallyService = require('../services/tallyService');
const logger = require('../middleware/logger');

/**
 * GET /api/health
 * Ping the middleware itself.
 */
async function healthCheck(req, res) {
  res.json({ success: true, message: 'Tally middleware is running' });
}

/**
 * GET /api/tally/ping
 * Check whether Tally is reachable on localhost:9000.
 */
async function tallyPing(req, res, next) {
  try {
    logger.info('[GET /api/tally/ping] Checking Tally connectivity...');
    const result = await tallyService.ping();
    
    if (result.reachable) {
      logger.info('[GET /api/tally/ping] ✅ Tally is reachable and responding');
    } else {
      logger.warn('[GET /api/tally/ping] ❌ Tally is not reachable - ' + result.message);
    }
    
    res.status(result.reachable ? 200 : 503).json({ success: result.reachable, ...result });
  } catch (err) {
    logger.error(`[GET /api/tally/ping] Error: ${err.message}`);
    next(err);
  }
}

/**
 * GET /api/companies
 * List all companies currently open in Tally.
 */
async function getCompanies(req, res, next) {
  try {
    logger.info('[GET /api/companies] Fetching list of companies...');
    const data = await tallyService.getCompanies();
    logger.info(`[GET /api/companies] ✅ Retrieved ${data.length} company(ies)`);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`[GET /api/companies] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { healthCheck, tallyPing, getCompanies };
