'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');
const logger = require('../middleware/logger');

/**
 * GET /api/ledgers
 * Query params:
 *   company  (optional, overrides default company)
 */
async function getLedgers(req, res, next) {
  try {
    const company = req.query.company || config.tally.companyName;
    logger.info(`[GET /api/ledgers] Request - company=${company}`);
    
    const data = await tallyService.getLedgers(company);
    logger.info(`[GET /api/ledgers] ✅ Retrieved ${data.length} ledger(s)`);
    
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`[GET /api/ledgers] Error: ${err.message}`);
    next(err);
  }
}

/**
 * POST /api/ledgers
 * Body (JSON):
 * {
 *   "name": "ABC Traders",
 *   "parent": "Sundry Debtors",
 *   "openingBalance": 5000,
 *   "creditLimitAmount": 10000,
 *   "address": "123 Main St",
 *   "company": "MyCompany"   // optional
 * }
 */
async function upsertLedger(req, res, next) {
  try {
    const { company, ...ledgerData } = req.body;
    logger.info(`[POST /api/ledgers] Request - name=${ledgerData.name}, parent=${ledgerData.parent}, company=${company || config.tally.companyName}`);
    
    if (!ledgerData.name || !ledgerData.parent) {
      logger.warn('[POST /api/ledgers] Missing required fields: name or parent');
      return res.status(400).json({
        success: false,
        error: 'Fields "name" and "parent" are required',
      });
    }
    
    const companyName = company || config.tally.companyName;
    logger.debug(`[POST /api/ledgers] Calling tallyService.upsertLedger for company: ${companyName}`);
    
    const result = await tallyService.upsertLedger(ledgerData, companyName);
    
    if (result.success) {
      logger.info(`[POST /api/ledgers] ✅ Ledger upserted successfully - ${result.message}`);
    } else {
      logger.warn(`[POST /api/ledgers] ❌ Ledger upsert failed - ${result.message}`);
    }
    
    res.status(result.success ? 200 : 422).json(result);
  } catch (err) {
    logger.error(`[POST /api/ledgers] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { getLedgers, upsertLedger };
