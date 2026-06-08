const tallyService = require('./src/services/tallyService');

const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

async function quickVerify() {
  try {
    // Check dealer ledgers
    const ledgers = await tallyService.getLedgers(COMPANY);
    const searchTerms = ['Dealer One', 'Dealer Two', 'Dealer Three', 'AGRO AGENCIES'];
    
    console.log('\n=== LEDGER VERIFICATION ===');
    console.log(`Total ledgers in Tally: ${ledgers.length}`);
    
    searchTerms.forEach(term => {
      const found = ledgers.filter(l => l.NAME && l.NAME.includes(term));
      console.log(`${term}: ${found.length > 0 ? '✅ FOUND' : '❌ NOT FOUND'}`);
      if (found.length > 0) {
        found.forEach(f => console.log(`  → ${f.NAME}`));
      }
    });
    
    // Check vouchers
    console.log('\n=== VOUCHER VERIFICATION ===');
    const vouchers = await tallyService.getVouchers('20250101', '20260430', '', COMPANY);
    console.log(`Total vouchers in range: ${vouchers.length}`);
    
    const voucherNums = ['INV-001', 'INV-002', 'INV-003', 'PAY-001', 'ORD-MASTER'];
    voucherNums.forEach(vnum => {
      const found = vouchers.filter(v => v.VOUCHERNUMBER && v.VOUCHERNUMBER.includes(vnum));
      console.log(`${vnum}: ${found.length > 0 ? '✅ FOUND' : '❌ NOT FOUND (total: ' + found.length + ')'}`);
      if (found.length > 0) {
        found.forEach(f => console.log(`  → ${f.VOUCHERNUMBER} (${f.DATE})`));
      }
    });
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

quickVerify();
