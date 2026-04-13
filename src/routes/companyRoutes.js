'use strict';

const { Router } = require('express');
const { healthCheck, tallyPing, getCompanies } = require('../controllers/companyController');

const router = Router();

router.get('/health', healthCheck);
router.get('/tally/ping', tallyPing);
router.get('/companies', getCompanies);

module.exports = router;
