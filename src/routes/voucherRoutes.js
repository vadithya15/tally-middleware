'use strict';

const { Router } = require('express');
const { getVouchers, createVoucher, createVoucherV2 } = require('../controllers/voucherController');

const router = Router();

/**
 * GET  /api/vouchers   – query vouchers by date range (+ optional type)
 * POST /api/vouchers   – create a new voucher
 */
router.get('/', getVouchers);
router.post('/v2', createVoucherV2);
router.post('/', createVoucher);

module.exports = router;
