const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { col, nextId, escapeRegex, showroomMap, getShowroomByOwner } = require('../database/init');
const { authenticate, requireOwner, optionalAuth } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'parts');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${uuidv4()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/parts
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { category, brand, condition, search, page = 1, limit = 12 } = req.query;

    const filter = { status: 'available' };
    if (category) filter.category = category;
    if (brand) filter.brand = brand;
    if (condition) filter.condition = condition;
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: rx }, { brand: rx }];
    }

    const pageNum = parseInt(page), limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const total = await col('parts').countDocuments(filter);
    const parts = await col('parts').find(filter, { projection: { _id: 0 } })
      .sort({ created_at: -1 }).skip(skip).limit(limitNum).toArray();

    const srMap = await showroomMap(parts.map(p => p.showroom_id));
    for (const p of parts) {
      const s = srMap[p.showroom_id] || {};
      p.showroom_name = s.name || null;
      p.showroom_uuid = s.uuid || null;
      p.showroom_whatsapp = s.whatsapp || null;
    }

    res.json({ data: { parts, total, page: pageNum, totalPages: Math.ceil(total / limitNum) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch parts' });
  }
});

// GET /api/parts/:uuid
router.get('/:uuid', optionalAuth, async (req, res) => {
  try {
    const part = await col('parts').findOne({ uuid: req.params.uuid }, { projection: { _id: 0 } });
    if (!part) return res.status(404).json({ error: 'Part not found' });

    const s = await col('showrooms').findOne({ id: part.showroom_id });
    if (s) {
      part.showroom_name = s.name;
      part.showroom_uuid = s.uuid;
      part.showroom_whatsapp = s.whatsapp;
    }

    await col('analytics').insertOne({
      entity_type: 'part', entity_id: part.id, event_type: 'view',
      user_id: req.user?.id || null, created_at: new Date()
    });

    let inWishlist = false;
    if (req.user) {
      inWishlist = !!(await col('wishlist').findOne({ user_id: req.user.id, item_type: 'part', item_id: part.id }));
    }

    res.json({ data: { ...part, inWishlist } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch part' });
  }
});

// POST /api/parts (owner only)
router.post('/', authenticate, requireOwner, upload.array('images', 5), async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const b = req.body;
    if (!b.name || !b.price) return res.status(400).json({ error: 'Name and price are required' });

    const images = req.files?.map(f => `/uploads/parts/${f.filename}`) || [];
    const id = await nextId('parts');
    const uuid = uuidv4();

    await col('parts').insertOne({
      id, uuid, showroom_id: showroom.id, name: b.name, category: b.category || null,
      brand: b.brand || null, compatible_vehicle: b.compatible_vehicle || null,
      condition: b.condition || 'new', quantity: b.quantity ? parseInt(b.quantity) : 1,
      price: parseInt(b.price), sku: b.sku || null, warranty: b.warranty || null,
      delivery_option: b.delivery_option || null, availability: b.availability || null,
      description: b.description || null, status: 'available',
      images: JSON.stringify(images), created_at: new Date(), updated_at: new Date()
    });

    res.json({ data: { uuid }, message: 'Part created successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create part' });
  }
});

// PUT /api/parts/:uuid
router.put('/:uuid', authenticate, requireOwner, upload.array('images', 5), async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const part = await col('parts').findOne({ uuid: req.params.uuid, showroom_id: showroom.id }, { projection: { id: 1 } });
    if (!part) return res.status(404).json({ error: 'Part not found' });

    const fields = ['name', 'category', 'brand', 'compatible_vehicle', 'condition', 'quantity', 'price', 'sku', 'warranty', 'delivery_option', 'description', 'status'];
    const update = {};
    for (const field of fields) {
      if (typeof req.body[field] !== 'undefined') {
        let value = req.body[field];
        if (field === 'quantity' || field === 'price') value = value !== '' ? parseInt(value) : null;
        update[field] = value;
      }
    }

    if (req.files && req.files.length > 0) {
      update.images = JSON.stringify(req.files.map(f => `/uploads/parts/${f.filename}`));
    }

    if (Object.keys(update).length) {
      update.updated_at = new Date();
      await col('parts').updateOne({ id: part.id }, { $set: update });
    }

    res.json({ data: null, message: 'Part updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update part' });
  }
});

// DELETE /api/parts/:uuid
router.delete('/:uuid', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const result = await col('parts').deleteOne({ uuid: req.params.uuid, showroom_id: showroom.id });
    if (!result.deletedCount) return res.status(404).json({ error: 'Part not found' });

    res.json({ data: null, message: 'Part deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete part' });
  }
});

module.exports = router;
