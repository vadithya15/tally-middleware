'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');

/**
 * GET /api/vouchers
 * Query params:
 *   fromDate     YYYY-MM-DD or YYYYMMDD (required)
 *   toDate       YYYY-MM-DD or YYYYMMDD (required)
 *   voucherType  e.g. Sales | Purchase | Payment | Receipt | Journal  (optional)
 *   company      (optional)
 */
async function getVouchers(req, res, next) {
  try {
    const { fromDate, toDate, voucherType = '', company } = req.query;

    if (!fromDate || !toDate) {
      return res.status(400).json({
        success: false,
        error: 'Query params "fromDate" and "toDate" are required (YYYYMMDD)',
      });
    }

    // Normalise YYYY-MM-DD → YYYYMMDD
    const from = fromDate.replace(/-/g, '');
    const to = toDate.replace(/-/g, '');

    const companyName = company || config.tally.companyName;
    const data = await tallyService.getVouchers(from, to, voucherType, companyName);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/vouchers
 * Body (JSON):
 * {
 *   "voucherType": "Sales",
 *   "date": "2026-04-07",
 *   "refNumber": "INV-001",
 *   "narration": "Sale of goods",
 *   "partyLedger": "ABC Traders",
 *   "ledgerEntries": [
 *     { "ledger": "ABC Traders",    "amount": 5900, "isDr": false },
 *     { "ledger": "Sales Account",  "amount": 5000, "isDr": true  },
 *     { "ledger": "CGST",           "amount":  450, "isDr": true  },
 *     { "ledger": "SGST",           "amount":  450, "isDr": true  }
 *   ],
 *   "company": "MyCompany"
 * }
 */
async function createVoucher(req, res, next) {
  try {
    const { company, ...voucherData } = req.body;

    if (!voucherData.voucherType || !voucherData.date || !voucherData.ledgerEntries?.length) {
      return res.status(400).json({
        success: false,
        error: '"voucherType", "date", and "ledgerEntries" are required',
      });
    }

    const companyName = company || config.tally.companyName;
    const result = await tallyService.createVoucher(voucherData, companyName);
    res.status(result.success ? 201 : 422).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { getVouchers, createVoucher };
