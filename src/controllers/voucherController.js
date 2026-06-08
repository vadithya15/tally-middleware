'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');
const logger = require('../middleware/logger');

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normaliseLedgerEntry(entry) {
  const ledger = entry.ledger || entry.ledgerName;
  const side = String(entry.side || entry.type || '').trim().toLowerCase();
  const isDr = typeof entry.isDr === 'boolean'
    ? entry.isDr
    : side === 'debit' || side === 'dr';

  return {
    ledger,
    amount: entry.amount,
    isDr,
  };
}

function validateVoucherEntries(ledgerEntries) {
  if (!Array.isArray(ledgerEntries) || ledgerEntries.length === 0) {
    return 'ledgerEntries must be a non-empty array';
  }

  const invalidEntry = ledgerEntries.find(
    (entry) => !entry.ledger || !Number.isFinite(Number(entry.amount)) || typeof entry.isDr !== 'boolean'
  );

  return invalidEntry ? 'Each ledger entry must include ledger, numeric amount, and isDr boolean or side "debit"/"credit"' : '';
}

function calculateTotals(ledgerEntries) {
  const debitTotal = roundMoney(
    ledgerEntries
      .filter((entry) => entry.isDr)
      .reduce((sum, entry) => sum + Math.abs(Number(entry.amount)), 0)
  );
  const creditTotal = roundMoney(
    ledgerEntries
      .filter((entry) => !entry.isDr)
      .reduce((sum, entry) => sum + Math.abs(Number(entry.amount)), 0)
  );

  return { debitTotal, creditTotal };
}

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
    logger.info(`[GET /api/vouchers] Request: fromDate=${fromDate}, toDate=${toDate}, voucherType=${voucherType}, company=${company}`);

    if (!fromDate || !toDate) {
      logger.warn('[GET /api/vouchers] Missing required params: fromDate or toDate');
      return res.status(400).json({
        success: false,
        error: 'Query params "fromDate" and "toDate" are required (YYYYMMDD)',
      });
    }

    // Normalise YYYY-MM-DD → YYYYMMDD
    const from = fromDate.replace(/-/g, '');
    const to = toDate.replace(/-/g, '');

    const companyName = company || config.tally.companyName;
    logger.debug(`[GET /api/vouchers] Calling tallyService.getVouchers(${from}, ${to}, ${voucherType}, ${companyName})`);
    
    const data = await tallyService.getVouchers(from, to, voucherType, companyName);
    
    logger.info(`[GET /api/vouchers] Success - retrieved ${data.length} voucher(s)`);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`[GET /api/vouchers] Error: ${err.message}`);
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
    logger.info(`[POST /api/vouchers] Request - voucherType=${voucherData.voucherType}, date=${voucherData.date}, refNumber=${voucherData.refNumber}, entryCount=${voucherData.ledgerEntries?.length}`);

    if (!voucherData.voucherType || !voucherData.date || !voucherData.ledgerEntries?.length) {
      logger.warn('[POST /api/vouchers] Missing required fields: voucherType, date, or ledgerEntries');
      return res.status(400).json({
        success: false,
        error: '"voucherType", "date", and "ledgerEntries" are required',
      });
    }

    const invalidEntry = voucherData.ledgerEntries.find(
      (entry) => !entry.ledger || !Number.isFinite(Number(entry.amount)) || typeof entry.isDr !== 'boolean'
    );

    if (invalidEntry) {
      return res.status(400).json({
        success: false,
        error: 'Each ledger entry must include "ledger", numeric "amount", and boolean "isDr"',
      });
    }

    const debitTotal = roundMoney(
      voucherData.ledgerEntries
        .filter((entry) => entry.isDr)
        .reduce((sum, entry) => sum + Math.abs(Number(entry.amount)), 0)
    );
    const creditTotal = roundMoney(
      voucherData.ledgerEntries
        .filter((entry) => !entry.isDr)
        .reduce((sum, entry) => sum + Math.abs(Number(entry.amount)), 0)
    );

    if (debitTotal !== creditTotal) {
      return res.status(400).json({
        success: false,
        error: `Voucher is not balanced. Debit total ${debitTotal}, credit total ${creditTotal}`,
      });
    }

    const companyName = company || config.tally.companyName;
    logger.debug(`[POST /api/vouchers] Calling tallyService.createVoucher for company: ${companyName}`);
    
    const result = await tallyService.createVoucher(voucherData, companyName);
    
    if (result.success) {
      logger.info(`[POST /api/vouchers] ✅ Voucher created successfully - ${result.message}`);
    } else {
      logger.warn(`[POST /api/vouchers] ❌ Voucher creation failed - ${result.message}`);
    }
    
    res.status(result.success ? 201 : 422).json(result);
  } catch (err) {
    logger.error(`[POST /api/vouchers] Error: ${err.message}`);
    next(err);
  }
}

/**
 * POST /api/vouchers/v2
 *
 * Creates a voucher using the exact Tally voucher name supplied by the caller.
 * Use this when Tally has area-specific voucher names such as "Hyd Sales" or "AP Sales".
 */
async function createVoucherV2(req, res, next) {
  try {
    const {
      company,
      voucherName,
      date,
      reference = '',
      voucherNumber,
      narration = '',
      partyLedger,
      partyLedgerName,
      ledgerEntries: rawEntries,
    } = req.body;

    logger.info(`[POST /api/vouchers/v2] Request - voucherName=${voucherName}, date=${date}, reference=${reference}`);

    if (!voucherName || !date) {
      return res.status(400).json({
        success: false,
        error: '"voucherName" and "date" are required',
      });
    }

    const ledgerEntries = (rawEntries || []).map(normaliseLedgerEntry);
    const entryError = validateVoucherEntries(ledgerEntries);
    if (entryError) {
      return res.status(400).json({ success: false, error: entryError });
    }

    const { debitTotal, creditTotal } = calculateTotals(ledgerEntries);
    if (debitTotal !== creditTotal) {
      return res.status(400).json({
        success: false,
        error: `Voucher is not balanced. Debit total ${debitTotal}, credit total ${creditTotal}`,
      });
    }

    const companyName = company || config.tally.companyName;
    const voucherData = {
      voucherType: voucherName,
      date,
      refNumber: reference,
      reference,
      voucherNumber,
      narration,
      partyLedger: partyLedgerName || partyLedger || '',
      ledgerEntries,
    };

    const tally = await tallyService.createVoucher(voucherData, companyName);

    res.status(tally.success ? 201 : 422).json({
      success: tally.success,
      company: companyName,
      voucher: {
        voucherName,
        date,
        reference,
        voucherNumber: voucherNumber || '',
        partyLedger: voucherData.partyLedger,
        ledgerEntries,
      },
      totals: { debitTotal, creditTotal },
      tally,
    });
  } catch (err) {
    logger.error(`[POST /api/vouchers/v2] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { getVouchers, createVoucher, createVoucherV2 };
