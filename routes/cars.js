const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { col, nextId, escapeRegex, showroomMap, featuredImageMap, getShowroomByOwner } = require('../database/init');
const { authenticate, requireOwner, optionalAuth } = require('../middleware/auth');

// Multer config for multipart form data
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'cars');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${uuidv4()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) cb(null, true);
  else cb(new Error('Images only'));
}});

const INT_FIELDS = ['year', 'price', 'mileage', 'engine_capacity', 'horsepower', 'torque', 'seating_capacity', 'doors', 'airbags'];
const BOOL_FIELDS = ['has_abs', 'has_cruise_control', 'has_sunroof', 'has_navigation', 'has_climate_control', 'has_alloy_wheels', 'has_bluetooth', 'has_reverse_camera', 'has_parking_sensors', 'is_imported', 'is_featured'];

function toBool(v) { return (v === 'true' || v === '1' || v === 1 || v === true) ? 1 : 0; }
function toInt(v) { return (v !== undefined && v !== null && v !== '') ? parseInt(v) : null; }

// GET /api/cars
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { brand, model, year_min, year_max, price_min, price_max, body_type, condition,
            engine_type, transmission, city, showroom_id, featured, search, sort, page = 1, limit = 12 } = req.query;

    const filter = { status: 'available' };
    if (brand) filter.brand = brand;
    if (model) filter.model = { $regex: escapeRegex(model), $options: 'i' };
    if (year_min || year_max) {
      filter.year = {};
      if (year_min) filter.year.$gte = parseInt(year_min);
      if (year_max) filter.year.$lte = parseInt(year_max);
    }
    if (price_min || price_max) {
      filter.price = {};
      if (price_min) filter.price.$gte = parseInt(price_min);
      if (price_max) filter.price.$lte = parseInt(price_max);
    }
    if (body_type) filter.body_type = body_type;
    if (condition) filter.condition = condition;
    if (engine_type) filter.engine_type = engine_type;
    if (transmission) filter.transmission = transmission;
    if (city) filter.registration_city = { $regex: escapeRegex(city), $options: 'i' };
    if (showroom_id) filter.showroom_id = parseInt(showroom_id);
    if (featured === 'true') filter.is_featured = 1;
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ title: rx }, { brand: rx }, { model: rx }];
    }

    const orderMap = {
      price_asc: { price: 1 }, price_desc: { price: -1 },
      year_desc: { year: -1 }, year_asc: { year: 1 },
      newest: { created_at: -1 }, mileage_asc: { mileage: 1 }
    };
    const sortBy = orderMap[sort] || { is_featured: -1, created_at: -1 };

    const pageNum = parseInt(page), limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const total = await col('cars').countDocuments(filter);
    const cars = await col('cars').find(filter, { projection: { _id: 0 } })
      .sort(sortBy).skip(skip).limit(limitNum).toArray();

    const srMap = await showroomMap(cars.map(c => c.showroom_id));
    const imgMap = await featuredImageMap(cars.map(c => c.id));
    for (const c of cars) {
      const s = srMap[c.showroom_id] || {};
      c.showroom_name = s.name || null;
      c.showroom_verified = s.is_verified || 0;
      c.showroom_uuid = s.uuid || null;
      c.showroom_whatsapp = s.whatsapp || null;
      c.showroom_phone = s.phone || null;
      c.showroom_city = s.city || null;
      c.featured_image = imgMap[c.id] || null;
    }

    res.json({ data: { cars, total, page: pageNum, totalPages: Math.ceil(total / limitNum) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch cars' });
  }
});

