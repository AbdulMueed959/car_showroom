const express = require('express');
const router = express.Router();
const { col, escapeRegex } = require('../database/init');

// GET /api/compare/specs?brand=&model=&year=
router.get('/specs', async (req, res) => {
  try {
    const { brand, model, year } = req.query;
    if (!brand || !model || !year) {
      return res.status(400).json({ error: 'Brand, model, and year are required' });
    }

    let row = await col('compare_specs').findOne({ brand, model, year: parseInt(year) });
    // fall back to any year for that brand/model if exact year not catalogued
    if (!row) row = await col('compare_specs').findOne({ brand, model });
    if (!row) return res.json({ data: null, message: 'Specs not found' });

    res.json({ data: typeof row.specs === 'string' ? JSON.parse(row.specs) : row.specs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch specs' });
  }
});

// GET /api/compare/catalog?search=&brand=  -> full built-in catalog of cars common in Pakistan
router.get('/catalog', async (req, res) => {
  try {
    const { search, brand } = req.query;
    const filter = {};
    if (brand) filter.brand = brand;
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ brand: rx }, { model: rx }];
    }

    const rows = await col('compare_specs').find(filter, { projection: { _id: 0 } })
      .sort({ brand: 1, model: 1, year: -1 }).toArray();

    const data = rows.map(r => ({
      brand: r.brand,
      model: r.model,
      year: r.year,
      title: `${r.brand} ${r.model} ${r.year}`,
      specs: typeof r.specs === 'string' ? JSON.parse(r.specs) : r.specs
    }));

    res.json({ data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch catalog' });
  }
});

// GET /api/compare/brands -> distinct brands in catalog
router.get('/brands', async (req, res) => {
  try {
    const brands = await col('compare_specs').distinct('brand');
    res.json({ data: brands.sort() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch brands' });
  }
});

module.exports = router;
