const axios = require('axios');
const config = require('./src/config');

const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

async function trySimpleVoucher() {
  // Try with minimal fields - just the absolute bare minimum
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Import</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    <STATICVARIABLES>
      <SVCURRENTCOMPANY>${COMPANY}</SVCURRENTCOMPANY>
    </STATICVARIABLES>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Create Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER REMOTEID="TEST-SIMPLE-001" VCHTYPE="Sales" ACTION="Create">
            <DATE>20260427</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>TEST-SIMPLE-001</VOUCHERNUMBER>
            <NARRATION>Simple test</NARRATION>
            <PARTYLEDGERNAME>Dealer One Ltd</PARTYLEDGERNAME>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Dealer One Ltd</LEDGERNAME>
              <ISDEBIT>No</ISDEBIT>
              <AMOUNT>1000</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Sales Account</LEDGERNAME>
              <ISDEBIT>Yes</ISDEBIT>
              <AMOUNT>1000</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;

  console.log('Testing simple voucher XML...\n');

  try {
    const client = axios.create({
      baseURL: config.tally.baseUrl,
      timeout: 10000,
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    });

    const response = await client.post('/', xml);
    console.log('Tally Response:');
    console.log(response.data);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

trySimpleVoucher();
