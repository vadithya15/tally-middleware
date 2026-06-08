const axios = require('axios');
const config = require('./src/config');
const logger = require('./src/middleware/logger');

const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

async function verifyTallyData() {
  try {
    // Load tallyService
    const tallyService = require('./src/services/tallyService');
    
    console.log('\n📊 VERIFYING DATA IN TALLY...\n');
    
    // Check ledgers
    console.log('🔍 Checking Dealer Ledgers...');
    const ledgers = await tallyService.getLedgers(COMPANY);
    const dealerLedgers = ledgers.filter(l => 
      l.NAME && (
        l.NAME.includes('Dealer') || 
        l.NAME.includes('AGRO') || 
        l.NAME.includes('Burripalem')
      )
    );
    
    if (dealerLedgers.length > 0) {
      console.log(`✅ Found ${dealerLedgers.length} dealer ledger(s):`);
      dealerLedgers.forEach(l => {
        console.log(`   - ${l.NAME} (Parent: ${l.PARENT})`);
      });
    } else {
      console.log('❌ No dealer ledgers found');
    }
    
    // Check vouchers
    console.log('\n🔍 Checking Vouchers...');
    const vouchers = await tallyService.getVouchers('20250101', '20260430', '', COMPANY);
    const createdVouchers = vouchers.filter(v => 
      v.VOUCHERNUMBER && (
        v.VOUCHERNUMBER.includes('INV-') || 
        v.VOUCHERNUMBER.includes('PAY-') ||
        v.VOUCHERNUMBER.includes('ORD-')
      )
    );
    
    if (createdVouchers.length > 0) {
      console.log(`✅ Found ${createdVouchers.length} voucher(s):`);
      createdVouchers.forEach(v => {
        console.log(`   - ${v.VOUCHERNUMBER} (Date: ${v.DATE}, Type: ${v.VOUCHERTYPENAME})`);
      });
    } else {
      console.log('❌ No created vouchers found');
      console.log(`   Total vouchers in range: ${vouchers.length}`);
      if (vouchers.length > 0) {
        console.log('   Sample vouchers in Tally:');
        vouchers.slice(0, 5).forEach(v => {
          console.log(`     - ${v.VOUCHERNUMBER || 'N/A'} (${v.DATE})`);
        });
      }
    }
    
    console.log('\n✅ Verification Complete!\n');
    
  } catch (error) {
    console.error('❌ Verification Error:', error.message);
    process.exit(1);
  }
}

verifyTallyData();
