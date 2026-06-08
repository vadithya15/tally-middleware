'use strict';

require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,

  tally: {
    host: process.env.TALLY_HOST || 'http://localhost',
    port: parseInt(process.env.TALLY_PORT, 10) || 9000,
    timeoutMs: parseInt(process.env.TALLY_TIMEOUT_MS, 10) || 60000,
    companyName: process.env.TALLY_COMPANY_NAME || '',
    salesLedgerParent: process.env.TALLY_SALES_LEDGER_PARENT || 'Sales Accounts',
    gstLedgerParent: process.env.TALLY_GST_LEDGER_PARENT || 'Duties & Taxes',
    get baseUrl() {
      return `${this.host}:${this.port}`;
    },
  },

  auth: {
    apiKey: process.env.API_KEY || '',
  },

  cors: {
    origins: (process.env.CORS_ORIGINS || '*')
      .split(',')
      .map((o) => o.trim()),
  },

  log: {
    level: process.env.LOG_LEVEL || 'info',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60_000,
    max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
  },
};

module.exports = config;
