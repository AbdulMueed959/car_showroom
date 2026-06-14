const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { col, nextId } = require('../database/init');
const { authenticate, requireOwner, requireAdmin } = require('../middleware/auth');

// Recompute a showroom's average rating + review count from approved reviews
async function recomputeShowroomRating(showroomId) {
  const reviews = await col('reviews')
    .find({ target_type: 'showroom', target_id: showroomId, is_approved: 1 }, { projection: { rating: 1 } })
    .toArray();
  const count = reviews.length;
  const avg = count ? reviews.reduce((s, r) => s + (r.rating || 0), 0) / count : 0;
  await col('showrooms').updateOne(
    { id: showroomId },
    { $set: { rating: Math.round(avg * 10) / 10, total_reviews: count } }
  );
}

// POST /api/reviews
router.post('/', authenticate, async (req, res) => {
  try {
    const { target_type, target_uuid, rating, title, body, images } = req.body;
    if (!['car', 'showroom'].includes(target_type) || !target_uuid || !rating) {
      return res.status(400).json({ error: 'Invalid review data' });
    }
    const ratingNum = parseInt(rating);
    if (ratingNum < 1 || ratingNum > 5) return res.status(400).json({ error: 'Rating must be between 1 and 5' });

    let target_id;
    if (target_type === 'car') {
      const car = await col('cars').findOne({ uuid: target_uuid }, { projection: { id: 1 } });
      if (!car) return res.status(404).json({ error: 'Car not found' });
      target_id = car.id;
    } else {
      const showroom = await col('showrooms').findOne({ uuid: target_uuid }, { projection: { id: 1 } });
      if (!showroom) return res.status(404).json({ error: 'Showroom not found' });
      target_id = showroom.id;
    }

    const uuid = uuidv4();
    const id = await nextId('reviews');
    await col('reviews').insertOne({
      id, uuid, user_id: req.user.id, target_type, target_id, rating: ratingNum,
      title: title || null, body: body || null,
      images: Array.isArray(images) ? JSON.stringify(images) : (images || null),
      is_approved: 1, reply: null, reply_at: null, created_at: new Date()
    });

    if (target_type === 'showroom') await recomputeShowroomRating(target_id);

    res.json({ data: { uuid }, message: 'Review submitted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

// GET /api/reviews
router.get('/', async (req, res) => {
  try {
    const { target_type, target_uuid } = req.query;
    if (!target_type || !target_uuid) return res.status(400).json({ error: 'Missing target type or uuid' });

    let target_id;
    if (target_type === 'car') {
      const car = await col('cars').findOne({ uuid: target_uuid }, { projection: { id: 1 } });
      if (!car) return res.json({ data: [] });
      target_id = car.id;
    } else {
      const showroom = await col('showrooms').findOne({ uuid: target_uuid }, { projection: { id: 1 } });
      if (!showroom) return res.json({ data: [] });
      target_id = showroom.id;
    }

    const reviews = await col('reviews')
      .find({ target_type, target_id, is_approved: 1 }, { projection: { _id: 0 } })
      .sort({ created_at: -1 }).toArray();

    const userIds = [...new Set(reviews.map(r => r.user_id))];
    const users = await col('users').find({ id: { $in: userIds } }, { projection: { id: 1, name: 1, avatar: 1 } }).toArray();
    const uMap = {};
    for (const u of users) uMap[u.id] = u;
    for (const r of reviews) {
      r.user_name = uMap[r.user_id]?.name || 'User';
      r.user_avatar = uMap[r.user_id]?.avatar || null;
    }

    res.json({ data: reviews });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// PATCH /api/reviews/:uuid/reply (owner)
router.patch('/:uuid/reply', authenticate, requireOwner, async (req, res) => {
  try {
    const { reply } = req.body;
    if (!reply) return res.status(400).json({ error: 'Reply content required' });

    const review = await col('reviews').findOne({ uuid: req.params.uuid }, { projection: { target_type: 1, target_id: 1 } });
    if (!review) return res.status(404).json({ error: 'Review not found' });

    let isOwner = false;
    const showroom = await col('showrooms').findOne({ owner_id: req.user.id }, { projection: { id: 1 } });
    if (showroom) {
      if (review.target_type === 'showroom' && review.target_id === showroom.id) isOwner = true;
      if (review.target_type === 'car') {
        const car = await col('cars').findOne({ id: review.target_id, showroom_id: showroom.id }, { projection: { id: 1 } });
        if (car) isOwner = true;
      }
    }

    if (!isOwner) return res.status(403).json({ error: 'Access denied' });

    await col('reviews').updateOne({ uuid: req.params.uuid }, { $set: { reply, reply_at: new Date() } });
    res.json({ data: null, message: 'Reply added successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add reply' });
  }
});

// DELETE /api/reviews/:uuid (admin)
router.delete('/:uuid', authenticate, requireAdmin, async (req, res) => {
  const review = await col('reviews').findOne({ uuid: req.params.uuid }, { projection: { target_type: 1, target_id: 1 } });
  await col('reviews').deleteOne({ uuid: req.params.uuid });
  if (review && review.target_type === 'showroom') await recomputeShowroomRating(review.target_id);
  res.json({ data: null, message: 'Review deleted' });
});

module.exports = router;
