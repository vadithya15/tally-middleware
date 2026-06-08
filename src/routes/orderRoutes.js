'use strict';

const { Router } = require('express');
const { createDealerSalesOrder } = require('../controllers/orderController');

const router = Router();

router.post('/dealer-sales', createDealerSalesOrder);

module.exports = router;
