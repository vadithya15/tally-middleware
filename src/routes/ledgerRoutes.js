'use strict';

const { Router } = require('express');
const { getLedgers, upsertLedger } = require('../controllers/ledgerController');

const router = Router();

/**
 * GET  /api/ledgers          – list all ledgers
 * POST /api/ledgers          – create / alter a ledger
 */
router.get('/', getLedgers);
router.post('/', upsertLedger);

module.exports = router;
