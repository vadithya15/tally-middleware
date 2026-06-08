'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');
const logger = require('../middleware/logger');

function textValue(value) {
  if (Array.isArray(value)) return textValue(value[0]);
  if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, '#text')) {
    return textValue(value['#text']);
  }
  return value === undefined || value === null ? '' : String(value);
}

function toNumber(value, fieldName) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw Object.assign(new Error(`${fieldName} must be a valid number`), { status: 400 });
  }
  return number;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildLedgerMap(ledgers) {
  const map = new Map();
  for (const ledger of ledgers) {
    const name = textValue(ledger.NAME || ledger['@_NAME']).trim();
    if (name) map.set(name.toLowerCase(), ledger);
  }
  return map;
}

async function refreshLedgerMap(company) {
  return buildLedgerMap(await tallyService.getLedgers(company));
}

async function createLedgerIfMissing({ ledgerMap, ledgerData, company, results }) {
  const key = ledgerData.name.trim().toLowerCase();
  if (ledgerMap.has(key)) {
    results.push({ name: ledgerData.name, action: 'skipped', reason: 'already exists' });
    return;
  }

  const result = await tallyService.upsertLedger(ledgerData, company);

  if (result.success) {
    results.push({ name: ledgerData.name, action: 'created', result });
    ledgerMap.set(key, ledgerData);
    return;
  }

  if ((result.errors ?? 0) === 0) {
    const refreshedMap = await refreshLedgerMap(company);
    if (refreshedMap.has(key)) {
      results.push({
        name: ledgerData.name,
        action: 'verified',
        reason: 'Tally returned no create/alter count, but ledger exists',
        result,
      });
      ledgerMap.set(key, refreshedMap.get(key));
      return;
    }
  }

  results.push({ name: ledgerData.name, action: 'failed', result });
  if (!result.success) {
    throw Object.assign(new Error(`Failed to create ledger "${ledgerData.name}": ${result.message}`), {
      status: 422,
    });
  }
}

/**
 * POST /api/orders/dealer-sales
 *
 * Creates missing ledgers and then creates a balanced sales voucher for a dealer order.
 */
