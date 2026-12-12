import mongoose from 'mongoose';
import { config } from '../config.js';
import { Car } from '../models/Car.js';
import { Dealer, dealerSnapshot } from '../models/Dealer.js';
import { SEED_CARS } from './cars.js';

// Extra (sample) details for the demo dealers. Replace with your own real dealers via the Admin > Dealers tab.
const INFO = {
  'Karachi Auto Gallery': { ownerName: 'Imran Siddiqui', address: 'Shahrah-e-Faisal, Karachi', email: 'info@karachiautogallery.example', licenseNo: 'NTN-1234567-1' },
  'Jail Road Motors': { ownerName: 'Usman Butt', address: 'Jail Road, Lahore', email: 'sales@jailroadmotors.example', licenseNo: 'NTN-2345678-2' },
  'G-8 Car Point': { ownerName: 'Faisal Mehmood', address: 'G-8 Markaz, Islamabad', email: 'hello@g8carpoint.example', licenseNo: 'NTN-3456789-3' },
  'Mall Road Autos': { ownerName: 'Adnan Qureshi', address: 'Mall Road, Lahore', email: 'contact@mallroadautos.example', licenseNo: 'NTN-4567890-4' },
  'Faisalabad Car Hub': { ownerName: 'Tariq Javed', address: 'Canal Road, Faisalabad', email: 'team@fsdcarhub.example', licenseNo: 'NTN-5678901-5' },
  'Khalid Bin Waleed Motors': { ownerName: 'Khalid Raza', address: 'Khalid Bin Waleed Road, Karachi', email: 'khalid@kbwmotors.example', licenseNo: 'NTN-6789012-6' },
  'Blue Area Prestige Cars': { ownerName: 'Hamza Sheikh', address: 'Blue Area, Islamabad', email: 'prestige@bluearea.example', licenseNo: 'NTN-7890123-7' },
};

// Demo: these dealers only accept full payment, so their cars show no calculator.
const NO_INSTALLMENTS = new Set(['Faisalabad Car Hub', 'Mall Road Autos']);

export async function seedCars({ reset = false } = {}) {
  if (reset) {
    await Car.deleteMany({});
    await Dealer.deleteMany({});
  }
  const cache = new Map();
  const cars = [];
  for (const c of SEED_CARS) {
    const key = c.dealer.name;
    if (!cache.has(key)) {
      const d =
        (await Dealer.findOne({ name: key })) ||
        (await Dealer.create({
          ...c.dealer,
          ...(INFO[key] || {}),
          whatsapp: c.dealer.phone,
          status: 'verified',
          verifiedAt: new Date(),
          verifiedBy: 'seed',
          inspectionDate: new Date(),
          inspectionNote: 'Sample data - marked verified for the demo.',
        }));
      cache.set(key, d);
    }
    const d = cache.get(key);
    cars.push({ ...c, installmentsAllowed: !NO_INSTALLMENTS.has(key), dealerRef: d._id, dealer: dealerSnapshot(d) });
  }
  await Car.insertMany(cars);
  return cars.length;
}

// `npm run seed`  -> wipes cars + dealers and inserts the demo inventory
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  await mongoose.connect(config.mongoUri);
  const n = await seedCars({ reset: true });
  console.log(`✅ Seeded ${n} cars into ${config.mongoUri}`);
  await mongoose.disconnect();
}
