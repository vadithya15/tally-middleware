'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');
const logger = require('../middleware/logger');

function unwrap(value) {
  if (Array.isArray(value)) return unwrap(value[0]);
  if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, '#text')) {
    return unwrap(value['#text']);
  }
  return value;
}

function textValue(value) {
  const raw = unwrap(value);
  return raw === undefined || raw === null ? '' : String(raw).trim();
}

function numberValue(value) {
  const raw = textValue(value).replace(/,/g, '').replace(/\s*(Dr|Cr)$/i, '');
  const number = Number.parseFloat(raw);
  return Number.isFinite(number) ? number : 0;
}

function balanceDueValue(value) {
  const raw = textValue(value);
  const amount = numberValue(raw);
  if (/\bCr$/i.test(raw)) return 0;
  return amount > 0 ? amount : 0;
}

function normaliseDate(value, fallback) {
  if (!value) return fallback;
  return String(value).replace(/-/g, '');
}

function listValue(value) {
  if (value === undefined || value === null) return [];

  const items = Array.isArray(value) ? value : [value];
  return items
    .map((item) => textValue(item))
    .filter(Boolean);
}

function normaliseDealer(ledger) {
  const name = textValue(ledger.NAME || ledger['@_NAME']);
  const parent = textValue(ledger.PARENT);
  const address = listValue(ledger.ADDRESS);

  return {
    id: name,
    name,
    parent,
    openingBalance: numberValue(ledger.OPENINGBALANCE),
    closingBalance: numberValue(ledger.CLOSINGBALANCE),
    address: address.join(', '),
    addressLines: address,
    email: textValue(ledger.EMAIL),
    phone: textValue(ledger.PHONENUMBER),
  };
}

function collectLedgerEntries(value, entries = []) {
  if (!value || typeof value !== 'object') return entries;

  if (Array.isArray(value)) {
    value.forEach((item) => collectLedgerEntries(item, entries));
    return entries;
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === 'ALLLEDGERENTRIES.LIST' || key === 'LEDGERENTRIES.LIST') {
      entries.push(...(Array.isArray(child) ? child : [child]));
    } else if (child && typeof child === 'object') {
      collectLedgerEntries(child, entries);
    }
  }

  return entries;
}

function voucherTypeOf(voucher) {
  return textValue(voucher.VOUCHERTYPENAME || voucher['@_VCHTYPE']);
}

function partyLedgerOf(voucher) {
  return textValue(voucher.PARTYLEDGERNAME);
}

function salesValueForDealerVoucher(voucher, dealerNames) {
  const partyLedger = partyLedgerOf(voucher).toLowerCase();
  const entries = collectLedgerEntries(voucher);
  let matchedDealerTotal = 0;

  for (const entry of entries) {
    const ledgerName = textValue(entry.LEDGERNAME).toLowerCase();
    if (!dealerNames.has(ledgerName)) continue;

    const amount = Math.abs(numberValue(entry.AMOUNT));
    if (amount > 0) matchedDealerTotal += amount;
  }

  if (matchedDealerTotal > 0) return matchedDealerTotal;

  return dealerNames.has(partyLedger) ? Math.abs(numberValue(voucher.AMOUNT)) : 0;
}

/**
 * GET /api/dealers
 * Query params:
 *   company  (optional)
 */
async function getDealers(req, res, next) {
  try {
    const { company } = req.query;
    logger.info(`[GET /api/dealers] Request: company=${company}`);

    const companyName = company || config.tally.companyName;
    logger.debug(`[GET /api/dealers] Calling tallyService.getDealers(${companyName})`);

    const data = await tallyService.getDealers(companyName);

    logger.info(`[GET /api/dealers] Success - retrieved ${data.length} dealer(s)`);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`[GET /api/dealers] Error: ${err.message}`);
    next(err);
  }
}

/**
 * GET /api/dealers/v2
 * Query params:
 *   company  (optional)
 */
async function getDealersV2(req, res, next) {
  try {
    const { company } = req.query;
    logger.info(`[GET /api/dealers/v2] Request: company=${company}`);

    const companyName = company || config.tally.companyName;
    const dealers = await tallyService.getDealers(companyName);
    const data = dealers.map(normaliseDealer);

    logger.info(`[GET /api/dealers/v2] Success - retrieved ${data.length} dealer(s)`);
    res.json({
      success: true,
      count: data.length,
      dealers: data,
    });
  } catch (err) {
    logger.error(`[GET /api/dealers/v2] Error: ${err.message}`);
    next(err);
  }
}

/**
 * GET /api/dealers/summary
 * Query params:
 *   company   (optional)
 *   fromDate  YYYY-MM-DD or YYYYMMDD (optional, defaults broad)
 *   toDate    YYYY-MM-DD or YYYYMMDD (optional, defaults broad)
 */
async function getDealerSummary(req, res, next) {
  try {
    const { company, fromDate, toDate } = req.query;
    const companyName = company || config.tally.companyName;
    const from = normaliseDate(fromDate, '19000101');
    const to = normaliseDate(toDate, '20991231');

    logger.info(`[GET /api/dealers/summary] Request: company=${companyName}, fromDate=${from}, toDate=${to}`);

    const dealers = await tallyService.getDealers(companyName);
    const normalisedDealers = dealers.map(normaliseDealer);
    const dealerNames = new Set(normalisedDealers.map((dealer) => dealer.name.toLowerCase()).filter(Boolean));
    const pendingDues = dealers.reduce((sum, dealer) => sum + balanceDueValue(dealer.CLOSINGBALANCE), 0);

    const vouchers = await tallyService.getDayBookDetailed(from, to, companyName);
    const salesVouchers = vouchers.filter((voucher) => voucherTypeOf(voucher).toLowerCase() === 'sales');

    let totalSalesValue = 0;
    let dealerSalesVoucherCount = 0;

    for (const voucher of salesVouchers) {
      const salesValue = salesValueForDealerVoucher(voucher, dealerNames);
      if (salesValue > 0) {
        totalSalesValue += salesValue;
        dealerSalesVoucherCount += 1;
      }
    }

    res.json({
      success: true,
      company: companyName,
      fromDate: from,
      toDate: to,
      dealerCount: normalisedDealers.length,
      salesVoucherCount: dealerSalesVoucherCount,
      totalSalesValue: Math.round((totalSalesValue + Number.EPSILON) * 100) / 100,
      pendingDues: Math.round((pendingDues + Number.EPSILON) * 100) / 100,
    });
  } catch (err) {
    logger.error(`[GET /api/dealers/summary] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { getDealers, getDealersV2, getDealerSummary };
