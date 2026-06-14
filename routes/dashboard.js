const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { col, featuredImageMap, getShowroomByOwner } = require('../database/init');
const { authenticate, requireOwner } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${uuidv4()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/dashboard/overview
router.get('/overview', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Showroom not found' });
    const srId = showroom.id;

    const [totalCars, activeListings, soldCars, totalLeads, testDrives, whatsappInquiries] = await Promise.all([
      col('cars').countDocuments({ showroom_id: srId }),
      col('cars').countDocuments({ showroom_id: srId, status: 'available' }),
      col('cars').countDocuments({ showroom_id: srId, status: 'sold' }),
      col('leads').countDocuments({ showroom_id: srId }),
      col('test_drives').countDocuments({ showroom_id: srId }),
      col('leads').countDocuments({ showroom_id: srId, source: 'whatsapp' })
    ]);

    const avgRating = showroom.rating || 0;

    const [leads, drives, reviews] = await Promise.all([
      col('leads').find({ showroom_id: srId }, { projection: { name: 1, created_at: 1 } }).sort({ created_at: -1 }).limit(10).toArray(),
      col('test_drives').find({ showroom_id: srId }, { projection: { name: 1, created_at: 1 } }).sort({ created_at: -1 }).limit(10).toArray(),
      col('reviews').find({ target_type: 'showroom', target_id: srId }, { projection: { title: 1, created_at: 1 } }).sort({ created_at: -1 }).limit(10).toArray()
    ]);

    const recentActivity = [
      ...leads.map(l => ({ type: 'lead', name: l.name, created_at: l.created_at })),
      ...drives.map(d => ({ type: 'testdrive', name: d.name, created_at: d.created_at })),
      ...reviews.map(r => ({ type: 'review', name: r.title, created_at: r.created_at }))
    ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 10);

    res.json({ data: { totalCars, activeListings, soldCars, totalLeads, testDrives, whatsappInquiries, avgRating, recentActivity } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load dashboard overview' });
  }
});

// GET /api/dashboard/cars
router.get('/cars', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Showroom not found' });

    const cars = await col('cars').find({ showroom_id: showroom.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 }).toArray();
    const imgMap = await featuredImageMap(cars.map(c => c.id));
    for (const c of cars) c.featured_image = imgMap[c.id] || null;

    res.json({ data: cars });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch cars' });
  }
});

// GET /api/dashboard/parts
router.get('/parts', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Showroom not found' });

    const parts = await col('parts').find({ showroom_id: showroom.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 }).toArray();

    res.json({ data: parts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch parts' });
  }
});

// GET /api/dashboard/analytics
router.get('/analytics', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Showroom not found' });
    const srId = showroom.id;

    // Daily views (last 30 days) from analytics on this showroom
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const dailyViews = await col('analytics').aggregate([
      { $match: { entity_type: 'showroom', entity_id: srId, created_at: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } }
    ]).toArray();

    // Leads per car
    const leadAgg = await col('leads').aggregate([
      { $match: { showroom_id: srId, car_id: { $ne: null } } },
      { $group: { _id: '$car_id', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]).toArray();
    const carIds = leadAgg.map(l => l._id);
    const cars = await col('cars').find({ id: { $in: carIds } }, { projection: { id: 1, title: 1 } }).toArray();
    const cMap = {};
    for (const c of cars) cMap[c.id] = c.title;
    const leadsPerCar = leadAgg.map(l => ({ title: cMap[l._id] || 'Unknown', count: l.count }));

    // Lead sources
    const leadSources = await col('leads').aggregate([
      { $match: { showroom_id: srId } },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $project: { _id: 0, source: '$_id', count: 1 } }
    ]).toArray();

    res.json({ data: { dailyViews, leadsPerCar, leadSources } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// GET /api/dashboard/showroom
router.get('/showroom', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await col('showrooms').findOne({ owner_id: req.user.id }, { projection: { _id: 0 } });
    res.json({ data: showroom });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch showroom' });
  }
});

// PUT /api/dashboard/showroom
router.put('/showroom', authenticate, requireOwner, upload.fields([{ name: 'logo', maxCount: 1 }, { name: 'cover_image', maxCount: 1 }]), async (req, res) => {
  try {
    const { name, description, address, city, phone, whatsapp, email, website } = req.body;

    const update = {};
    if (name) update.name = name;
    if (description !== undefined) update.description = description;
    if (address !== undefined) update.address = address;
    if (city !== undefined) update.city = city;
    if (phone !== undefined) update.phone = phone;
    if (whatsapp !== undefined) update.whatsapp = whatsapp;
    if (email !== undefined) update.email = email;
    if (website !== undefined) update.website = website;
    if (req.files && req.files.logo) update.logo = `/uploads/${req.files.logo[0].filename}`;
    if (req.files && req.files.cover_image) update.cover_image = `/uploads/${req.files.cover_image[0].filename}`;

    if (Object.keys(update).length > 0) {
      await col('showrooms').updateOne({ owner_id: req.user.id }, { $set: update });
    }

    res.json({ data: null, message: 'Showroom updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update showroom' });
  }
});

module.exports = router;
