const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { col, nextId, getShowroomByOwner } = require('../database/init');
const { authenticate, requireOwner } = require('../middleware/auth');

// POST /api/testdrive
router.post('/', authenticate, async (req, res) => {
  try {
    const { car_uuid, name, phone, email, preferred_date, preferred_time, notes } = req.body;
    if (!car_uuid || !name || !phone || !email || !preferred_date || !preferred_time) {
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    const car = await col('cars').findOne({ uuid: car_uuid }, { projection: { id: 1, showroom_id: 1 } });
    if (!car) return res.status(404).json({ error: 'Car not found' });

    const uuid = uuidv4();
    await col('test_drives').insertOne({
      id: await nextId('test_drives'), uuid, user_id: req.user.id, car_id: car.id, showroom_id: car.showroom_id,
      name, phone, email, preferred_date, preferred_time, notes: notes || null,
      status: 'pending', created_at: new Date()
    });

    // Also record a lead so the owner sees it in lead management
    await col('leads').insertOne({
      id: await nextId('leads'), uuid: uuidv4(), showroom_id: car.showroom_id, user_id: req.user.id, car_id: car.id,
      name, phone, email, message: `Test drive requested on ${preferred_date} at ${preferred_time}`,
      source: 'testdrive', stage: 'new', created_at: new Date()
    });

    res.json({ data: { uuid }, message: 'Test drive booked successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to book test drive' });
  }
});

// GET /api/testdrive/owner (owner only)
router.get('/owner', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const requests = await col('test_drives')
      .find({ showroom_id: showroom.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 }).toArray();

    const carIds = [...new Set(requests.map(r => r.car_id))];
    const cars = await col('cars').find({ id: { $in: carIds } }, { projection: { id: 1, title: 1, uuid: 1 } }).toArray();
    const cMap = {};
    for (const c of cars) cMap[c.id] = c;
    for (const r of requests) {
      r.car_title = cMap[r.car_id]?.title || null;
      r.car_uuid = cMap[r.car_id]?.uuid || null;
    }

    res.json({ data: requests });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// PATCH /api/testdrive/:uuid/status (owner only)
router.patch('/:uuid/status', authenticate, requireOwner, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'approved', 'rejected', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const result = await col('test_drives').updateOne(
      { uuid: req.params.uuid, showroom_id: showroom.id },
      { $set: { status } }
    );
    if (!result.matchedCount) return res.status(404).json({ error: 'Request not found' });

    res.json({ data: { status }, message: 'Status updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

module.exports = router;
