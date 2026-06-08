'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');
const logger = require('../middleware/logger');

/**
 * GET /api/daybook
 * Query params:
 *   fromDate  YYYY-MM-DD or YYYYMMDD (required)
 *   toDate    YYYY-MM-DD or YYYYMMDD (required)
 *   company   (optional)
 */
async function getDayBook(req, res, next) {
  try {
    const { fromDate, toDate, company } = req.query;
    logger.info(`[GET /api/daybook] Request: fromDate=${fromDate}, toDate=${toDate}, company=${company}`);

    if (!fromDate || !toDate) {
      logger.warn('[GET /api/daybook] Missing required params: fromDate or toDate');
      return res.status(400).json({
        success: false,
        error: 'Query params "fromDate" and "toDate" are required (YYYYMMDD)',
      });
    }

    const from = fromDate.replace(/-/g, '');
    const to = toDate.replace(/-/g, '');
    const companyName = company || config.tally.companyName;

    logger.debug(`[GET /api/daybook] Calling tallyService.getDayBook(${from}, ${to}, ${companyName})`);

    const data = await tallyService.getDayBook(from, to, companyName);

    logger.info(`[GET /api/daybook] Success - retrieved ${data.length} day book voucher(s)`);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`[GET /api/daybook] Error: ${err.message}`);
    next(err);
  }
}

/**
 * GET /api/daybook/totals
 * Query params:
 *   fromDate  YYYY-MM-DD or YYYYMMDD (required)
 *   toDate    YYYY-MM-DD or YYYYMMDD (required)
 *   company   (optional)
 */
async function getDayBookTotals(req, res, next) {
  try {
    const { fromDate, toDate, company } = req.query;
    logger.info(`[GET /api/daybook/totals] Request: fromDate=${fromDate}, toDate=${toDate}, company=${company}`);

    if (!fromDate || !toDate) {
      logger.warn('[GET /api/daybook/totals] Missing required params: fromDate or toDate');
      return res.status(400).json({
        success: false,
        error: 'Query params "fromDate" and "toDate" are required (YYYYMMDD)',
      });
    }

    const from = fromDate.replace(/-/g, '');
    const to = toDate.replace(/-/g, '');
    const companyName = company || config.tally.companyName;

    logger.debug(`[GET /api/daybook/totals] Calling tallyService.getDayBookTotals(${from}, ${to}, ${companyName})`);

    const data = await tallyService.getDayBookTotals(from, to, companyName);

    logger.info(
      `[GET /api/daybook/totals] Success - debit=${data.debitTotal}, credit=${data.creditTotal}, entries=${data.entryCount}`
    );
    res.json(data);
  } catch (err) {
    logger.error(`[GET /api/daybook/totals] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { getDayBook, getDayBookTotals };
