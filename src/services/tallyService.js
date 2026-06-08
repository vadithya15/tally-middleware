'use strict';

const axios = require('axios');
const config = require('../config');
const logger = require('../middleware/logger');
const { parseResponse, extractImportStatus, extractCollection } = require('../utils/xmlParser');
const { esc, toTallyDate } = require('../utils/xmlBuilder');

/**
 * Low-level service for communicating with Tally's local HTTP XML API.
 *
 * All public methods either:
 *   – return a plain JS array / object (for GET-style queries), or
 *   – return { success, message, ... } (for POST-style imports).
 */
class TallyService {
  constructor() {
    this.client = axios.create({
      baseURL: config.tally.baseUrl,
      timeout: config.tally.timeoutMs,
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
      },
    });
  }

  // ─────────────────────────────────────────
  //  Core HTTP helper
  // ─────────────────────────────────────────

  /**
   * Send raw XML to Tally and return the parsed response object.
   * @param {string} xml
   * @returns {Promise<object>}
   */
  async sendXml(xml) {
    logger.info('[TallyService] Sending XML request to Tally');
    logger.info(`[TallyService] Request XML:\n${xml}`);

    try {
      const response = await this.client.post('/', xml);
      logger.info(`[TallyService] Received response from Tally (status ${response.status})`);
      logger.info(`[TallyService] Raw response XML:\n${response.data}`);
      return parseResponse(response.data);
    } catch (err) {
      const status = err.response?.status;
      const body = err.response?.data;
      logger.error(`[TallyService] HTTP error (${status}): ${err.message}`);
      if (body) {
        logger.error(`[TallyService] Tally response body:\n${body}`);
      }
      logger.error(`[TallyService] Request XML that caused the error:\n${xml}`);
      throw new Error(`Tally request failed: ${body || err.message}`);
    }
  }

  // ─────────────────────────────────────────
  //  Company
  // ─────────────────────────────────────────

  /**
   * List all companies currently open in Tally.
   */
  async getCompanies() {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>List of Companies</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="List of Companies" ISMODIFY="No">
            <TYPE>Company</TYPE>
            <FETCH>Name</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractCollection(parsed, 'COMPANY');
  }

  // ─────────────────────────────────────────
  //  Ledgers
  // ─────────────────────────────────────────

  /**
   * Get all ledgers (optionally scoped to a company).
   * @param {string} company
   */
  async getLedgers(company = '') {
    const companyTag = company
      ? `<SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>List of Ledgers</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        ${companyTag}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="List of Ledgers" ISMODIFY="No">
            <TYPE>Ledger</TYPE>
            <FETCH>Name,Parent,OpeningBalance,ClosingBalance,IsBillWiseOn,CostCentresOn,Address</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractCollection(parsed, 'LEDGER');
  }

  /**
   * Create or alter a ledger via Tally IMPORT.
   * @param {object} ledgerData
   * @param {string} company
   */
  async upsertLedger(ledgerData, company = '') {
    const { name, parent, openingBalance = 0, creditLimitAmount = 0, address = '' } = ledgerData;
    const companyTag = company
      ? `<STATICVARIABLES>
          <SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>
        </STATICVARIABLES>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
        ${companyTag}
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <LEDGER NAME="${esc(name)}" ACTION="Create">
            <NAME>${esc(name)}</NAME>
            <PARENT>${esc(parent)}</PARENT>
            <OPENINGBALANCE>${openingBalance}</OPENINGBALANCE>
            <CREDITLIMIT>${creditLimitAmount}</CREDITLIMIT>
            <ADDRESS>${esc(address)}</ADDRESS>
            <ISBILLWISEON>Yes</ISBILLWISEON>
          </LEDGER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractImportStatus(parsed);
  }

  // ─────────────────────────────────────────
  //  Stock Items
  // ─────────────────────────────────────────

  /**
   * Get all stock items.
   * @param {string} company
   */
  async getStockItems(company = '') {
    const companyTag = company
      ? `<SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>List of Stock Items</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        ${companyTag}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="List of Stock Items" ISMODIFY="No">
            <TYPE>Stock Item</TYPE>
            <FETCH>Name,Parent,Category,BaseUnits,OpeningBalance,OpeningRate,OpeningValue,ClosingBalance,ClosingRate,ClosingValue</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractCollection(parsed, 'STOCKITEM');
  }

  /**
   * Create / alter a stock item.
   * @param {object} itemData
   * @param {string} company
   */
  async upsertStockItem(itemData, company = '') {
    const {
      name,
      parent = '',
      category = '',
      baseUnits = 'Nos',
      openingBalance = 0,
      openingRate = 0,
    } = itemData;

    const companyTag = company
      ? `<STATICVARIABLES>
          <SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>
        </STATICVARIABLES>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
        ${companyTag}
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <STOCKITEM NAME="${name}" ACTION="Create">
            <NAME>${name}</NAME>
            <PARENT>${parent}</PARENT>
            <CATEGORY>${category}</CATEGORY>
            <BASEUNITS>${baseUnits}</BASEUNITS>
            <OPENINGBALANCE>${openingBalance}</OPENINGBALANCE>
            <OPENINGRATE>${openingRate}</OPENINGRATE>
            <OPENINGVALUE>${openingBalance * openingRate}</OPENINGVALUE>
          </STOCKITEM>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractImportStatus(parsed);
  }

  // ─────────────────────────────────────────
  //  Vouchers
  // ─────────────────────────────────────────

  /**
   * Get vouchers within a date range.
   * @param {string} fromDate  YYYYMMDD
   * @param {string} toDate    YYYYMMDD
   * @param {string} voucherType  e.g. "Sales", "Purchase", "Payment", "Receipt"
   * @param {string} company
   */
  async getVouchers(fromDate, toDate, voucherType = '', company = '') {
    const companyTag = company
      ? `<SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>`
      : '';
    const typeFilter = voucherType
      ? `<FILTERS>FilterByVoucherType</FILTERS>
         <COMPUTEDFIELDS>VoucherType</COMPUTEDFIELDS>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>All Vouchers</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        <SVFROMDATE>${fromDate}</SVFROMDATE>
        <SVTODATE>${toDate}</SVTODATE>
        ${companyTag}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="All Vouchers" ISMODIFY="No">
            <TYPE>Voucher</TYPE>
            <FETCH>VoucherNumber,Date,VoucherTypeName</FETCH>
            ${typeFilter}
          </COLLECTION>
          ${voucherType ? `<SYSTEM TYPE="Formulae" NAME="FilterByVoucherType">$VoucherTypeName = "${voucherType}"</SYSTEM>` : ''}
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractCollection(parsed, 'VOUCHER');
  }

  /**
   * Get the Day Book for a company within a date range.
   * Day Book is represented as all vouchers in the requested period.
   * @param {string} fromDate  YYYYMMDD
   * @param {string} toDate    YYYYMMDD
   * @param {string} company
   */
  async getDayBook(fromDate, toDate, company = '') {
    return this.getVouchers(fromDate, toDate, '', company);
  }

  /**
   * Get Day Book vouchers with ledger entries needed for debit/credit totals.
   * @param {string} fromDate  YYYYMMDD
   * @param {string} toDate    YYYYMMDD
   * @param {string} company
   */
  async getDayBookDetailed(fromDate, toDate, company = '') {
    const companyTag = company
      ? `<SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>Day Book Detailed</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        <SVFROMDATE>${fromDate}</SVFROMDATE>
        <SVTODATE>${toDate}</SVTODATE>
        ${companyTag}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="Day Book Detailed" ISMODIFY="No">
            <TYPE>Voucher</TYPE>
            <FETCH>Date,VoucherNumber,VoucherTypeName,PartyLedgerName,Narration,AllLedgerEntries.LedgerName,AllLedgerEntries.Amount,AllLedgerEntries.IsDeemedPositive</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractCollection(parsed, 'VOUCHER');
  }

  /**
   * Summarise debit and credit totals from detailed Day Book vouchers.
   * Prefer explicit side markers, then fall back to signed AMOUNT:
   * positive = debit, negative = credit.
   */
  async getDayBookTotals(fromDate, toDate, company = '') {
    const vouchers = await this.getDayBookDetailed(fromDate, toDate, company);
    return summarizeDebitCredit(vouchers, { fromDate, toDate, company });
  }

  /**
   * Create a voucher (Sales, Purchase, Payment, Receipt, Journal, etc.)
   * @param {object} voucherData
   * @param {string} company
   */
  async createVoucher(voucherData, company = '') {
    const {
      voucherType,
      date,           // JS Date or YYYYMMDD string
      refNumber = '',
      voucherNumber,
      reference = refNumber,
      narration = '',
      partyLedger,
      ledgerEntries,  // [{ ledger, amount, isDr }]
    } = voucherData;

    // Normalise date
    const tallyDate =
      typeof date === 'string' && /^\d{8}$/.test(date)
        ? date
        : toTallyDate(date);

    const companyTag = company
      ? `<SVCURRENTCOMPANY>${esc(company)}</SVCURRENTCOMPANY>`
      : '';

    const partyLedgerKey = String(partyLedger || '').trim().toLowerCase();
    const explicitVoucherNumber = voucherNumber === undefined ? '' : voucherNumber;
    const voucherNumberXml = explicitVoucherNumber
      ? `<VOUCHERNUMBER>${esc(explicitVoucherNumber)}</VOUCHERNUMBER>`
      : '';
    const referenceXml = reference ? `<REFERENCE>${esc(reference)}</REFERENCE>` : '';

    const entriesXml = ledgerEntries
      .map(
        ({ ledger, amount, isDr = false }) => {
          const isPartyLedger = String(ledger || '').trim().toLowerCase() === partyLedgerKey;
          const isDeemedPositive = isDr ? 'Yes' : 'No';
          const signedAmount = isDr ? -Math.abs(amount) : Math.abs(amount);
          return `
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${esc(ledger)}</LEDGERNAME>
              <ISDEBIT>${isDr ? 'Yes' : 'No'}</ISDEBIT>
              <ISDEEMEDPOSITIVE>${isDeemedPositive}</ISDEEMEDPOSITIVE>
              <ISPARTYLEDGER>${isPartyLedger ? 'Yes' : 'No'}</ISPARTYLEDGER>
              <ISLASTDEEMEDPOSITIVE>${isDeemedPositive}</ISLASTDEEMEDPOSITIVE>
              <AMOUNT>${signedAmount}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`;
        }
      )
      .join('');

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Import</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>Vouchers</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        ${companyTag}
      </STATICVARIABLES>
    </DESC>
    <DATA>
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER DATE="${tallyDate}" VCHTYPE="${esc(voucherType)}" ACTION="Create" OBJVIEW="Accounting Voucher View">
          <DATE>${tallyDate}</DATE>
          <EFFECTIVEDATE>${tallyDate}</EFFECTIVEDATE>
          <VOUCHERTYPENAME>${esc(voucherType)}</VOUCHERTYPENAME>
          ${voucherNumberXml}
          ${referenceXml}
          <NARRATION>${esc(narration)}</NARRATION>
          <PARTYLEDGERNAME>${esc(partyLedger || '')}</PARTYLEDGERNAME>
          <PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>
          <ISINVOICE>No</ISINVOICE>
          <VOUCHERNUMBERSERIES>Default</VOUCHERNUMBERSERIES>
          ${entriesXml}
        </VOUCHER>
      </TALLYMESSAGE>
    </DATA>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractImportStatus(parsed);
  }

  // ─────────────────────────────────────────
  //  Health / Ping
  // ─────────────────────────────────────────

  /**
   * Check if Tally is reachable.
   * @returns {Promise<{reachable: boolean, message: string}>}
   */
  async ping() {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Function</TYPE>
    <ID>$$VersionNo</ID>
  </HEADER>
</ENVELOPE>`;
    try {
      await this.sendXml(xml);
      return { reachable: true, message: 'Tally is reachable' };
    } catch (err) {
      return { reachable: false, message: err.message };
    }
  }

  // ─────────────────────────────────────────
  //  Users
  // ─────────────────────────────────────────

  /**
   * Get all users (sales officers).
   * @param {string} company
   */
  async getUsers(company = '') {
    const companyTag = company
      ? `<SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>List of Users</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        ${companyTag}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="List of Users" ISMODIFY="No">
            <TYPE>User</TYPE>
            <FETCH>Name,Email,PhoneNumber,Address</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractCollection(parsed, 'USER');
  }

  // ─────────────────────────────────────────
  //  Dealers
  // ─────────────────────────────────────────

  /**
   * Get all dealers (ledgers under Sundry Debtors).
   * @param {string} company
   */
  async getDealers(company = '') {
    const companyTag = company
      ? `<SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>List of Dealers</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        ${companyTag}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="List of Dealers" ISMODIFY="No">
            <TYPE>Ledger</TYPE>
            <FILTERS>IsDealer</FILTERS>
            <FETCH>Name,Parent,OpeningBalance,ClosingBalance,Address,Email,PhoneNumber</FETCH>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsDealer">$Parent = "Sundry Debtors"</SYSTEM>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
    const parsed = await this.sendXml(xml);
    return extractCollection(parsed, 'LEDGER');
  }
}

function asArray(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function unwrap(value) {
  if (Array.isArray(value)) return unwrap(value[0]);
  if (value && typeof value === 'object') {
    if (Object.prototype.hasOwnProperty.call(value, '#text')) return unwrap(value['#text']);
    if (Object.prototype.hasOwnProperty.call(value, '_text')) return unwrap(value._text);
  }
  return value;
}

function parseAmount(value) {
  const raw = unwrap(value);
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number') return raw;

  const normalised = String(raw)
    .replace(/,/g, '')
    .replace(/\s*(Dr|Cr)$/i, '')
    .trim();

  const amount = Number.parseFloat(normalised);
  return Number.isFinite(amount) ? amount : null;
}

function readText(value) {
  const raw = unwrap(value);
  return raw === undefined || raw === null ? '' : String(raw);
}

function collectLedgerEntries(value, entries = []) {
  if (!value || typeof value !== 'object') return entries;

  if (Array.isArray(value)) {
    value.forEach((item) => collectLedgerEntries(item, entries));
    return entries;
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === 'ALLLEDGERENTRIES.LIST' || key === 'LEDGERENTRIES.LIST') {
      entries.push(...asArray(child));
    } else if (child && typeof child === 'object') {
      collectLedgerEntries(child, entries);
    }
  }

  return entries;
}

function getEntrySide(entry, amount) {
  const isDebit = readText(entry.ISDEBIT).toLowerCase();
  if (isDebit === 'yes') return 'debit';
  if (isDebit === 'no') return 'credit';

  const isDeemedPositive = readText(entry.ISDEEMEDPOSITIVE).toLowerCase();
  if (isDeemedPositive === 'yes') return 'credit';
  if (isDeemedPositive === 'no') return 'debit';

  if (amount > 0) return 'debit';
  if (amount < 0) return 'credit';

  return 'unknown';
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function summarizeDebitCredit(vouchers, meta) {
  const summary = {
    success: true,
    company: meta.company || '',
    fromDate: meta.fromDate,
    toDate: meta.toDate,
    voucherCount: vouchers.length,
    entryCount: 0,
    debitTotal: 0,
    creditTotal: 0,
    netDifference: 0,
    byVoucherType: {},
    skippedEntries: [],
  };

  for (const voucher of vouchers) {
    const voucherType = readText(voucher.VOUCHERTYPENAME || voucher['@_VCHTYPE']) || 'Unknown';
    const voucherNumber = readText(voucher.VOUCHERNUMBER);
    const entries = collectLedgerEntries(voucher);

    if (!summary.byVoucherType[voucherType]) {
      summary.byVoucherType[voucherType] = {
        voucherCount: 0,
        entryCount: 0,
        debitTotal: 0,
        creditTotal: 0,
      };
    }

    summary.byVoucherType[voucherType].voucherCount += 1;

    for (const entry of entries) {
      const amount = parseAmount(entry.AMOUNT);
      if (amount === null) {
        summary.skippedEntries.push({
          voucherNumber,
          voucherType,
          ledger: readText(entry.LEDGERNAME),
          reason: 'Missing or non-numeric AMOUNT',
        });
        continue;
      }

      const side = getEntrySide(entry, amount);
      const absoluteAmount = Math.abs(amount);

      if (side === 'debit') {
        summary.debitTotal += absoluteAmount;
        summary.byVoucherType[voucherType].debitTotal += absoluteAmount;
      } else if (side === 'credit') {
        summary.creditTotal += absoluteAmount;
        summary.byVoucherType[voucherType].creditTotal += absoluteAmount;
      } else {
        summary.skippedEntries.push({
          voucherNumber,
          voucherType,
          ledger: readText(entry.LEDGERNAME),
          amount,
          reason: 'Could not determine debit/credit side',
        });
        continue;
      }

      summary.entryCount += 1;
      summary.byVoucherType[voucherType].entryCount += 1;
    }
  }

  summary.debitTotal = roundMoney(summary.debitTotal);
  summary.creditTotal = roundMoney(summary.creditTotal);
  summary.netDifference = roundMoney(summary.debitTotal - summary.creditTotal);

  for (const totals of Object.values(summary.byVoucherType)) {
    totals.debitTotal = roundMoney(totals.debitTotal);
    totals.creditTotal = roundMoney(totals.creditTotal);
    totals.netDifference = roundMoney(totals.debitTotal - totals.creditTotal);
  }

  return summary;
}

module.exports = new TallyService();
