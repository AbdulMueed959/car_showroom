const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const dns = require('dns');

dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

const MONGO_URL = process.env.MONGO_URL;
const DB_NAME = process.env.MONGO_DB || 'carshowroom';

let client;
let db;

/* ------------------------------------------------------------------ *
 *  Connection
 * ------------------------------------------------------------------ */
async function initDatabase() {
  if (!MONGO_URL) {
    throw new Error('MONGO_URL is not set in the environment (.env)');
  }
  client = new MongoClient(MONGO_URL, {
    serverSelectionTimeoutMS: 15000
  });
  await client.connect();
  db = client.db(DB_NAME);
  await ensureIndexes();
  await seedIfEmpty();
  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDatabase() first.');
  return db;
}

function col(name) {
  return getDb().collection(name);
}

/* ------------------------------------------------------------------ *
 *  Auto-increment integer ids (keeps the numeric-id contract that the
 *  routes and the frontend rely on, e.g. showroom_id / car_id / item_id)
 * ------------------------------------------------------------------ */
async function nextId(name) {
  const doc = await getDb().collection('counters').findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', includeResultMetadata: false }
  );
  return doc.seq;
}

async function ensureIndexes() {
  await Promise.all([
    col('users').createIndex({ email: 1 }, { unique: true }),
    col('users').createIndex({ id: 1 }, { unique: true }),
    col('users').createIndex({ uuid: 1 }, { unique: true }),
    col('showrooms').createIndex({ id: 1 }, { unique: true }),
    col('showrooms').createIndex({ uuid: 1 }, { unique: true }),
    col('showrooms').createIndex({ owner_id: 1 }),
    col('cars').createIndex({ id: 1 }, { unique: true }),
    col('cars').createIndex({ uuid: 1 }, { unique: true }),
    col('cars').createIndex({ showroom_id: 1 }),
    col('car_images').createIndex({ car_id: 1 }),
    col('parts').createIndex({ id: 1 }, { unique: true }),
    col('parts').createIndex({ uuid: 1 }, { unique: true }),
    col('parts').createIndex({ showroom_id: 1 }),
    col('reviews').createIndex({ uuid: 1 }, { unique: true }),
    col('reviews').createIndex({ target_type: 1, target_id: 1 }),
    col('test_drives').createIndex({ uuid: 1 }, { unique: true }),
    col('test_drives').createIndex({ showroom_id: 1 }),
    col('wishlist').createIndex({ user_id: 1 }),
    col('leads').createIndex({ uuid: 1 }, { unique: true }),
    col('leads').createIndex({ showroom_id: 1 }),
    col('analytics').createIndex({ entity_type: 1, entity_id: 1 }),
    col('compare_specs').createIndex({ brand: 1, model: 1, year: 1 })
  ]).catch(() => { /* index races on existing data are non-fatal */ });
}

/* ------------------------------------------------------------------ *
 *  Helpers shared by the routes
 * ------------------------------------------------------------------ */
function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function showroomMap(showroomIds) {
  const ids = [...new Set(showroomIds.filter(v => v != null))];
  if (!ids.length) return {};
  const rows = await col('showrooms').find({ id: { $in: ids } }).toArray();
  const map = {};
  for (const s of rows) map[s.id] = s;
  return map;
}

async function featuredImageMap(carIds) {
  const ids = [...new Set(carIds.filter(v => v != null))];
  if (!ids.length) return {};
  const imgs = await col('car_images')
    .find({ car_id: { $in: ids } })
    .sort({ is_featured: -1, sort_order: 1 })
    .toArray();
  const map = {};
  for (const img of imgs) {
    if (!(img.car_id in map)) map[img.car_id] = img.image_path;
  }
  return map;
}

async function getShowroomByOwner(userId) {
  return col('showrooms').findOne({ owner_id: userId });
}

/* ------------------------------------------------------------------ *
 *  Seeding
 * ------------------------------------------------------------------ */
async function seedIfEmpty() {
  const userCount = await col('users').countDocuments();
  if (userCount > 0) {
    // Compare catalog can still be (re)seeded if missing
    const specsCount = await col('compare_specs').countDocuments();
    if (specsCount === 0) await seedCompareSpecs();
    return;
  }
  console.log('Seeding initial data into MongoDB...');
  await seedData();
  await seedCompareSpecs();
}

