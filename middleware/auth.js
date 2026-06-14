const jwt = require('jsonwebtoken');
const { col } = require('../database/init');

const JWT_SECRET = process.env.JWT_SECRET || 'showroom_pro_secret_change_in_production';

async function authenticate(req, res, next) {
  const token = req.cookies.token || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await col('users').findOne(
      { id: decoded.id },
      { projection: { id: 1, uuid: 1, name: 1, email: 1, role: 1, is_active: 1, _id: 0 } }
    );
    if (!user || !user.is_active) return res.status(401).json({ error: 'User not found or inactive' });
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireOwner(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (req.user.role !== 'owner' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Showroom owner access required' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

async function optionalAuth(req, res, next) {
  const token = req.cookies.token || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await col('users').findOne(
      { id: decoded.id },
      { projection: { id: 1, uuid: 1, name: 1, email: 1, role: 1, _id: 0 } }
    );
    req.user = user || null;
  } catch {
    req.user = null;
  }
  next();
}

function generateToken(userId) {
  return jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: '7d' });
}

module.exports = { authenticate, requireOwner, requireAdmin, optionalAuth, generateToken };
