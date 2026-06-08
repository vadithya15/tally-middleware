const fs = require('fs');
const service = require('./src/services/tallyService');

const company = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';
const ranges = [
  ['20250401','20250430'],
  ['20250501','20250531'],
  ['20250601','20250630'],
  ['20250701','20250731'],
  ['20250801','20250831'],
  ['20250901','20250930'],
  ['20251001','20251031'],
  ['20251101','20251130'],
  ['20251201','20251231'],
  ['20260101','20260131'],
  ['20260201','20260228'],
  ['20260301','20260331'],
];

(async () => {
  const all = [];

  for (const [from, to] of ranges) {
    process.stdout.write(`Fetching ${from}-${to}... `);
    try {
      const data = await service.getVouchers(from, to, '', company);
      process.stdout.write(`got ${data.length}\n`);
      all.push(...data);
    } catch (e) {
      console.error(`FAILED ${from}-${to}: ${e.message}`);
      process.exit(1);
    }
  }

  fs.writeFileSync('daybook-fy25-26.json', JSON.stringify(all, null, 2), 'utf8');
  console.log(`WROTE daybook-fy25-26.json (${all.length} vouchers)`);
})();
