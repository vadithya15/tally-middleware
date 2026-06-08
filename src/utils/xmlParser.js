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

function numberValue(value) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

function textValue(value) {
  if (Array.isArray(value)) return textValue(value[0]);
  if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, '#text')) {
    return textValue(value['#text']);
  }
  return value === undefined || value === null ? '' : String(value);
}

function buildImportStatus(importResult) {
  const created = numberValue(importResult.CREATED);
  const altered = numberValue(importResult.ALTERED);
  const deleted = numberValue(importResult.DELETED);
  const ignored = numberValue(importResult.IGNORED);
  const errors = numberValue(importResult.ERRORS);
  const cancelled = numberValue(importResult.CANCELLED);
  const exceptions = numberValue(importResult.EXCEPTIONS);
  const lineError = textValue(importResult.LINEERROR);
  const desc = textValue(importResult.LASTMESSAGE);
  const message =
    lineError ||
    desc ||
    `${created} created, ${altered} altered, ${errors} errors, ${exceptions} exceptions`;

  return {
    success:
      errors === 0 &&
      exceptions === 0 &&
      cancelled === 0 &&
      ignored === 0 &&
      (created > 0 || altered > 0 || deleted > 0),
    created,
    altered,
    deleted,
    ignored,
    errors,
    cancelled,
    exceptions,
    vchNumber: textValue(importResult.VCHNUMBER),
    message,
  };
}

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

    // Import response paths differ by Tally version and request shape.
    const importResult = body?.DATA?.IMPORTRESULT ?? body?.IMPORTDATA?.IMPORTRESULT;
    if (importResult) {
      return buildImportStatus(importResult);
    }

    // Check for direct IMPORTRESULT (some responses don't have ENVELOPE wrapper)
    const directImportResult = parsed?.IMPORTRESULT;
    if (directImportResult) {
      return buildImportStatus(directImportResult);
    }

    // Generic error block
    const lineError = body?.LINEERROR ?? body?.DATA?.LINEERROR;
    if (lineError) {
      return { success: false, message: textValue(lineError) };
    }

    // Check for direct RESPONSE element (import results)
    const response = parsed?.RESPONSE;
    if (response) {
      return buildImportStatus(response);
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
