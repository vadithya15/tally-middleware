const fs = require('fs');
const axios = require('axios');

const baseUrl = 'http://localhost:3000/api';
const apiKey = 'CHANGE_ME_TO_A_STRONG_SECRET';
const company = 'KRYSTA CROP SOLUTIONS PVT LTD- FY 25-26';

async function fetchAndSave(endpoint, filename) {
  try {
    const response = await axios.get(`${baseUrl}${endpoint}?company=${encodeURIComponent(company)}`, {
      headers: { 'x-api-key': apiKey },
      timeout: 60000
    });
    fs.writeFileSync(filename, JSON.stringify(response.data, null, 2), 'utf8');
    console.log(`Saved ${filename} with ${response.data.count} records`);
  } catch (error) {
    console.error(`Error fetching ${endpoint}:`, error.message);
  }
}

(async () => {
  await fetchAndSave('/users', 'users.json');
  await fetchAndSave('/dealers', 'dealers.json');
})();
