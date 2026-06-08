'use strict';

const express = require('express');
const router = express.Router();
const { getDealers, getDealersV2, getDealerSummary } = require('../controllers/dealerController');

router.get('/summary', getDealerSummary);
router.get('/v2', getDealersV2);
router.get('/', getDealers);

module.exports = router;
