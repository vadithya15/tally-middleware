'use strict';

const axios = require('axios');
const config = require('../config');
const logger = require('../middleware/logger');
const { parseResponse, extractImportStatus, extractCollection } = require('../utils/xmlParser');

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
    logger.debug(`[TallyService] Sending XML:\n${xml}`);
    try {
      const response = await this.client.post('/', xml);
      logger.debug(`[TallyService] Raw response:\n${response.data}`);
      return parseResponse(response.data);
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data || err.message;
      logger.error(`[TallyService] HTTP error (${status}): ${msg}`);
      throw new Error(`Tally request failed: ${msg}`);
    }
  }

  // ─────────────────────────────────────────
  //  Company
  // ─────────────────────────────────────────

  /**
   * List all companies currently open in Tally.
   */
  async getCompanies(details = false) {
    const fetchFields = details
      ? 'Name,MasterId,MailingName,Address1,Address2,Address3,Country,DataFileName,CurrentDate,CurrencySymbol'
      : 'Name';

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
            <FETCH>${fetchFields}</FETCH>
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
      ? `<STATICVARIABLES><SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY></STATICVARIABLES>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Import</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    ${companyTag}
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <LEDGER NAME="${name}" ACTION="Create">
            <NAME>${name}</NAME>
            <PARENT>${parent}</PARENT>
            <OPENINGBALANCE>${openingBalance}</OPENINGBALANCE>
            <CREDITLIMIT>${creditLimitAmount}</CREDITLIMIT>
            <ADDRESS>${address}</ADDRESS>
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
      parent = 'Primary',
      category = '',
      baseUnits = 'Nos',
      openingBalance = 0,
      openingRate = 0,
    } = itemData;

    const companyTag = company
      ? `<STATICVARIABLES><SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY></STATICVARIABLES>`
      : '';

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Import</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    ${companyTag}
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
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
    <ID>Voucher Collection</ID>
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
          <COLLECTION NAME="Voucher Collection" ISMODIFY="No">
            <TYPE>Voucher</TYPE>
            <FETCH>VoucherNumber,Date,VoucherTypeName,PartyLedgerName,Amount,Narration,LedgerEntries</FETCH>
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
   * Create a voucher (Sales, Purchase, Payment, Receipt, Journal, etc.)
   * @param {object} voucherData
   * @param {string} company
   */
  async createVoucher(voucherData, company = '') {
    const {
      voucherType,
      date,           // JS Date or YYYYMMDD string
      refNumber = '',
      narration = '',
      partyLedger,
      ledgerEntries,  // [{ ledger, amount, isDr }]
    } = voucherData;

    // Normalise date
    const tallyDate =
      typeof date === 'string' && /^\d{8}$/.test(date)
        ? date
        : require('../utils/xmlBuilder').toTallyDate(date);

    const companyTag = company
      ? `<STATICVARIABLES><SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY></STATICVARIABLES>`
      : '';

    const entriesXml = ledgerEntries
      .map(
        ({ ledger, amount, isDr = false }) => `
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${ledger}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>${isDr ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
            <AMOUNT>${isDr ? -Math.abs(amount) : Math.abs(amount)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>`
      )
      .join('');

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Import</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    ${companyTag}
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER REMOTEID="${refNumber}" VCHTYPE="${voucherType}" ACTION="Create">
            <DATE>${tallyDate}</DATE>
            <VOUCHERTYPENAME>${voucherType}</VOUCHERTYPENAME>
            <PARTYLEDGERNAME>${partyLedger || ''}</PARTYLEDGERNAME>
            <VOUCHERNUMBER>${refNumber}</VOUCHERNUMBER>
            <NARRATION>${narration}</NARRATION>
            ${entriesXml}
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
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
}

module.exports = new TallyService();
