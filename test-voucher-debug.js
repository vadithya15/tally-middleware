const axios = require('axios');
const config = require('./src/config');
const tallyService = require('./src/services/tallyService');
const logger = require('./src/middleware/logger');

const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

async function testVoucherCreation() {
  const voucherData = {
    voucherType: 'Sales',
    date: '2026-04-27',
    refNumber: 'TEST-VOUCHER-002',
    narration: 'Test voucher for debugging (Fixed XML)',
    partyLedger: 'Dealer One Ltd',
    ledgerEntries: [
      { ledger: 'Dealer One Ltd', amount: 5900, isDr: false },
      { ledger: 'Sales Account', amount: 5000, isDr: true },
      { ledger: 'CGST', amount: 450, isDr: true },
      { ledger: 'SGST', amount: 450, isDr: true },
    ],
  };

  console.log('=== TEST VOUCHER CREATION (Fixed) ===\n');

  try {
    const result = await tallyService.createVoucher(voucherData, COMPANY);
    console.log('Result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testVoucherCreation();
