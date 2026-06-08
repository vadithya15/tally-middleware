'use strict';

/**
 * Tiny XML helper utilities.
 * We intentionally build XML via template strings so this file
 * has zero extra dependencies. All templates stay readable and
 * byte-for-byte match what Tally expects.
 */

/**
 * Wrap an inner XML fragment in the standard Tally ENVELOPE > HEADER + BODY shell.
 * @param {string} bodyXml   - contents of the <BODY> block
 * @param {string} company   - optional: restrict request to a specific company
 * @returns {string} complete XML request
 */
function wrapEnvelope(bodyXml, company = '') {
  const companyTag = company
    ? `<STATICVARIABLES><SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY></STATICVARIABLES>`
    : '';

  return `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    ${companyTag}
    ${bodyXml}
  </BODY>
</ENVELOPE>`;
}

/**
 * Wrap body for an IMPORT (create/alter) request.
 */
function wrapImportEnvelope(bodyXml, company = '') {
  const companyTag = company
    ? `<STATICVARIABLES><SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY></STATICVARIABLES>`
    : '';

  return `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    ${companyTag}
    ${bodyXml}
  </BODY>
</ENVELOPE>`;
}

/**
 * Escape characters that may break Tally XML.
 * @param {string|number} value
 * @returns {string}
 */
function esc(value) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Convert a JS Date (or ISO string) to Tally date format YYYYMMDD.
 * @param {Date|string} date
 * @returns {string}
 */
function toTallyDate(date) {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date.replace(/-/g, '');
  }

  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid date: ${date}`);
  }

  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

module.exports = { wrapEnvelope, wrapImportEnvelope, esc, toTallyDate };