async function insertUser(data) {
  const id = await nextId('users');
  const doc = {
    id, uuid: uuidv4(), avatar: null, is_active: 1, is_verified: 0,
    phone: null, role: 'customer',
    created_at: new Date(), updated_at: new Date(),
    ...data
  };
  await col('users').insertOne(doc);
  return id;
}

async function insertShowroom(data) {
  const id = await nextId('showrooms');
  const doc = {
    id, uuid: uuidv4(), description: null, address: null, city: null,
    phone: null, whatsapp: null, email: null, website: null, logo: null,
    cover_image: null, is_verified: 0, is_active: 1, rating: 0, total_reviews: 0,
    created_at: new Date(),
    ...data
  };
  await col('showrooms').insertOne(doc);
  return id;
}

async function insertCar(data) {
  const id = await nextId('cars');
  const doc = {
    id, uuid: uuidv4(), status: 'available', is_featured: 0, views: 0,
    created_at: new Date(), updated_at: new Date(),
    ...data
  };
  await col('cars').insertOne(doc);
  return id;
}

async function insertPart(data) {
  const id = await nextId('parts');
  const doc = {
    id, uuid: uuidv4(), status: 'available', quantity: 1,
    created_at: new Date(), updated_at: new Date(),
    ...data
  };
  await col('parts').insertOne(doc);
  return id;
}

