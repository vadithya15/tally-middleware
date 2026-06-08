# Tally Middleware

A lightweight Node.js / Express service that acts as a **REST ↔ Tally XML** bridge.

```
Your App (AWS / Local)
        ↓  REST + JSON  (X-API-Key)
Tally Middleware  ←── runs on the same VM as Tally
        ↓  HTTP XML
Tally ERP 9 / TallyPrime  (localhost:9000)
```

---

## Prerequisites

| Requirement | Details |
|---|---|
| Node.js | ≥ 18 LTS |
| Tally ERP 9 / TallyPrime | Running and listening on `localhost:9000` |
| Tally HTTP Server | **Gateway → Enable TallyServer** must be checked inside Tally |

---

## Setup

```bash
# 1. Clone / copy to the Tally VM
cd tally-middleware

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Open .env and set API_KEY, TALLY_COMPANY_NAME, PORT, etc.

# 4. Start (production)
npm start

# 4a. Start (development with auto-reload)
npm run dev
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port this middleware listens on |
| `TALLY_HOST` | `http://localhost` | Tally host (keep as localhost on the VM) |
| `TALLY_PORT` | `9000` | Tally XML server port |
| `TALLY_TIMEOUT_MS` | `15000` | Request timeout to Tally in ms |
| `TALLY_COMPANY_NAME` | *(empty)* | Default company name (leave blank = active company) |
| `API_KEY` | *(empty)* | Shared secret sent in `X-API-Key` header. Empty = auth disabled |
| `CORS_ORIGINS` | `*` | Comma-separated allowed origins |
| `LOG_LEVEL` | `info` | `error | warn | info | http | debug` |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate-limit window (ms) |
| `RATE_LIMIT_MAX` | `100` | Max requests per window per IP |

---

## API Reference

All protected routes require the header:
```
X-API-Key: <your-api-key>
```

For company-specific requests you can also override the target company with:
- `X-Tally-Company: <company-name>` header
- `company` query parameter
- `company` field in POST body

### Health / Diagnostics

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/health` | Middleware health (no auth required) |
| `GET` | `/api/tally/ping` | Check Tally reachability |

### Companies

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/companies` | List all companies currently available in Tally |

You can fetch basic company names or detailed company information with query params:

- `/api/companies` → returns company names
- `/api/companies?details=true` → returns expanded company metadata fields

### Ledgers

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/ledgers` | List all ledgers |
| `POST` | `/api/ledgers` | Create / alter a ledger |

**GET** query params: `company` (optional)

**POST** body:
```json
{
  "name": "ABC Traders",
  "parent": "Sundry Debtors",
  "openingBalance": 5000,
  "creditLimitAmount": 10000,
  "address": "123 Main St",
  "company": "MyCompany"
}
```

### Stock Items

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/stock` | List all stock items |
| `POST` | `/api/stock` | Create / alter a stock item |

**GET** query params: `company` (optional)

**POST** body:
```json
{
  "name": "Widget A",
  "parent": "All Items",
  "category": "Components",
  "baseUnits": "Nos",
  "openingBalance": 100,
  "openingRate": 25.50,
  "company": "MyCompany"
}
```

### Vouchers

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/vouchers` | Query vouchers by date range |
| `POST` | `/api/vouchers` | Create a new voucher |

**GET** query params:

| Param | Required | Example |
|---|---|---|
| `fromDate` | Yes | `2026-04-01` or `20260401` |
| `toDate` | Yes | `2026-04-30` or `20260430` |
| `voucherType` | No | `Sales`, `Purchase`, `Payment`, `Receipt`, `Journal` |
| `company` | No | `MyCompany` |

**POST** body (Sales invoice example):
```json
{
  "voucherType": "Sales",
  "date": "2026-04-07",
  "refNumber": "INV-001",
  "narration": "Sale of goods",
  "partyLedger": "ABC Traders",
  "ledgerEntries": [
    { "ledger": "ABC Traders",   "amount": 5900, "isDr": false },
    { "ledger": "Sales Account", "amount": 5000, "isDr": true  },
    { "ledger": "CGST @9%",      "amount":  450, "isDr": true  },
    { "ledger": "SGST @9%",      "amount":  450, "isDr": true  }
  ],
  "company": "MyCompany"
}
```

`isDr: true` → Debit entry (positive in Tally AMOUNT convention).
`isDr: false` → Credit entry (negative).

---

## Project Structure

```
tally-middleware/
├── src/
│   ├── index.js                  ← Express app entry point
│   ├── config.js                 ← Centralised config (reads .env)
│   ├── services/
│   │   └── tallyService.js       ← All Tally XML calls + response parsing
│   ├── controllers/
│   │   ├── companyController.js
│   │   ├── ledgerController.js
│   │   ├── stockController.js
│   │   └── voucherController.js
│   ├── routes/
│   │   ├── companyRoutes.js
│   │   ├── ledgerRoutes.js
│   │   ├── stockRoutes.js
│   │   └── voucherRoutes.js
│   ├── middleware/
│   │   ├── auth.js               ← API-key guard
│   │   ├── errorHandler.js       ← Centralised error + 404 handler
│   │   └── logger.js             ← Winston logger
│   └── utils/
│       ├── xmlParser.js          ← Tally XML → JS object
│       └── xmlBuilder.js         ← JS helpers for XML generation
├── logs/                         ← Auto-created log files
├── .env                          ← Your local config (git-ignored)
├── .env.example                  ← Template
├── .gitignore
└── package.json
```

---

## Security Notes

- Keep `API_KEY` strong and secret; rotate it regularly.
- Do **not** expose port 3000 directly to the internet — put it behind an NGINX reverse proxy with TLS if remote access is needed.
- Tally port 9000 must stay bound to `localhost` only (Windows Firewall inbound rules).

---

## Logs

- Console: coloured output
- `logs/combined.log`: all levels
- `logs/error.log`: errors only
