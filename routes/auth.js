const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { col, nextId } = require('../database/init');
const { authenticate, generateToken } = require('../middleware/auth');

const PUBLIC_USER = { projection: { _id: 0, id: 1, uuid: 1, name: 1, email: 1, role: 1, avatar: 1 } };

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password are required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const cleanEmail = email.toLowerCase().trim();
    const existing = await col('users').findOne({ email: cleanEmail }, { projection: { id: 1 } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 12);
    const id = await nextId('users');
    const uuid = uuidv4();

    await col('users').insertOne({
      id, uuid, name: name.trim(), email: cleanEmail, phone: phone || null,
      password_hash: hash, role: 'customer', avatar: null, is_active: 1, is_verified: 0,
      created_at: new Date(), updated_at: new Date()
    });

    const token = generateToken(id);
    const user = await col('users').findOne({ id }, PUBLIC_USER);

    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'lax' });
    res.json({ data: { user, token }, message: 'Registration successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/register-owner
router.post('/register-owner', async (req, res) => {
  try {
    const { name, email, phone, password, showroom_name, city, address } = req.body;
    if (!name || !email || !password || !showroom_name || !city) {
      return res.status(400).json({ error: 'Name, email, password, showroom name, and city are required' });
    }
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const cleanEmail = email.toLowerCase().trim();
    const existing = await col('users').findOne({ email: cleanEmail }, { projection: { id: 1 } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 12);
    const userId = await nextId('users');
    await col('users').insertOne({
      id: userId, uuid: uuidv4(), name: name.trim(), email: cleanEmail, phone: phone || null,
      password_hash: hash, role: 'owner', avatar: null, is_active: 1, is_verified: 0,
      created_at: new Date(), updated_at: new Date()
    });

    const showroomId = await nextId('showrooms');
    await col('showrooms').insertOne({
      id: showroomId, uuid: uuidv4(), owner_id: userId, name: showroom_name.trim(),
      description: null, address: address || null, city: city.trim(),
      phone: null, whatsapp: null, email: null, website: null, logo: null, cover_image: null,
      is_verified: 0, is_active: 1, rating: 0, total_reviews: 0, created_at: new Date()
    });

    const token = generateToken(userId);
    const user = await col('users').findOne({ id: userId }, PUBLIC_USER);

    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'lax' });
    res.json({ data: { user, token }, message: 'Owner registration successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Owner registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const user = await col('users').findOne({ email: email.toLowerCase().trim(), is_active: 1 });
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

    const token = generateToken(user.id);
    const userData = { id: user.id, uuid: user.uuid, name: user.name, email: user.email, role: user.role, avatar: user.avatar };

    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'lax' });
    res.json({ data: { user: userData, token }, message: 'Login successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token', { path: '/', sameSite: 'lax' });
  res.json({ data: null, message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await col('users').findOne(
      { id: req.user.id },
      { projection: { _id: 0, id: 1, uuid: 1, name: 1, email: 1, phone: 1, role: 1, avatar: 1, created_at: 1 } }
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    const showroom = await col('showrooms').findOne({ owner_id: req.user.id });
    if (showroom) {
      user.showroom_id = showroom.id;
      user.showroom_uuid = showroom.uuid;
      user.showroom_name = showroom.name;
      user.showroom_verified = showroom.is_verified;
    }
    res.json({ data: user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

module.exports = router;
