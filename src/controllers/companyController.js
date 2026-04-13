'use strict';

const tallyService = require('../services/tallyService');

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
    const result = await tallyService.ping();
    res.status(result.reachable ? 200 : 503).json({ success: result.reachable, ...result });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/companies
 * List all companies currently open in Tally.
 */
async function getCompanies(req, res, next) {
  try {
    const data = await tallyService.getCompanies();
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    next(err);
  }
}

module.exports = { healthCheck, tallyPing, getCompanies };