async function createDealerSalesOrder(req, res, next) {
  try {
    const {
      company,
      dealer,
      date,
      orderNumber,
      refNumber,
      narration,
      voucherType = 'Sales',
      salesLedger = 'Sales Account',
      salesLedgerParent = config.tally.salesLedgerParent,
      cgstLedger = 'CGST',
      sgstLedger = 'SGST',
      gstLedgerParent = config.tally.gstLedgerParent,
      taxableAmount,
      cgstAmount = 0,
      sgstAmount = 0,
      totalAmount,
      paidAmount = 0,
      paymentLedger = 'Cash',
      paymentLedgerParent = 'Cash-in-hand',
      receiptVoucherType = 'Receipt',
      receiptRefNumber,
      receiptNarration,
      createMissingLedgers = true,
    } = req.body;

    const dealerName = typeof dealer === 'string' ? dealer : dealer?.name;
    const voucherNumber = refNumber || orderNumber;
    const companyName = company || config.tally.companyName;

    logger.info(
      `[POST /api/orders/dealer-sales] Request - dealer=${dealerName}, voucherNumber=${voucherNumber}, company=${companyName}`
    );

    if (!dealerName || !date || !voucherNumber) {
      return res.status(400).json({
        success: false,
        error: '"dealer.name" or "dealer", "date", and "orderNumber" or "refNumber" are required',
      });
    }

    const taxable = roundMoney(toNumber(taxableAmount, 'taxableAmount'));
    const cgst = roundMoney(toNumber(cgstAmount, 'cgstAmount'));
    const sgst = roundMoney(toNumber(sgstAmount, 'sgstAmount'));
    const computedTotal = roundMoney(taxable + cgst + sgst);
    const total = totalAmount === undefined ? computedTotal : roundMoney(toNumber(totalAmount, 'totalAmount'));
    const paid = roundMoney(toNumber(paidAmount, 'paidAmount'));

    if (total !== computedTotal) {
      return res.status(400).json({
        success: false,
        error: `totalAmount (${total}) must equal taxableAmount + cgstAmount + sgstAmount (${computedTotal})`,
      });
    }

    if (paid < 0 || paid > total) {
      return res.status(400).json({
        success: false,
        error: `paidAmount (${paid}) must be between 0 and totalAmount (${total})`,
      });
    }

    const ledgerResults = [];

    if (createMissingLedgers) {
      const ledgerMap = await refreshLedgerMap(companyName);

      await createLedgerIfMissing({
        ledgerMap,
        company: companyName,
        results: ledgerResults,
        ledgerData: {
          name: dealerName,
          parent: dealer?.parent || 'Sundry Debtors',
          openingBalance: dealer?.openingBalance || 0,
          creditLimitAmount: dealer?.creditLimitAmount || 0,
          address: dealer?.address || '',
        },
      });

      await createLedgerIfMissing({
        ledgerMap,
        company: companyName,
        results: ledgerResults,
        ledgerData: { name: salesLedger, parent: salesLedgerParent },
      });

      if (cgst > 0) {
        await createLedgerIfMissing({
          ledgerMap,
          company: companyName,
          results: ledgerResults,
          ledgerData: { name: cgstLedger, parent: gstLedgerParent },
        });
      }

      if (sgst > 0) {
        await createLedgerIfMissing({
          ledgerMap,
          company: companyName,
          results: ledgerResults,
          ledgerData: { name: sgstLedger, parent: gstLedgerParent },
        });
      }

      if (paid > 0) {
        await createLedgerIfMissing({
          ledgerMap,
          company: companyName,
          results: ledgerResults,
          ledgerData: { name: paymentLedger, parent: paymentLedgerParent },
        });
      }
    }

    const ledgerEntries = [
      { ledger: dealerName, amount: total, isDr: true },
      { ledger: salesLedger, amount: taxable, isDr: false },
    ];

    if (cgst > 0) ledgerEntries.push({ ledger: cgstLedger, amount: cgst, isDr: false });
    if (sgst > 0) ledgerEntries.push({ ledger: sgstLedger, amount: sgst, isDr: false });

    const debitTotal = roundMoney(ledgerEntries.filter((entry) => entry.isDr).reduce((sum, entry) => sum + entry.amount, 0));
    const creditTotal = roundMoney(ledgerEntries.filter((entry) => !entry.isDr).reduce((sum, entry) => sum + entry.amount, 0));

    if (debitTotal !== creditTotal) {
      return res.status(400).json({
        success: false,
        error: `Voucher is not balanced. Debit total ${debitTotal}, credit total ${creditTotal}`,
      });
    }

    const voucher = {
      voucherType,
      date,
      refNumber: voucherNumber,
      reference: voucherNumber,
      narration: narration || `Dealer order ${voucherNumber} - ${dealerName}`,
      partyLedger: dealerName,
      ledgerEntries,
    };

    const voucherResult = await tallyService.createVoucher(voucher, companyName);
    let receipt = null;
    let receiptResult = null;

    if (voucherResult.success && paid > 0) {
      const receiptNumber = receiptRefNumber || `${voucherNumber}-RCPT`;
      receipt = {
        voucherType: receiptVoucherType,
        date,
        refNumber: receiptNumber,
        reference: receiptNumber,
        narration: receiptNarration || `Receipt ${receiptNumber} - ${dealerName}`,
        partyLedger: dealerName,
        ledgerEntries: [
          { ledger: paymentLedger, amount: paid, isDr: true },
          { ledger: dealerName, amount: paid, isDr: false },
        ],
      };

      receiptResult = await tallyService.createVoucher(receipt, companyName);
    }

    const success = voucherResult.success && (!receiptResult || receiptResult.success);
    const amountReceivable = roundMoney(total - paid);

    res.status(success ? 201 : 422).json({
      success,
      company: companyName,
      dealer: dealerName,
      voucher,
      receipt,
      totals: {
        debitTotal,
        creditTotal,
        taxableAmount: taxable,
        cgstAmount: cgst,
        sgstAmount: sgst,
        totalAmount: total,
        paidAmount: paid,
        amountReceivable,
      },
      ledgers: ledgerResults,
      tally: voucherResult,
      receiptTally: receiptResult,
    });
  } catch (err) {
    logger.error(`[POST /api/orders/dealer-sales] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { createDealerSalesOrder };
