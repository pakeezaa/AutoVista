import { Router } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import { Car } from '../models/Car.js';
import { ChatLog } from '../models/index.js';
import { answer, aiStatus } from '../ai/index.js';
import { transcribe, synthesize } from '../ai/speech.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

router.get('/status', (_req, res) => res.json(aiStatus()));

router.post('/chat', async (req, res, next) => {
  try {
    const { carId, message, history = [], context = {}, lang = 'auto', sessionId } = req.body || {};
    if (!message || typeof message !== 'string') return res.status(400).json({ error: 'message is required' });
    if (!mongoose.isValidObjectId(carId)) return res.status(400).json({ error: 'valid carId is required' });
    const car = await Car.findById(carId);
    if (!car) return res.status(404).json({ error: 'Car not found' });

    const result = await answer({ car, message: message.slice(0, 500), history, context, langPref: lang });
    const log = await ChatLog.create({
      car: car._id,
      sessionId,
      userText: message,
      reply: result.reply,
      language: result.language,
      provider: result.provider,
      action: result.action,
      grounded: result.grounded,
      guard: result.guard,
      latencyMs: result.latencyMs,
    });
    res.json({ ...result, logId: log.id });
  } catch (e) {
    next(e);
  }
});

// client reports "end of speech -> avatar starts speaking" latency so it can be shown in the admin evaluation panel
router.post('/metrics', async (req, res) => {
  const { logId, voiceLatencyMs } = req.body || {};
  if (mongoose.isValidObjectId(logId) && Number.isFinite(voiceLatencyMs)) {
    await ChatLog.findByIdAndUpdate(logId, { voiceLatencyMs: Math.round(voiceLatencyMs) });
  }
  res.json({ ok: true });
});

router.post('/stt', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'audio file is required' });
    const text = await transcribe({ buffer: req.file.buffer, mimetype: req.file.mimetype, language: req.body.lang });
    res.json({ text });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message, fallback: e.status === 501 });
  }
});

router.post('/tts', async (req, res) => {
  try {
    const { text, lang } = req.body || {};
    if (!text) return res.status(400).json({ error: 'text is required' });
    const mp3 = await synthesize({ text, lang });
    res.set('Content-Type', 'audio/mpeg').send(mp3);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message, fallback: e.status === 501 });
  }
});

export default router;
