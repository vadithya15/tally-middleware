'use strict';

const tallyService = require('../services/tallyService');
const config = require('../config');

/**
 * GET /api/stock
 * Query params:
 *   company  (optional)
 */
async function getStockItems(req, res, next) {
  try {
    const company = req.query.company || config.tally.companyName;
    const data = await tallyService.getStockItems(company);
    res.json({ success: true, count: data.length, data });
  } catch (err) {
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
    if (!itemData.name) {
      return res.status(400).json({
        success: false,
        error: 'Field "name" is required',
      });
    }
    const companyName = company || config.tally.companyName;
    const result = await tallyService.upsertStockItem(itemData, companyName);
    res.status(result.success ? 200 : 422).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { getStockItems, upsertStockItem };
