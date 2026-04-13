'use strict';

const { Router } = require('express');
const { getStockItems, upsertStockItem } = require('../controllers/stockController');

const router = Router();

/**
 * GET  /api/stock   – list all stock items
 * POST /api/stock   – create / alter a stock item
 */
router.get('/', getStockItems);
router.post('/', upsertStockItem);

module.exports = router;
