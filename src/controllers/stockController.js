'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');
const logger = require('../middleware/logger');

/**
 * GET /api/stock
 * Query params:
 *   company  (optional)
 */
async function getStockItems(req, res, next) {
  try {
    const company = req.query.company || config.tally.companyName;
    logger.info(`[GET /api/stock] Request - company=${company}`);
    
    const data = await tallyService.getStockItems(company);
    logger.info(`[GET /api/stock] ✅ Retrieved ${data.length} stock item(s)`);
    
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`[GET /api/stock] Error: ${err.message}`);
    next(err);
  }
}

/**
 * POST /api/stock
 * Body (JSON):
 * {
 *   "name": "Widget A",
 *   "parent": "All Items",
 *   "category": "Components",
 *   "baseUnits": "Nos",
 *   "openingBalance": 100,
 *   "openingRate": 25.50,
 *   "company": "MyCompany"
 * }
 */
async function upsertStockItem(req, res, next) {
  try {
    const { company, ...itemData } = req.body;
    logger.info(`[POST /api/stock] Request - name=${itemData.name}, parent=${itemData.parent}, company=${company || config.tally.companyName}`);
    
    if (!itemData.name) {
      logger.warn('[POST /api/stock] Missing required field: name');
      return res.status(400).json({
        success: false,
        error: 'Field "name" is required',
      });
    }
    
    const companyName = company || config.tally.companyName;
    logger.debug(`[POST /api/stock] Calling tallyService.upsertStockItem for company: ${companyName}`);
    
    const result = await tallyService.upsertStockItem(itemData, companyName);
    
    if (result.success) {
      logger.info(`[POST /api/stock] ✅ Stock item upserted successfully - ${result.message}`);
    } else {
      logger.warn(`[POST /api/stock] ❌ Stock item upsert failed - ${result.message}`);
    }
    
    res.status(result.success ? 200 : 422).json(result);
  } catch (err) {
    logger.error(`[POST /api/stock] Error: ${err.message}`);
    next(err);
  }
}

module.exports = { getStockItems, upsertStockItem };
