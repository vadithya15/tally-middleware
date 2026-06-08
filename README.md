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
| `TALLY_SALES_LEDGER_PARENT` | `Sales Accounts` | Parent group used when creating the sales ledger for dealer orders |
| `TALLY_GST_LEDGER_PARENT` | `Duties & Taxes` | Parent group used when creating CGST/SGST ledgers for dealer orders |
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

### Health / Diagnostics

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/health` | Middleware health (no auth required) |
| `GET` | `/api/tally/ping` | Check Tally reachability |

### Companies

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/companies` | List all open companies |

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
| `POST` | `/api/vouchers/v2` | Create a voucher with exact Tally voucher name |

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
    { "ledger": "ABC Traders",   "amount": 5900, "isDr": true  },
    { "ledger": "Sales Account", "amount": 5000, "isDr": false },
    { "ledger": "CGST @9%",      "amount":  450, "isDr": false },
    { "ledger": "SGST @9%",      "amount":  450, "isDr": false }
  ],
  "company": "MyCompany"
}
```

`isDr: true` → Debit entry (positive in Tally AMOUNT convention).
`isDr: false` → Credit entry (negative).

**POST `/api/vouchers/v2` body (area-specific voucher name):**
```json
{
  "company": "MyCompany",
  "voucherName": "Hyd Sales",
  "date": "2026-03-31",
  "reference": "ORD-HYD-001",
  "narration": "Hyderabad dealer sale",
  "partyLedgerName": "ABC Traders",
  "ledgerEntries": [
    { "ledgerName": "ABC Traders", "amount": 11800, "side": "debit" },
    { "ledgerName": "Sales Account", "amount": 10000, "side": "credit" },
    { "ledgerName": "CGST", "amount": 900, "side": "credit" },
    { "ledgerName": "SGST", "amount": 900, "side": "credit" }
  ]
}
```

Use `voucherName` exactly as it exists in Tally, such as `Hyd Sales`, `AP Sales`, or another area-specific voucher type. You can use either `side: "debit" | "credit"` or `isDr: true | false` for ledger entries.

---

### Dealer Orders

| Method | URL | Description |
|---|---|---|
| `POST` | `/api/orders/dealer-sales` | Create missing ledgers and a balanced dealer sales voucher |

**POST** body:
```json
{
  "company": "MyCompany",
  "dealer": {
    "name": "ABC Traders",
    "parent": "Sundry Debtors",
    "address": "123 Main St",
    "openingBalance": 0
  },
  "date": "2026-04-07",
  "orderNumber": "ORD-001",
  "voucherType": "Sales",
  "salesLedger": "Sales Account",
  "salesLedgerParent": "Sales Accounts",
  "cgstLedger": "CGST",
  "sgstLedger": "SGST",
  "gstLedgerParent": "Duties & Taxes",
  "taxableAmount": 10000,
  "cgstAmount": 900,
  "sgstAmount": 900,
  "totalAmount": 11800,
  "paidAmount": 5000,
  "paymentLedger": "Cash",
  "paymentLedgerParent": "Cash-in-hand"
}
```

This endpoint creates the dealer ledger if missing, ensures the sales/GST ledgers exist, then creates a voucher with the dealer debit and sales/GST credits. If `paidAmount` is greater than zero, it also creates a receipt voucher that debits `paymentLedger` and credits the dealer. If your Tally company uses custom group names, set `salesLedgerParent` / `gstLedgerParent` in the request or configure `TALLY_SALES_LEDGER_PARENT` / `TALLY_GST_LEDGER_PARENT` in `.env`.

---

### Dealers

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/dealers` | Raw Tally dealer ledgers |
| `GET` | `/api/dealers/v2` | Simplified dealer list |
| `GET` | `/api/dealers/summary` | Total dealer sales and pending dues |

**GET `/api/dealers/v2` response:**
```json
{
  "success": true,
  "count": 1,
  "dealers": [
    {
      "id": "ABC Traders",
      "name": "ABC Traders",
      "parent": "Sundry Debtors",
      "openingBalance": 0,
      "closingBalance": 5000,
      "address": "Address line 1, Address line 2",
      "addressLines": ["Address line 1", "Address line 2"],
      "email": "",
      "phone": ""
    }
  ]
}
```

**GET `/api/dealers/summary` query params:**

| Param | Required | Example |
|---|---|---|
| `company` | No | `MyCompany` |
| `fromDate` | No | `2026-03-31` or `20260331` |
| `toDate` | No | `2026-03-31` or `20260331` |

**Response:**
```json
{
  "success": true,
  "company": "MyCompany",
  "fromDate": "20260331",
  "toDate": "20260331",
  "dealerCount": 10,
  "salesVoucherCount": 3,
  "totalSalesValue": 25000,
  "pendingDues": 12000
}
```

---

### Day Book

| Method | URL | Description |
|---|---|---|
| `GET` | `/api/daybook` | Get the company day book for a date range |
| `GET` | `/api/daybook/totals` | Get total debits and credits for a date range |

**GET** query params:

| Param | Required | Example |
|---|---|---|
| `fromDate` | Yes | `2026-04-01` or `20260401` |
| `toDate` | Yes | `2026-04-30` or `20260430` |
| `company` | No | `MyCompany` |

The day book endpoint returns all vouchers in the requested range for the selected company. The totals endpoint fetches detailed voucher ledger entries and derives debit/credit totals from Tally's side markers and signed entry amounts.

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
