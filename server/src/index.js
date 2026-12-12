import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { Car } from './models/Car.js';
import { User } from './models/index.js';
import { Dealer, dealerSnapshot } from './models/Dealer.js';
import { seedCars } from './seed/seed.js';
import carsRouter from './routes/cars.js';
import authRouter from './routes/auth.js';
import dealersRouter from './routes/dealers.js';
import savedRouter from './routes/saved.js';
import aiRouter from './routes/ai.js';
import miscRouter, { UPLOAD_DIR } from './routes/misc.js';
import { aiStatus } from './ai/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.clientOrigin.split(','), credentials: true }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1, ai: aiStatus() }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', immutable: true }));
app.use('/api/ai', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }), aiRouter);
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }), authRouter);
app.use('/api/dealers', dealersRouter);
app.use('/api/saved', savedRouter);
app.use('/api/cars', carsRouter);
app.use('/api', miscRouter);

// Serve the built React app in production (npm run build && npm start)
const dist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h' }));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.name === 'ValidationError' ? 400 : err.status || 500;
  res.status(status).json({ error: err.message || 'Server error' });
});

// Databases created before dealer verification existed: give every car a Dealer record.
// They are marked verified so nothing disappears, but the note reminds the admin to re-verify in person.
async function migrateDealers() {
  const cars = await Car.find({ dealerRef: { $exists: false } });
  for (const c of cars) {
    if (!c.dealer?.name) continue;
    let d = await Dealer.findOne({ name: c.dealer.name, city: c.dealer.city });
    if (!d) {
      d = await Dealer.create({
        name: c.dealer.name, phone: c.dealer.phone || '-', city: c.dealer.city || c.city,
        status: 'verified', verifiedAt: new Date(), verifiedBy: 'migration',
        inspectionNote: 'Imported from an older listing - please re-verify in person.',
      });
    }
    await Car.updateOne({ _id: c._id }, { dealerRef: d._id, dealer: dealerSnapshot(d) });
  }
}

async function main() {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  } catch (e) {
    console.error(`\n❌ Could not connect to MongoDB at ${config.mongoUri}\n   ${e.message}\n   → Start MongoDB (or use a MongoDB Atlas URI in server/.env) and run again.\n`);
    process.exit(1);
  }
  console.log('✅ MongoDB connected');

  const adminEmail = config.admin.email.toLowerCase();
  const admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    await User.create({ name: 'Administrator', email: adminEmail, passwordHash: await bcrypt.hash(config.admin.password, 10), role: 'admin' });
    console.log(`👤 Admin created: ${config.admin.email}`);
  } else if (admin.role !== 'admin') {
    admin.role = 'admin';
    admin.name = admin.name || 'Administrator';
    await admin.save();
  }
  await migrateDealers();
  if (config.autoSeed && (await Car.countDocuments()) === 0) {
    console.log(`🌱 Seeded ${await seedCars()} demo cars`);
  }

  const ai = aiStatus();
  app.listen(config.port, () => {
    console.log(`🚗 AutoVista API on http://localhost:${config.port}`);
    console.log(`🤖 AI provider: ${ai.provider}${ai.llm ? '' : ' (built-in rules engine – add a key in server/.env for LLM mode)'} | STT: ${ai.stt ? 'Groq Whisper' : 'browser'} | TTS: ${ai.tts ? 'Edge-TTS' : 'browser'}`);
  });
}

main();
