const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { col, nextId, getShowroomByOwner } = require('../database/init');
const { authenticate, requireOwner, optionalAuth } = require('../middleware/auth');

// POST /api/leads
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { showroom_uuid, car_uuid, name, phone, email, message, source } = req.body;
    if (!showroom_uuid || !name || !phone || !source) {
      return res.status(400).json({ error: 'Showroom, name, phone, and source are required' });
    }

    const showroom = await col('showrooms').findOne({ uuid: showroom_uuid }, { projection: { id: 1 } });
    if (!showroom) return res.status(404).json({ error: 'Showroom not found' });

    let carId = null;
    if (car_uuid) {
      const car = await col('cars').findOne({ uuid: car_uuid }, { projection: { id: 1 } });
      if (car) carId = car.id;
    }

    const uuid = uuidv4();
    await col('leads').insertOne({
      id: await nextId('leads'), uuid, showroom_id: showroom.id, user_id: req.user?.id || null, car_id: carId,
      name, phone, email: email || null, message: message || null, source, stage: 'new', created_at: new Date()
    });

    if (source === 'whatsapp') {
      await col('analytics').insertOne({ entity_type: 'showroom', entity_id: showroom.id, event_type: 'whatsapp', user_id: req.user?.id || null, created_at: new Date() });
      if (carId) {
        await col('analytics').insertOne({ entity_type: 'car', entity_id: carId, event_type: 'whatsapp', user_id: req.user?.id || null, created_at: new Date() });
      }
    }

    res.json({ data: { uuid }, message: 'Lead recorded successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to record lead' });
  }
});

// GET /api/leads (owner only)
router.get('/', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const leads = await col('leads').find({ showroom_id: showroom.id }, { projection: { _id: 0 } })
      .sort({ created_at: -1 }).toArray();

    const carIds = [...new Set(leads.map(l => l.car_id).filter(Boolean))];
    const cars = await col('cars').find({ id: { $in: carIds } }, { projection: { id: 1, title: 1, uuid: 1 } }).toArray();
    const cMap = {};
    for (const c of cars) cMap[c.id] = c;
    for (const l of leads) {
      l.car_title = l.car_id ? (cMap[l.car_id]?.title || null) : null;
      l.car_uuid = l.car_id ? (cMap[l.car_id]?.uuid || null) : null;
    }

    res.json({ data: leads });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch leads' });
  }
});

// PATCH /api/leads/:uuid/stage (owner only)
router.patch('/:uuid/stage', authenticate, requireOwner, async (req, res) => {
  try {
    const { stage } = req.body;
    if (!['new', 'contacted', 'negotiating', 'closed'].includes(stage)) {
      return res.status(400).json({ error: 'Invalid stage' });
    }

    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const result = await col('leads').updateOne(
      { uuid: req.params.uuid, showroom_id: showroom.id },
      { $set: { stage } }
    );
    if (!result.matchedCount) return res.status(404).json({ error: 'Lead not found' });

    res.json({ data: { stage }, message: 'Lead stage updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update lead' });
  }
});

module.exports = router;
