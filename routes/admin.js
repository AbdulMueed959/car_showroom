const express = require('express');
const router = express.Router();
const { col, featuredImageMap, showroomMap } = require('../database/init');
const { authenticate, requireAdmin } = require('../middleware/auth');

// GET /api/admin/stats
router.get('/stats', authenticate, requireAdmin, async (req, res) => {
  try {
    const [
      totalUsers, totalOwners, totalCars, totalParts, totalReviews, totalLeads,
      totalTestDrives, totalShowrooms, pendingTestDrives, pendingReviews, featuredCars, availableCars
    ] = await Promise.all([
      col('users').countDocuments({ role: 'customer' }),
      col('users').countDocuments({ role: 'owner' }),
      col('cars').countDocuments(),
      col('parts').countDocuments(),
      col('reviews').countDocuments(),
      col('leads').countDocuments(),
      col('test_drives').countDocuments(),
      col('showrooms').countDocuments(),
      col('test_drives').countDocuments({ status: 'pending' }),
      col('reviews').countDocuments({ is_approved: 0 }),
      col('cars').countDocuments({ is_featured: 1 }),
      col('cars').countDocuments({ status: 'available' })
    ]);
    res.json({ data: { totalUsers, totalOwners, totalCars, totalParts, totalReviews, totalLeads, totalTestDrives, totalShowrooms, pendingTestDrives, pendingReviews, featuredCars, availableCars } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// GET /api/admin/users
router.get('/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const users = await col('users').find({}, {
      projection: { _id: 0, id: 1, uuid: 1, name: 1, email: 1, phone: 1, role: 1, is_active: 1, is_verified: 1, created_at: 1 }
    }).sort({ created_at: -1 }).toArray();
    res.json({ data: users });
  } catch (err) { res.status(500).json({ error: 'Failed to fetch users' }); }
});

// PATCH /api/admin/users/:id/status
router.patch('/users/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { is_active } = req.body;
    await col('users').updateOne({ id: parseInt(req.params.id) }, { $set: { is_active: is_active ? 1 : 0 } });
    res.json({ data: { is_active }, message: 'User status updated' });
  } catch (err) { res.status(500).json({ error: 'Failed to update user' }); }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
    await col('users').deleteOne({ id });
    res.json({ data: null, message: 'User deleted' });
  } catch (err) { res.status(500).json({ error: 'Failed to delete user' }); }
});

// GET /api/admin/owners
router.get('/owners', authenticate, requireAdmin, async (req, res) => {
  try {
    const owners = await col('users').find({ role: 'owner' }, {
      projection: { _id: 0, id: 1, uuid: 1, name: 1, email: 1, phone: 1, is_active: 1, created_at: 1 }
    }).sort({ created_at: -1 }).toArray();

    const showrooms = await col('showrooms').find({ owner_id: { $in: owners.map(o => o.id) } }).toArray();
    const srByOwner = {};
    for (const s of showrooms) srByOwner[s.owner_id] = s;

    const result = [];
    for (const u of owners) {
      const s = srByOwner[u.id];
      let total_cars = 0, total_leads = 0;
      if (s) {
        [total_cars, total_leads] = await Promise.all([
          col('cars').countDocuments({ showroom_id: s.id }),
          col('leads').countDocuments({ showroom_id: s.id })
        ]);
      }
      result.push({
        user_id: u.id, user_uuid: u.uuid, name: u.name, email: u.email, phone: u.phone,
        user_active: u.is_active, created_at: u.created_at,
        showroom_id: s?.id || null, showroom_uuid: s?.uuid || null, showroom_name: s?.name || null,
        city: s?.city || null, address: s?.address || null, showroom_phone: s?.phone || null,
        whatsapp: s?.whatsapp || null, is_verified: s?.is_verified || 0, showroom_active: s?.is_active || 0,
        rating: s?.rating || 0, total_reviews: s?.total_reviews || 0, total_cars, total_leads
      });
    }
    res.json({ data: result });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to fetch owners' }); }
});

// PATCH /api/admin/owners/:id/verify  (id = showroom id)  -> verified showroom badge
router.patch('/owners/:id/verify', authenticate, requireAdmin, async (req, res) => {
  try {
    const { is_verified } = req.body;
    await col('showrooms').updateOne({ id: parseInt(req.params.id) }, { $set: { is_verified: is_verified ? 1 : 0 } });
    res.json({ data: { is_verified }, message: 'Verification updated' });
  } catch (err) { res.status(500).json({ error: 'Failed to update verification' }); }
});

// PATCH /api/admin/owners/:id/status (id = showroom id)
router.patch('/owners/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { is_active } = req.body;
    await col('showrooms').updateOne({ id: parseInt(req.params.id) }, { $set: { is_active: is_active ? 1 : 0 } });
    res.json({ data: { is_active }, message: 'Showroom status updated' });
  } catch (err) { res.status(500).json({ error: 'Failed to update showroom status' }); }
});

