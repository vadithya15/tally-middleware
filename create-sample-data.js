const axios = require('axios');
const fs = require('fs');

const BASE_URL = 'http://localhost:3000';
const API_KEY = 'CHANGE_ME_TO_A_STRONG_SECRET';
const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

const headers = {
  'X-API-Key': API_KEY,
  'Content-Type': 'application/json',
};

// Load dealers data
const dealersData = JSON.parse(fs.readFileSync('dealers.json', 'utf8'));

async function createLedger(ledgerData) {
  try {
    const response = await axios.post(`${BASE_URL}/api/ledgers`, {
      ...ledgerData,
      company: COMPANY,
    }, { headers });
    console.log(`✅ Created ledger: ${ledgerData.name}`);
    return response.data;
  } catch (error) {
    console.error(`❌ Failed to create ledger ${ledgerData.name}:`, error.response?.data || error.message);
    throw error;
  }
}

async function createVoucher(voucherData) {
  try {
    const response = await axios.post(`${BASE_URL}/api/vouchers`, {
      ...voucherData,
      company: COMPANY,
    }, { headers });
    console.log(`✅ Created voucher: ${voucherData.refNumber}`);
    return response.data;
  } catch (error) {
    console.error(`❌ Failed to create voucher ${voucherData.refNumber}:`, error.response?.data || error.message);
    throw error;
  }
}

async function main() {
  try {
    // Create dealer ledgers
    console.log('Creating dealer ledgers...');
    for (const dealer of dealersData.data) {
      await createLedger({
        name: dealer.NAME,
        parent: dealer.PARENT,
        openingBalance: dealer.OPENINGBALANCE,
        address: dealer.ADDRESS,
      });
    }

    // Create standard ledgers
    console.log('Creating standard ledgers...');
    const standardLedgers = [
      { name: 'Sales Account', parent: 'Sales Accounts' },
      { name: 'CGST', parent: 'Duties & Taxes' },
      { name: 'SGST', parent: 'Duties & Taxes' },
      { name: 'Cash', parent: 'Cash-in-hand' },
    ];

    for (const ledger of standardLedgers) {
      await createLedger(ledger);
    }

    // Create sample vouchers
    console.log('Creating sample vouchers...');
    const vouchers = [
      {
        voucherType: 'Sales',
        date: '2026-04-27',
        refNumber: 'INV-001',
        narration: 'Sale to Dealer One Ltd',
        partyLedger: 'Dealer One Ltd',
        ledgerEntries: [
          { ledger: 'Dealer One Ltd', amount: 5900, isDr: true },
          { ledger: 'Sales Account', amount: 5000, isDr: false },
          { ledger: 'CGST', amount: 450, isDr: false },
          { ledger: 'SGST', amount: 450, isDr: false },
        ],
      },
      {
        voucherType: 'Sales',
        date: '2026-04-27',
        refNumber: 'INV-002',
        narration: 'Sale to Dealer Two Corp',
        partyLedger: 'Dealer Two Corp',
        ledgerEntries: [
          { ledger: 'Dealer Two Corp', amount: 8850, isDr: true },
          { ledger: 'Sales Account', amount: 7500, isDr: false },
          { ledger: 'CGST', amount: 675, isDr: false },
          { ledger: 'SGST', amount: 675, isDr: false },
        ],
      },
      {
        voucherType: 'Payment',
        date: '2026-04-27',
        refNumber: 'PAY-001',
        narration: 'Payment from Dealer One Ltd',
        partyLedger: 'Dealer One Ltd',
        ledgerEntries: [
          { ledger: 'Cash', amount: 2000, isDr: true },
          { ledger: 'Dealer One Ltd', amount: 2000, isDr: false },
        ],
      },
    ];

    for (const voucher of vouchers) {
      await createVoucher(voucher);
    }

    console.log('🎉 All ledgers and vouchers created successfully!');
  } catch (error) {
    console.error('Script failed:', error.message);
    process.exit(1);
  }
}

main();
