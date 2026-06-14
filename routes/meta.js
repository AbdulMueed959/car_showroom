const express = require('express');
const router = express.Router();

/* Built-in option lists for the car/part listing forms.
 * The showroom owner only selects from these; the frontend dropdowns
 * are populated from GET /api/meta/options. */

const MODELS_BY_BRAND = {
  Toyota: ['Corolla', 'Yaris', 'Camry', 'Fortuner', 'Hilux Revo', 'Land Cruiser', 'Prado', 'Prius', 'Aqua', 'Vitz', 'Passo', 'Rush', 'Avanza'],
  Honda: ['Civic', 'City', 'BR-V', 'HR-V', 'Accord', 'Vezel', 'Fit', 'N-Box', 'N-Wgn'],
  Suzuki: ['Alto', 'Cultus', 'Swift', 'Wagon R', 'Mehran', 'Bolan', 'Ravi', 'Every', 'Jimny', 'Ciaz'],
  Kia: ['Picanto', 'Sportage', 'Sorento', 'Stonic', 'Carnival', 'Cerato'],
  Hyundai: ['Tucson', 'Elantra', 'Sonata', 'Santa Fe', 'Porter', 'Ioniq'],
  Nissan: ['Dayz', 'Note', 'Juke', 'Sunny', 'Patrol', 'Leaf', 'X-Trail'],
  BMW: ['3 Series', '5 Series', '7 Series', 'X1', 'X3', 'X5', 'X7'],
  Mercedes: ['A-Class', 'C-Class', 'E-Class', 'S-Class', 'GLA', 'GLC', 'GLE'],
  Audi: ['A3', 'A4', 'A6', 'A8', 'Q2', 'Q5', 'Q7', 'e-tron'],
  MG: ['MG3', 'ZS', 'HS', 'GT', 'ZS EV'],
  Haval: ['H6', 'Jolion', 'H9'],
  Changan: ['Alsvin', 'Oshan X7', 'Karvaan', 'M9'],
  DFSK: ['Glory 580', 'Glory 500', 'C Series'],
  Proton: ['Saga', 'X70'],
  BYD: ['Atto 3', 'Seal', 'Dolphin'],
  Other: []
};

const OPTIONS = {
  brands: Object.keys(MODELS_BY_BRAND),
  models_by_brand: MODELS_BY_BRAND,
  body_types: ['Sedan', 'Hatchback', 'SUV', 'Crossover', 'MPV', 'Coupe', 'Convertible', 'Pickup', 'Van', 'Wagon', 'Mini Van'],
  conditions: ['new', 'used'],
  transmissions: ['manual', 'automatic', 'cvt', 'amt'],
  fuel_types: ['petrol', 'diesel', 'hybrid', 'electric', 'cng', 'lpg'],
  engine_types: ['petrol', 'diesel', 'hybrid', 'electric'],
  drive_types: ['FWD', 'RWD', 'AWD', '4WD'],
  registration_cities: ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Unregistered'],
  registration_statuses: ['Registered', 'Unregistered', 'Applied'],
  assembly_types: ['Local', 'Imported'],
  insurance_statuses: ['None', 'Third Party', 'Comprehensive'],
  warranty_statuses: ['None', 'Manufacturer Warranty', 'Showroom Warranty'],
  tax_options: ['Paid', 'Unpaid', 'On Token'],
  colors: ['White', 'Black', 'Silver', 'Grey', 'Red', 'Blue', 'Brown', 'Green', 'Gold', 'Maroon', 'Beige', 'Other'],
  seating_capacities: [2, 4, 5, 7, 8, 9],
  owners_options: [1, 2, 3, 4, '5+'],
  year_range: { min: 1990, max: new Date().getFullYear() + 1 },
  feature_flags: [
    { key: 'has_abs', label: 'ABS' },
    { key: 'has_cruise_control', label: 'Cruise Control' },
    { key: 'has_sunroof', label: 'Sunroof' },
    { key: 'has_navigation', label: 'Navigation' },
    { key: 'has_climate_control', label: 'Climate Control' },
    { key: 'has_alloy_wheels', label: 'Alloy Wheels' },
    { key: 'has_bluetooth', label: 'Bluetooth' },
    { key: 'has_reverse_camera', label: 'Reverse Camera' },
    { key: 'has_parking_sensors', label: 'Parking Sensors' }
  ],
  // Parts section options
  part_categories: ['Engine', 'Brakes', 'Suspension', 'Transmission', 'Electrical', 'Exterior', 'Interior', 'Wheels', 'Lighting', 'Filters', 'Accessories', 'Other'],
  part_conditions: ['new', 'used', 'refurbished'],
  delivery_options: ['Pickup', 'Local Delivery', 'Nationwide Courier']
};

// GET /api/meta/options
router.get('/options', (req, res) => {
  res.json({ data: OPTIONS });
});

module.exports = router;
