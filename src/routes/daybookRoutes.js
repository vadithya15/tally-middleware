'use strict';

const { Router } = require('express');
const { getDayBook, getDayBookTotals } = require('../controllers/daybookController');

const router = Router();

/**
 * GET /api/daybook - company day book by date range
 * GET /api/daybook/totals - debit/credit totals by date range
 */
router.get('/totals', getDayBookTotals);
router.get('/', getDayBook);

module.exports = router;