async function seedData() {
  const adminHash = bcrypt.hashSync('Admin@123', 10);
  const ownerHash = bcrypt.hashSync('Owner@123', 10);

  await insertUser({ name: 'Admin User', email: 'admin@showroomhub.com', password_hash: adminHash, role: 'admin', is_verified: 1 });
  const owner1Id = await insertUser({ name: 'Owner One', email: 'owner1@smartshowroom.com', password_hash: ownerHash, role: 'owner', is_verified: 1 });
  const owner2Id = await insertUser({ name: 'Owner Two', email: 'owner2@eliteautos.com', password_hash: ownerHash, role: 'owner', is_verified: 1 });

  const sr1Id = await insertShowroom({ owner_id: owner1Id, name: 'Smart Showroom Hub', city: 'Karachi', whatsapp: '+923001234567', phone: '+923001234567', is_verified: 1 });
  const sr2Id = await insertShowroom({ owner_id: owner2Id, name: 'Elite Autos', city: 'Lahore', whatsapp: '+923007654321', phone: '+923007654321', is_verified: 1 });

  const seedCars = [
    { showroom_id: sr1Id, title: 'Toyota Corolla Altis Grande', brand: 'Toyota', model: 'Corolla', year: 2022, price: 6500000, mileage: 15000, condition: 'used', body_type: 'Sedan', engine_type: 'petrol', transmission: 'automatic', is_featured: 1, registration_city: 'Karachi' },
    { showroom_id: sr1Id, title: 'Honda Civic RS Turbo', brand: 'Honda', model: 'Civic', year: 2023, price: 9500000, mileage: 5000, condition: 'used', body_type: 'Sedan', engine_type: 'petrol', transmission: 'automatic', is_featured: 1, registration_city: 'Karachi' },
    { showroom_id: sr1Id, title: 'Suzuki Alto VXL', brand: 'Suzuki', model: 'Alto', year: 2021, price: 2800000, mileage: 25000, condition: 'used', body_type: 'Hatchback', engine_type: 'petrol', transmission: 'automatic', is_featured: 0, registration_city: 'Karachi' },
    { showroom_id: sr1Id, title: 'Kia Sportage AWD', brand: 'Kia', model: 'Sportage', year: 2023, price: 8500000, mileage: 12000, condition: 'used', body_type: 'SUV', engine_type: 'petrol', transmission: 'automatic', is_featured: 1, registration_city: 'Karachi' },
    { showroom_id: sr1Id, title: 'Honda City Aspire', brand: 'Honda', model: 'City', year: 2022, price: 5200000, mileage: 18000, condition: 'used', body_type: 'Sedan', engine_type: 'petrol', transmission: 'automatic', is_featured: 0, registration_city: 'Karachi' },
    { showroom_id: sr2Id, title: 'Toyota Fortuner Sigma 4', brand: 'Toyota', model: 'Fortuner', year: 2021, price: 15500000, mileage: 45000, condition: 'used', body_type: 'SUV', engine_type: 'diesel', transmission: 'automatic', is_featured: 1, registration_city: 'Lahore' },
    { showroom_id: sr2Id, title: 'Hyundai Tucson AWD', brand: 'Hyundai', model: 'Tucson', year: 2022, price: 8200000, mileage: 22000, condition: 'used', body_type: 'SUV', engine_type: 'petrol', transmission: 'automatic', is_featured: 0, registration_city: 'Lahore' },
    { showroom_id: sr2Id, title: 'Suzuki Swift GLX CVT', brand: 'Suzuki', model: 'Swift', year: 2023, price: 4500000, mileage: 8000, condition: 'used', body_type: 'Hatchback', engine_type: 'petrol', transmission: 'automatic', is_featured: 0, registration_city: 'Lahore' },
    { showroom_id: sr2Id, title: 'BMW 3 Series 320i', brand: 'BMW', model: '3 Series', year: 2021, price: 18000000, mileage: 15000, condition: 'used', body_type: 'Sedan', engine_type: 'petrol', transmission: 'automatic', is_featured: 1, registration_city: 'Lahore' },
    { showroom_id: sr2Id, title: 'Mercedes Benz C200', brand: 'Mercedes', model: 'C-Class', year: 2022, price: 22000000, mileage: 12000, condition: 'used', body_type: 'Sedan', engine_type: 'petrol', transmission: 'automatic', is_featured: 1, registration_city: 'Islamabad' }
  ];

  let order = 0;
  for (const c of seedCars) {
    const carId = await insertCar(c);
    const imgId = await nextId('car_images');
    await col('car_images').insertOne({
      id: imgId, car_id: carId, image_path: '/assets/placeholder-car.svg',
      is_featured: 1, sort_order: order++
    });
  }

  await insertPart({ showroom_id: sr1Id, name: 'OEM LED Headlights', category: 'Exterior', brand: 'Toyota', compatible_vehicle: 'Toyota Corolla 2022', condition: 'new', price: 45000, images: JSON.stringify(['/assets/placeholder-part-headlight.svg']) });
  await insertPart({ showroom_id: sr1Id, name: 'Ceramic Brake Pads', category: 'Brakes', brand: 'Brembo', compatible_vehicle: 'Honda Civic', condition: 'new', price: 12000, images: JSON.stringify(['/assets/placeholder-part-brakes.svg']) });
  await insertPart({ showroom_id: sr1Id, name: 'High Performance Air Filter', category: 'Engine', brand: 'K&N', compatible_vehicle: 'Universal', condition: 'new', price: 8500, images: JSON.stringify(['/assets/placeholder-part-filter.svg']) });
  await insertPart({ showroom_id: sr1Id, name: 'Premium Car Cover', category: 'Accessories', brand: 'AutoX', compatible_vehicle: 'Sedan', condition: 'new', price: 5000, images: JSON.stringify(['/assets/placeholder-part-cover.svg']) });
  await insertPart({ showroom_id: sr2Id, name: '17" Alloy Wheels Set', category: 'Wheels', brand: 'Enkei', compatible_vehicle: 'Universal', condition: 'used', price: 120000, images: JSON.stringify(['/assets/placeholder-part-wheels.svg']) });
}

/* A built-in catalog of cars commonly available in Pakistan
 * (Japanese / Pakistani-assembled / German / Chinese / Korean). */
async function seedCompareSpecs() {
  const catalog = require('./catalog');
  const docs = catalog.map((c, i) => ({
    id: i + 1,
    brand: c.brand,
    model: c.model,
    year: c.year,
    specs: JSON.stringify(c.specs)
  }));
  if (docs.length) await col('compare_specs').insertMany(docs);
  console.log(`Seeded ${docs.length} compare-catalog vehicles.`);
}

module.exports = {
  initDatabase,
  getDb,
  col,
  nextId,
  escapeRegex,
  showroomMap,
  featuredImageMap,
  getShowroomByOwner
};
