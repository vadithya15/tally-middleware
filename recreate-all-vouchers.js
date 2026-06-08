const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const API_KEY = 'CHANGE_ME_TO_A_STRONG_SECRET';
const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

const headers = {
  'X-API-Key': API_KEY,
  'Content-Type': 'application/json',
};

const fs = require('fs');
const dealersData = JSON.parse(fs.readFileSync('dealers.json', 'utf8'));

async function recreateAllVouchers() {
  try {
    console.log('🔄 Recreating all vouchers with FIXED XML structure...\n');
    
    const vouchers = [
      {
        voucherType: 'Sales',
        date: '2026-04-27',
        refNumber: 'INV-001-FIXED',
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
        refNumber: 'INV-002-FIXED',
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
        voucherType: 'Sales',
        date: '2026-04-27',
        refNumber: 'INV-003-FIXED',
        narration: 'Sale to Dealer Three Inc',
        partyLedger: 'Dealer Three Inc',
        ledgerEntries: [
          { ledger: 'Dealer Three Inc', amount: 3540, isDr: true },
          { ledger: 'Sales Account', amount: 3000, isDr: false },
          { ledger: 'CGST', amount: 270, isDr: false },
          { ledger: 'SGST', amount: 270, isDr: false },
        ],
      },
      {
        voucherType: 'Payment',
        date: '2026-04-27',
        refNumber: 'PAY-001-FIXED',
        narration: 'Payment from Dealer One Ltd',
        partyLedger: 'Dealer One Ltd',
        ledgerEntries: [
          { ledger: 'Cash', amount: 2000, isDr: true },
          { ledger: 'Dealer One Ltd', amount: 2000, isDr: false },
        ],
      },
      {
        voucherType: 'Sales',
        date: '2026-03-31',
        refNumber: 'ORD-MASTER-001-FIXED',
        narration: 'Master Sales Order - Crop Solutions',
        partyLedger: 'Dealer One Ltd',
        ledgerEntries: [
          { ledger: 'Dealer One Ltd', amount: 118000, isDr: true },
          { ledger: 'Sales Account', amount: 100000, isDr: false },
          { ledger: 'CGST', amount: 9000, isDr: false },
          { ledger: 'SGST', amount: 9000, isDr: false },
        ],
      },
    ];

    for (const voucher of vouchers) {
      try {
        const response = await axios.post(`${BASE_URL}/api/vouchers`, {
          ...voucher,
          company: COMPANY,
        }, { headers });
        
        if (response.data.success) {
          console.log(`✅ ${voucher.refNumber} - Created`);
        } else {
          console.log(`⚠ ${voucher.refNumber} - ${response.data.message}`);
        }
      } catch (error) {
        console.error(`❌ ${voucher.refNumber} - Error: ${error.response?.data?.error || error.message}`);
      }
    }

    console.log('\n✅ Voucher creation complete!');
    console.log('\nNow check Tally Day Book to see all vouchers.');
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

recreateAllVouchers();