// GET /api/cars/brands - distinct brands of available cars
// NOTE: must be declared before '/:uuid' so it isn't captured as a uuid.
router.get('/brands', async (req, res) => {
  try {
    const brands = await col('cars').distinct('brand', { status: 'available' });
    res.json({ data: brands.filter(Boolean).sort() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch brands' });
  }
});

// GET /api/cars/:uuid
router.get('/:uuid', optionalAuth, async (req, res) => {
  try {
    const car = await col('cars').findOne({ uuid: req.params.uuid }, { projection: { _id: 0 } });
    if (!car) return res.status(404).json({ error: 'Car not found' });

    const s = await col('showrooms').findOne({ id: car.showroom_id });
    if (s) {
      car.showroom_name = s.name;
      car.showroom_verified = s.is_verified;
      car.showroom_uuid = s.uuid;
      car.showroom_whatsapp = s.whatsapp;
      car.showroom_phone = s.phone;
      car.showroom_address = s.address;
      car.showroom_city = s.city;
      car.showroom_logo = s.logo;
      car.showroom_rating = s.rating;
    }

    car.images = await col('car_images')
      .find({ car_id: car.id }, { projection: { _id: 0, id: 1, image_path: 1, is_featured: 1 } })
      .sort({ sort_order: 1 }).toArray();

    let inWishlist = false;
    if (req.user) {
      inWishlist = !!(await col('wishlist').findOne({ user_id: req.user.id, item_type: 'car', item_id: car.id }));
    }

    res.json({ data: { ...car, inWishlist } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch car' });
  }
});

// POST /api/cars/:uuid/view
router.post('/:uuid/view', optionalAuth, async (req, res) => {
  try {
    const car = await col('cars').findOne({ uuid: req.params.uuid }, { projection: { id: 1, showroom_id: 1 } });
    if (!car) return res.status(404).json({ error: 'Car not found' });

    await col('cars').updateOne({ id: car.id }, { $inc: { views: 1 } });

    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    await col('analytics').insertOne({
      entity_type: 'car', entity_id: car.id, event_type: 'view',
      user_id: req.user?.id || null, ip_address: ip, created_at: new Date()
    });

    res.json({ data: { success: true } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to log view' });
  }
});

// POST /api/cars - create listing (owner only)
router.post('/', authenticate, requireOwner, upload.array('images', 10), async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(404).json({ error: 'Showroom not found' });

    const b = req.body;
    if (!b.title || !b.brand || !b.model || !b.year || !b.price) {
      return res.status(400).json({ error: 'Title, brand, model, year, and price are required' });
    }

    const id = await nextId('cars');
    const uuid = uuidv4();

    const doc = {
      id, uuid, showroom_id: showroom.id,
      title: b.title, brand: b.brand, model: b.model, variant: b.variant || null,
      year: parseInt(b.year), price: parseInt(b.price), mileage: toInt(b.mileage),
      engine_capacity: toInt(b.engine_capacity), engine_type: b.engine_type || null,
      transmission: b.transmission || null, fuel_type: b.fuel_type || null,
      body_type: b.body_type || null, condition: b.condition || 'used',
      registration_city: b.registration_city || null, registration_status: b.registration_status || null,
      exterior_color: b.exterior_color || null, interior_color: b.interior_color || null,
      drive_type: b.drive_type || null, horsepower: toInt(b.horsepower), torque: toInt(b.torque),
      seating_capacity: toInt(b.seating_capacity), doors: toInt(b.doors), airbags: toInt(b.airbags),
      has_abs: toBool(b.has_abs), has_cruise_control: toBool(b.has_cruise_control),
      has_sunroof: toBool(b.has_sunroof), has_navigation: toBool(b.has_navigation),
      has_climate_control: toBool(b.has_climate_control), has_alloy_wheels: toBool(b.has_alloy_wheels),
      has_bluetooth: toBool(b.has_bluetooth), has_reverse_camera: toBool(b.has_reverse_camera),
      has_parking_sensors: toBool(b.has_parking_sensors),
      insurance_status: b.insurance_status || null, warranty_status: b.warranty_status || null,
      tax_paid: b.tax_paid || null, assembly_type: b.assembly_type || null,
      is_imported: toBool(b.is_imported), description: b.description || null,
      status: b.status || 'available', is_featured: 0, views: 0,
      no_of_owners: toInt(b.no_of_owners),
      created_at: new Date(), updated_at: new Date()
    };
    await col('cars').insertOne(doc);

    if (req.files && req.files.length > 0) {
      const imgs = [];
      for (let i = 0; i < req.files.length; i++) {
        imgs.push({
          id: await nextId('car_images'), car_id: id,
          image_path: `/uploads/cars/${req.files[i].filename}`,
          is_featured: i === 0 ? 1 : 0, sort_order: i
        });
      }
      await col('car_images').insertMany(imgs);
    }

    res.json({ data: { uuid, id }, message: 'Car created successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create listing' });
  }
});

// PUT /api/cars/:uuid - update (owner only)
router.put('/:uuid', authenticate, requireOwner, upload.array('images', 10), async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const car = await col('cars').findOne({ uuid: req.params.uuid, showroom_id: showroom.id }, { projection: { id: 1 } });
    if (!car) return res.status(404).json({ error: 'Car not found' });

    const fields = [
      'title', 'brand', 'model', 'variant', 'year', 'price', 'mileage', 'engine_capacity', 'engine_type', 'transmission',
      'fuel_type', 'body_type', 'condition', 'registration_city', 'registration_status', 'exterior_color', 'interior_color', 'drive_type',
      'horsepower', 'torque', 'seating_capacity', 'doors', 'airbags', 'no_of_owners', 'has_abs', 'has_cruise_control', 'has_sunroof', 'has_navigation',
      'has_climate_control', 'has_alloy_wheels', 'has_bluetooth', 'has_reverse_camera', 'has_parking_sensors', 'insurance_status',
      'warranty_status', 'tax_paid', 'assembly_type', 'is_imported', 'description', 'status', 'is_featured'
    ];

    const update = {};
    for (const field of fields) {
      if (typeof req.body[field] !== 'undefined') {
        let value = req.body[field];
        if (INT_FIELDS.includes(field) || field === 'no_of_owners') value = toInt(value);
        else if (BOOL_FIELDS.includes(field)) value = toBool(value);
        update[field] = value;
      }
    }

    if (Object.keys(update).length) {
      update.updated_at = new Date();
      await col('cars').updateOne({ id: car.id }, { $set: update });
    }

    if (req.files && req.files.length > 0) {
      await col('car_images').deleteMany({ car_id: car.id });
      const imgs = [];
      for (let i = 0; i < req.files.length; i++) {
        imgs.push({
          id: await nextId('car_images'), car_id: car.id,
          image_path: `/uploads/cars/${req.files[i].filename}`,
          is_featured: i === 0 ? 1 : 0, sort_order: i
        });
      }
      await col('car_images').insertMany(imgs);
    }

    res.json({ data: null, message: 'Car updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update car' });
  }
});

// DELETE /api/cars/:uuid
router.delete('/:uuid', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });

    const car = await col('cars').findOne({ uuid: req.params.uuid, showroom_id: showroom.id }, { projection: { id: 1 } });
    if (!car) return res.status(404).json({ error: 'Car not found' });

    await col('cars').deleteOne({ id: car.id });
    await col('car_images').deleteMany({ car_id: car.id });
    res.json({ data: null, message: 'Car deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete car' });
  }
});

// PATCH /api/cars/:uuid/status
router.patch('/:uuid/status', authenticate, requireOwner, async (req, res) => {
  try {
    const showroom = await getShowroomByOwner(req.user.id);
    if (!showroom) return res.status(403).json({ error: 'Access denied' });
    const { status } = req.body;
    if (!['available', 'sold', 'paused'].includes(status)) return res.status(400).json({ error: 'Invalid status' });

    const result = await col('cars').updateOne(
      { uuid: req.params.uuid, showroom_id: showroom.id },
      { $set: { status, updated_at: new Date() } }
    );
    if (!result.matchedCount) return res.status(404).json({ error: 'Car not found' });
    res.json({ data: { status }, message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

module.exports = router;