// GET /api/admin/listings
router.get('/listings', authenticate, requireAdmin, async (req, res) => {
  try {
    const cars = await col('cars').find({}, {
      projection: { _id: 0, id: 1, uuid: 1, title: 1, brand: 1, model: 1, year: 1, price: 1, mileage: 1,
        condition: 1, body_type: 1, fuel_type: 1, transmission: 1, status: 1, is_featured: 1, views: 1,
        registration_city: 1, created_at: 1, showroom_id: 1 }
    }).sort({ created_at: -1 }).toArray();

    const srMap = await showroomMap(cars.map(c => c.showroom_id));
    const ownerIds = [...new Set(Object.values(srMap).map(s => s.owner_id))];
    const owners = await col('users').find({ id: { $in: ownerIds } }, { projection: { id: 1, name: 1, email: 1 } }).toArray();
    const oMap = {};
    for (const o of owners) oMap[o.id] = o;
    const imgMap = await featuredImageMap(cars.map(c => c.id));

    for (const c of cars) {
      const s = srMap[c.showroom_id] || {};
      c.showroom_name = s.name || null;
      c.showroom_city = s.city || null;
      c.owner_name = oMap[s.owner_id]?.name || null;
      c.owner_email = oMap[s.owner_id]?.email || null;
      c.image = imgMap[c.id] || null;
    }
    res.json({ data: cars });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to fetch listings' }); }
});

// PATCH /api/admin/listings/:id/feature
router.patch('/listings/:id/feature', authenticate, requireAdmin, async (req, res) => {
  try {
    const { is_featured } = req.body;
    await col('cars').updateOne({ id: parseInt(req.params.id) }, { $set: { is_featured: is_featured ? 1 : 0 } });
    res.json({ data: { is_featured }, message: 'Feature status updated' });
  } catch (err) { res.status(500).json({ error: 'Failed to update feature' }); }
});

// PATCH /api/admin/listings/:id/status
router.patch('/listings/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    await col('cars').updateOne({ id: parseInt(req.params.id) }, { $set: { status } });
    res.json({ data: { status }, message: 'Listing status updated' });
  } catch (err) { res.status(500).json({ error: 'Failed to update status' }); }
});

// DELETE /api/admin/listings/:id
router.delete('/listings/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await col('cars').deleteOne({ id });
    await col('car_images').deleteMany({ car_id: id });
    res.json({ data: null, message: 'Listing deleted' });
  } catch (err) { res.status(500).json({ error: 'Failed to delete listing' }); }
});

// GET /api/admin/reviews
router.get('/reviews', authenticate, requireAdmin, async (req, res) => {
  try {
    const reviews = await col('reviews').find({}, {
      projection: { _id: 0, id: 1, uuid: 1, rating: 1, title: 1, body: 1, target_type: 1, target_id: 1, is_approved: 1, reply: 1, created_at: 1, user_id: 1 }
    }).sort({ created_at: -1 }).toArray();

    const users = await col('users').find({ id: { $in: [...new Set(reviews.map(r => r.user_id))] } }, { projection: { id: 1, name: 1, email: 1 } }).toArray();
    const uMap = {};
    for (const u of users) uMap[u.id] = u;
    for (const r of reviews) {
      r.user_name = uMap[r.user_id]?.name || null;
      r.user_email = uMap[r.user_id]?.email || null;
    }
    res.json({ data: reviews });
  } catch (err) { res.status(500).json({ error: 'Failed to fetch reviews' }); }
});

// PATCH /api/admin/reviews/:id/approve
router.patch('/reviews/:id/approve', authenticate, requireAdmin, async (req, res) => {
  try {
    const { is_approved } = req.body;
    await col('reviews').updateOne({ id: parseInt(req.params.id) }, { $set: { is_approved: is_approved ? 1 : 0 } });
    res.json({ data: { is_approved }, message: 'Review updated' });
  } catch (err) { res.status(500).json({ error: 'Failed to update review' }); }
});

// DELETE /api/admin/reviews/:id
router.delete('/reviews/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await col('reviews').deleteOne({ id: parseInt(req.params.id) });
    res.json({ data: null, message: 'Review deleted' });
  } catch (err) { res.status(500).json({ error: 'Failed to delete review' }); }
});

// GET /api/admin/leads
router.get('/leads', authenticate, requireAdmin, async (req, res) => {
  try {
    const leads = await col('leads').find({}, { projection: { _id: 0 } }).sort({ created_at: -1 }).toArray();
    const srMap = await showroomMap(leads.map(l => l.showroom_id));
    const cars = await col('cars').find({ id: { $in: [...new Set(leads.map(l => l.car_id).filter(Boolean))] } }, { projection: { id: 1, title: 1, price: 1 } }).toArray();
    const users = await col('users').find({ id: { $in: [...new Set(leads.map(l => l.user_id).filter(Boolean))] } }, { projection: { id: 1, name: 1 } }).toArray();
    const cMap = {}, uMap = {};
    for (const c of cars) cMap[c.id] = c;
    for (const u of users) uMap[u.id] = u;

    const data = leads.map(l => ({
      id: l.id, uuid: l.uuid, name: l.name, phone: l.phone, email: l.email, message: l.message,
      source: l.source, stage: l.stage, created_at: l.created_at,
      showroom_name: srMap[l.showroom_id]?.name || null, showroom_city: srMap[l.showroom_id]?.city || null,
      car_title: l.car_id ? (cMap[l.car_id]?.title || null) : null,
      car_price: l.car_id ? (cMap[l.car_id]?.price || null) : null,
      user_name: l.user_id ? (uMap[l.user_id]?.name || null) : null
    }));
    res.json({ data });
  } catch (err) { res.status(500).json({ error: 'Failed to fetch leads' }); }
});

