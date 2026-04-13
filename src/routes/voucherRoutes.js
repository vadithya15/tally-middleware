'use strict';

const { Router } = require('express');
const { getVouchers, createVoucher } = require('../controllers/voucherController');

const router = Router();

/**
 * GET  /api/vouchers   – query vouchers by date range (+ optional type)
 * POST /api/vouchers   – create a new voucher
 */
router.get('/', getVouchers);
router.post('/', createVoucher);

module.exports = router;
