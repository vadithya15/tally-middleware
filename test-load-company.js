const tallyService = require('./src/services/tallyService');

async function testWithLoad() {
  try {
    console.log('Loading company first...');
    const loadXml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;

    await tallyService.sendXml(loadXml);
    console.log('Company loaded');

    console.log('Creating test ledger...');
    const result = await tallyService.upsertLedger({
      name: 'Test After Load',
      parent: 'BANK FINANCE'
    }, 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26');
    console.log('Result:', result.success ? 'SUCCESS' : 'FAILED', result.message);

    console.log('Checking existence...');
    const ledgers = await tallyService.getLedgers('KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26');
    const found = ledgers.some(l => l.NAME && typeof l.NAME === 'string' && l.NAME.includes('Test After Load'));
    console.log('Found:', found);

  } catch (error) {
    console.error('Error:', error.message);
  }
}

testWithLoad();