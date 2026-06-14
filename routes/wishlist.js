const express = require('express');
const router = express.Router();
const { col, nextId, showroomMap, featuredImageMap } = require('../database/init');
const { authenticate } = require('../middleware/auth');

// POST /api/wishlist  (toggle)
router.post('/', authenticate, async (req, res) => {
  try {
    const { item_type } = req.body;
    const item_id = parseInt(req.body.item_id);
    if (!['car', 'part'].includes(item_type) || !item_id) {
      return res.status(400).json({ error: 'Invalid item type or id' });
    }

    const existing = await col('wishlist').findOne({ user_id: req.user.id, item_type, item_id });
    if (existing) {
      await col('wishlist').deleteOne({ id: existing.id });
      return res.json({ data: { added: false }, message: 'Removed from wishlist' });
    }

    const id = await nextId('wishlist');
    await col('wishlist').insertOne({ id, user_id: req.user.id, item_type, item_id, created_at: new Date() });
    res.json({ data: { added: true }, message: 'Added to wishlist' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update wishlist' });
  }
});

// GET /api/wishlist
router.get('/', authenticate, async (req, res) => {
  try {
    const entries = await col('wishlist').find({ user_id: req.user.id }).sort({ created_at: -1 }).toArray();
    const carEntries = entries.filter(e => e.item_type === 'car');
    const partEntries = entries.filter(e => e.item_type === 'part');

    const cars = await col('cars').find({ id: { $in: carEntries.map(e => e.item_id) } }, { projection: { _id: 0 } }).toArray();
    const parts = await col('parts').find({ id: { $in: partEntries.map(e => e.item_id) } }, { projection: { _id: 0 } }).toArray();

    const srMap = await showroomMap([...cars.map(c => c.showroom_id), ...parts.map(p => p.showroom_id)]);
    const imgMap = await featuredImageMap(cars.map(c => c.id));

    const wishlistIdFor = (type, itemId) => entries.find(e => e.item_type === type && e.item_id === itemId)?.id;

    for (const c of cars) {
      c.showroom_name = srMap[c.showroom_id]?.name || null;
      c.featured_image = imgMap[c.id] || null;
      c.wishlist_id = wishlistIdFor('car', c.id);
    }
    for (const p of parts) {
      p.showroom_name = srMap[p.showroom_id]?.name || null;
      p.wishlist_id = wishlistIdFor('part', p.id);
    }

    // preserve newest-first order from the wishlist entries
    cars.sort((a, b) => carEntries.findIndex(e => e.item_id === a.id) - carEntries.findIndex(e => e.item_id === b.id));
    parts.sort((a, b) => partEntries.findIndex(e => e.item_id === a.id) - partEntries.findIndex(e => e.item_id === b.id));

    res.json({ data: { cars, parts } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch wishlist' });
  }
});

// DELETE /api/wishlist/:id
router.delete('/:id', authenticate, async (req, res) => {
  await col('wishlist').deleteOne({ id: parseInt(req.params.id), user_id: req.user.id });
  res.json({ data: null, message: 'Item removed from wishlist' });
});

module.exports = router;
