'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');

/**
 * GET /api/ledgers
 * Query params:
 *   company  (optional, overrides default company)
 */
async function getLedgers(req, res, next) {
  try {
    const company = req.query.company || config.tally.companyName;
    const data = await tallyService.getLedgers(company);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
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
    if (!ledgerData.name || !ledgerData.parent) {
      return res.status(400).json({
        success: false,
        error: 'Fields "name" and "parent" are required',
      });
    }
    const companyName = company || config.tally.companyName;
    const result = await tallyService.upsertLedger(ledgerData, companyName);
    res.status(result.success ? 200 : 422).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { getLedgers, upsertLedger };
