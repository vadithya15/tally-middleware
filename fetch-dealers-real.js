const axios = require('axios');
const fs = require('fs');

const API_KEY = 'CHANGE_ME_TO_A_STRONG_SECRET';
const BASE_URL = 'http://localhost:3000/api';
const COMPANY = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

console.log('Starting dealers fetch script...');

async function fetchDealers() {
  try {
    console.log('Fetching dealers...');
    const response = await axios.get(`${BASE_URL}/dealers?company=${encodeURIComponent(COMPANY)}`, {
      headers: {
        'x-api-key': API_KEY
      },
      timeout: 60000
    });

    console.log(`Fetched ${response.data.count} dealers`);
    fs.writeFileSync('dealers.json', JSON.stringify(response.data, null, 2), 'utf8');
    console.log(`✅ Saved dealers.json with ${response.data.count} records`);
  } catch (error) {
    console.error('❌ Error fetching dealers:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

fetchDealers();