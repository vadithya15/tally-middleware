'use strict';

const { XMLParser } = require('fast-xml-parser');

/**
 * Shared parser options for Tally XML responses.
 * Tally wraps most data inside ENVELOPE > BODY > DATA > COLLECTION|TALLYMESSAGE
 */
const parserOptions = {
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseAttributeValue: true,
  parseTagValue: true,
  trimValues: true,
  // Retain arrays even when only one element present
  isArray: (_name, jpath) => {
    const arrayPaths = [
      'ENVELOPE.BODY.DATA.COLLECTION',
      'ENVELOPE.BODY.DATA.TALLYMESSAGE',
    ];
    return arrayPaths.some((p) => jpath.startsWith(p));
  },
};

const parser = new XMLParser(parserOptions);

/**
 * Parse a Tally XML response string into a plain JS object.
 * @param {string} xml
 * @returns {object}
 */
function parseResponse(xml) {
  return parser.parse(xml);
}

/**
 * Extract the status and description from a Tally LINEERROR / CREATED / ALTERED block.
 * Returns { success, message }
 */
function extractImportStatus(parsed) {
  try {
    const body = parsed?.ENVELOPE?.BODY;

    // Import response path
    const importResult = body?.IMPORTDATA?.IMPORTRESULT;
    if (importResult) {
      const created = importResult.CREATED ?? 0;
      const altered = importResult.ALTERED ?? 0;
      const deleted = importResult.DELETED ?? 0;
      const errors = importResult.ERRORS ?? 0;
      const desc = importResult.LASTMESSAGE ?? '';

      return {
        success: errors === 0,
        created,
        altered,
        deleted,
        errors,
        message: desc,
      };
    }

    // Generic error block
    const lineError = body?.LINEERROR;
    if (lineError) {
      return { success: false, message: lineError };
    }

    return { success: true, message: 'OK' };
  } catch {
    return { success: false, message: 'Could not parse Tally import status' };
  }
}

/**
 * Pull a flat list of objects from a known COLLECTION path.
 * @param {object} parsed  - result of parseResponse()
 * @param {string} tag     - e.g. "LEDGER", "STOCKITEM", "VOUCHER"
 * @returns {Array}
 */
function extractCollection(parsed, tag) {
  try {
    const collection =
      parsed?.ENVELOPE?.BODY?.DATA?.COLLECTION ??
      parsed?.ENVELOPE?.BODY?.DATA?.TALLYMESSAGE;

    if (!collection) return [];

    const flatItems = Array.isArray(collection) ? collection : [collection];
    const results = [];

    for (const block of flatItems) {
      const items = block[tag];
      if (!items) continue;
      if (Array.isArray(items)) {
        results.push(...items);
      } else {
        results.push(items);
      }
    }
    return results;
  } catch {
    return [];
  }
}

module.exports = { parseResponse, extractImportStatus, extractCollection };
