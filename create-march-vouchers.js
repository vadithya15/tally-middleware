const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const API_KEY = 'CHANGE_ME_TO_A_STRONG_SECRET';
const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

const headers = {
  'X-API-Key': API_KEY,
  'Content-Type': 'application/json',
};

async function createMarchVouchers() {
  try {
    console.log('🔄 Creating vouchers for MARCH 2026 (allowed month)...\n');

    const vouchers = [
      {
        voucherType: 'Sales',
        date: '2026-03-15',
        refNumber: 'INV-MAR-001',
        narration: 'Sale to Dealer One Ltd - March 2026',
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
        date: '2026-03-20',
        refNumber: 'INV-MAR-002',
        narration: 'Sale to Dealer Two Corp - March 2026',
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
        date: '2026-03-25',
        refNumber: 'INV-MAR-003',
        narration: 'Sale to Dealer Three Inc - March 2026',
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
        date: '2026-03-28',
        refNumber: 'PAY-MAR-001',
        narration: 'Payment from Dealer One Ltd - March 2026',
        partyLedger: 'Dealer One Ltd',
        ledgerEntries: [
          { ledger: 'Cash', amount: 2000, isDr: true },
          { ledger: 'Dealer One Ltd', amount: 2000, isDr: false },
        ],
      },
      {
        voucherType: 'Sales',
        date: '2026-03-31',
        refNumber: 'ORD-MASTER-MAR-001',
        narration: 'Master Sales Order - March 2026',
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
          console.log(`✅ ${voucher.refNumber} - Created (${voucher.date})`);
        } else {
          console.log(`⚠ ${voucher.refNumber} - ${response.data.message}`);
        }
      } catch (error) {
        console.error(`❌ ${voucher.refNumber} - Error: ${error.response?.data?.error || error.message}`);
      }
    }

    console.log('\n✅ All March 2026 vouchers created successfully!');
    console.log('\n📅 Check Tally Day Book for March 2026 to see all vouchers.');
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

createMarchVouchers();
