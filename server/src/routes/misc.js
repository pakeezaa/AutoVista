import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Car } from '../models/Car.js';
import { Lead, ChatLog, User } from '../models/index.js';
import { Dealer } from '../models/Dealer.js';
import { requireAdmin } from '../middleware/auth.js';

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');

// sharp is optional: when present, uploads are converted to WebP (low-bandwidth 360° loading for Pakistani 4G)
let sharp = null;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.warn('[uploads] sharp not installed – images will be stored as uploaded (no WebP conversion).');
}

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// ───────────── Leads (test-drive / video-inspection bookings) ─────────────
router.post('/leads', async (req, res, next) => {
  try {
    const { carId, name, phone, type, preferredTime, note, source } = req.body || {};
    if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });
    const car = carId ? await Car.findById(carId) : null;
    const lead = await Lead.create({
      car: car?._id,
      carTitle: car ? `${car.year} ${car.make} ${car.model}` : undefined,
      name: String(name).slice(0, 80),
      phone: String(phone).slice(0, 30),
      type,
      preferredTime,
      note: note ? String(note).slice(0, 400) : undefined,
      source,
    });
    res.status(201).json(lead);
  } catch (e) {
    next(e);
  }
});

router.get('/leads', requireAdmin, async (_req, res) => res.json(await Lead.find().sort({ createdAt: -1 }).limit(200)));
router.patch('/leads/:id', requireAdmin, async (req, res) =>
  res.json(await Lead.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true })),
);

// ───────────── Admin: chat logs + evaluation stats ─────────────
router.get('/admin/chats', requireAdmin, async (_req, res) =>
  res.json(await ChatLog.find().sort({ createdAt: -1 }).limit(100).populate('car', 'make model year')),
);

router.get('/admin/stats', requireAdmin, async (_req, res) => {
  const [cars, leads, chats, dealers, pendingDealers, customers] = await Promise.all([
    Car.countDocuments(),
    Lead.countDocuments(),
    ChatLog.countDocuments(),
    Dealer.countDocuments({ status: 'verified' }),
    Dealer.countDocuments({ status: 'pending' }),
    User.countDocuments({ role: 'customer' }),
  ]);
  const agg = await ChatLog.aggregate([
    {
      $group: {
        _id: null,
        avgLatency: { $avg: '$latencyMs' },
        avgVoice: { $avg: '$voiceLatencyMs' },
        guarded: { $sum: { $cond: [{ $ifNull: ['$guard', false] }, 1, 0] } },
        llm: { $sum: { $cond: [{ $regexMatch: { input: '$provider', regex: /^(groq|gemini|openai)$/ } }, 1, 0] } },
        under25: { $sum: { $cond: [{ $and: [{ $gt: ['$voiceLatencyMs', 0] }, { $lt: ['$voiceLatencyMs', 2500] }] }, 1, 0] } },
        voiceCount: { $sum: { $cond: [{ $gt: ['$voiceLatencyMs', 0] }, 1, 0] } },
      },
    },
  ]);
  const a = agg[0] || {};
  res.json({
    cars,
    leads,
    chats,
    dealers,
    pendingDealers,
    customers,
    avgServerLatencyMs: Math.round(a.avgLatency || 0),
    avgVoiceLatencyMs: Math.round(a.avgVoice || 0),
    voiceUnder2500Pct: a.voiceCount ? Math.round((a.under25 / a.voiceCount) * 100) : null,
    llmAnswers: a.llm || 0,
    hallucinationsBlocked: a.guarded || 0,
  });
});

// ───────────── Media upload (panorama / hotspot photo) ─────────────
router.post('/uploads', requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'file is required' });
    const kind = req.query.kind === 'panorama' ? 'panorama' : 'image';
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const id = crypto.randomBytes(8).toString('hex');
    let name;
    let bytes = req.file.size;
    if (sharp) {
      name = `${kind}-${id}.webp`;
      const img = sharp(req.file.buffer).rotate().resize({ width: kind === 'panorama' ? 4096 : 1280, withoutEnlargement: true });
      const out = await img.webp({ quality: kind === 'panorama' ? 76 : 80 }).toBuffer();
      bytes = out.length;
      await fs.writeFile(path.join(UPLOAD_DIR, name), out);
    } else {
      const ext = path.extname(req.file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
      name = `${kind}-${id}${ext}`;
      await fs.writeFile(path.join(UPLOAD_DIR, name), req.file.buffer);
    }
    res.status(201).json({ url: `/uploads/${name}`, bytes, originalBytes: req.file.size, webp: !!sharp });
  } catch (e) {
    next(e);
  }
});

export default router;
