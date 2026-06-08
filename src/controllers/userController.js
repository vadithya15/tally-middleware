'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');
const logger = require('../middleware/logger');

/**
 * GET /api/users
 * Query params:
 *   company  (optional)
 */
async function getUsers(req, res, next) {
  try {
    const { company } = req.query;
    logger.info(`[GET /api/users] Request: company=${company}`);

    const companyName = company || config.tally.companyName;
    logger.debug(`[GET /api/users] Calling tallyService.getUsers(${companyName})`);

    const data = await tallyService.getUsers(companyName);

    logger.info(`[GET /api/users] Success - retrieved ${data.length} user(s)`);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`[GET /api/users] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { getUsers };