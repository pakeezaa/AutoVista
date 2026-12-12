import { Router } from 'express';
import mongoose from 'mongoose';
import { Dealer, dealerView, dealerSnapshot } from '../models/Dealer.js';
import { Car } from '../models/Car.js';
import { requireAdmin, optionalAuth } from '../middleware/auth.js';

const router = Router();

const FIELDS = ['name', 'ownerName', 'phone', 'whatsapp', 'email', 'address', 'city', 'licenseNo'];
const pick = (body) => Object.fromEntries(FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, typeof body[k] === 'string' ? body[k].trim() : body[k]]));

// ───────────── Admin ─────────────
router.get('/', requireAdmin, async (_req, res, next) => {
  try {
    const dealers = await Dealer.find().sort({ createdAt: -1 });
    const counts = await Car.aggregate([{ $match: { dealerRef: { $ne: null } } }, { $group: { _id: '$dealerRef', n: { $sum: 1 } } }]);
    const byId = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json(dealers.map((d) => ({ ...dealerView(d, { role: 'admin' }), carCount: byId[String(d._id)] || 0 })));
  } catch (e) {
    next(e);
  }
});

// New dealers always start as "pending" – they cannot have cars until verified in person.
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const d = await Dealer.create({ ...pick(req.body || {}), status: 'pending' });
    res.status(201).json(dealerView(d, req.user));
  } catch (e) {
    next(e);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const d = await Dealer.findByIdAndUpdate(req.params.id, pick(req.body || {}), { new: true, runValidators: true });
    if (!d) return res.status(404).json({ error: 'Dealer not found' });
    await Car.updateMany({ dealerRef: d._id }, { dealer: dealerSnapshot(d) }); // keep the copy stored on each car in sync
    res.json(dealerView(d, req.user));
  } catch (e) {
    next(e);
  }
});

// The admin attests that they visited the showroom and checked the documents.
router.post('/:id/verify', requireAdmin, async (req, res, next) => {
  try {
    const { inspectionDate, inspectionNote } = req.body || {};
    if (!inspectionDate || Number.isNaN(Date.parse(inspectionDate))) return res.status(400).json({ error: 'Enter the date of your in-person visit' });
    if (!inspectionNote || String(inspectionNote).trim().length < 10) return res.status(400).json({ error: 'Describe what you checked in person (min. 10 characters)' });
    const d = await Dealer.findByIdAndUpdate(
      req.params.id,
      { status: 'verified', verifiedAt: new Date(), verifiedBy: req.user.email, inspectionDate: new Date(inspectionDate), inspectionNote: String(inspectionNote).trim() },
      { new: true },
    );
    if (!d) return res.status(404).json({ error: 'Dealer not found' });
    res.json(dealerView(d, req.user));
  } catch (e) {
    next(e);
  }
});

router.post('/:id/reject', requireAdmin, async (req, res, next) => {
  try {
    const d = await Dealer.findByIdAndUpdate(
      req.params.id,
      { status: 'rejected', inspectionNote: String(req.body?.inspectionNote || '').trim() || undefined, verifiedAt: null },
      { new: true },
    );
    if (!d) return res.status(404).json({ error: 'Dealer not found' });
    // a rejected dealer's cars disappear from sale until re-verified
    await Car.updateMany({ dealerRef: d._id }, { status: 'reserved' });
    res.json(dealerView(d, req.user));
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    if (await Car.exists({ dealerRef: req.params.id })) return res.status(409).json({ error: 'Remove or reassign this dealer’s cars first' });
    await Dealer.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// ───────────── Public ─────────────
// Guests see name / city / verified badge. Logged-in customers also see phone, WhatsApp, email and address.
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Dealer not found' });
    const d = await Dealer.findById(req.params.id);
    if (!d || (d.status !== 'verified' && req.user?.role !== 'admin')) return res.status(404).json({ error: 'Dealer not found' });
    res.json(dealerView(d, req.user));
  } catch (e) {
    next(e);
  }
});

export default router;