// GET /api/admin/testdrives
router.get('/testdrives', authenticate, requireAdmin, async (req, res) => {
  try {
    const drives = await col('test_drives').find({}, { projection: { _id: 0 } }).sort({ created_at: -1 }).toArray();
    const srMap = await showroomMap(drives.map(d => d.showroom_id));
    const cars = await col('cars').find({ id: { $in: [...new Set(drives.map(d => d.car_id))] } }, { projection: { id: 1, title: 1, year: 1, price: 1 } }).toArray();
    const users = await col('users').find({ id: { $in: [...new Set(drives.map(d => d.user_id))] } }, { projection: { id: 1, name: 1, email: 1 } }).toArray();
    const cMap = {}, uMap = {};
    for (const c of cars) cMap[c.id] = c;
    for (const u of users) uMap[u.id] = u;

    const data = drives.map(d => ({
      id: d.id, uuid: d.uuid, name: d.name, phone: d.phone, email: d.email,
      preferred_date: d.preferred_date, preferred_time: d.preferred_time, notes: d.notes,
      status: d.status, created_at: d.created_at,
      car_title: cMap[d.car_id]?.title || null, car_year: cMap[d.car_id]?.year || null, car_price: cMap[d.car_id]?.price || null,
      showroom_name: srMap[d.showroom_id]?.name || null, showroom_city: srMap[d.showroom_id]?.city || null,
      user_name: uMap[d.user_id]?.name || null, user_email: uMap[d.user_id]?.email || null
    }));
    res.json({ data });
  } catch (err) { res.status(500).json({ error: 'Failed to fetch test drives' }); }
});

// PATCH /api/admin/testdrives/:id/status
router.patch('/testdrives/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    await col('test_drives').updateOne({ id: parseInt(req.params.id) }, { $set: { status } });
    res.json({ data: { status }, message: 'Test drive status updated' });
  } catch (err) { res.status(500).json({ error: 'Failed to update test drive' }); }
});

// GET /api/admin/parts
router.get('/parts', authenticate, requireAdmin, async (req, res) => {
  try {
    const parts = await col('parts').find({}, {
      projection: { _id: 0, id: 1, uuid: 1, name: 1, category: 1, brand: 1, compatible_vehicle: 1, condition: 1, price: 1, quantity: 1, status: 1, created_at: 1, showroom_id: 1 }
    }).sort({ created_at: -1 }).toArray();
    const srMap = await showroomMap(parts.map(p => p.showroom_id));
    const owners = await col('users').find({ id: { $in: [...new Set(Object.values(srMap).map(s => s.owner_id))] } }, { projection: { id: 1, name: 1 } }).toArray();
    const oMap = {};
    for (const o of owners) oMap[o.id] = o;
    for (const p of parts) {
      const s = srMap[p.showroom_id] || {};
      p.showroom_name = s.name || null;
      p.owner_name = oMap[s.owner_id]?.name || null;
    }
    res.json({ data: parts });
  } catch (err) { res.status(500).json({ error: 'Failed to fetch parts' }); }
});

// GET /api/admin/analytics
router.get('/analytics', authenticate, requireAdmin, async (req, res) => {
  try {
    const leadsRaw = await col('leads').find({}, { projection: { created_at: 1, source: 1, name: 1, showroom_id: 1 } }).sort({ created_at: -1 }).limit(10).toArray();
    const srMap = await showroomMap(leadsRaw.map(l => l.showroom_id));
    const recentLeads = leadsRaw.map(l => ({ created_at: l.created_at, source: l.source, name: l.name, showroom_name: srMap[l.showroom_id]?.name || null }));

    const topCarsRaw = await col('cars').find({}, { projection: { title: 1, views: 1, price: 1, showroom_id: 1 } }).sort({ views: -1 }).limit(10).toArray();
    const srMap2 = await showroomMap(topCarsRaw.map(c => c.showroom_id));
    const topCars = topCarsRaw.map(c => ({ title: c.title, views: c.views, price: c.price, showroom_name: srMap2[c.showroom_id]?.name || null }));

    const carsByBrand = await col('cars').aggregate([
      { $group: { _id: '$brand', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, brand: '$_id', count: 1 } }
    ]).toArray();

    const carsByCity = await col('cars').aggregate([
      { $group: { _id: '$registration_city', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, city: '$_id', count: 1 } }
    ]).toArray();

    const leadsBySource = await col('leads').aggregate([
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, source: '$_id', count: 1 } }
    ]).toArray();

    res.json({ data: { recentLeads, topCars, carsByBrand, carsByCity, leadsBySource } });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to fetch analytics' }); }
});

module.exports = router;
