import { Router } from 'express';
import mongoose from 'mongoose';
import { Car } from '../models/Car.js';
import { SavedCar } from '../models/index.js';
import { requireUser } from '../middleware/auth.js';

const router = Router();
router.use(requireUser);

const ok = (id) => mongoose.isValidObjectId(id);

// The customer's saved list. `drop` > 0 means the admin lowered the price since the customer saved (or last dismissed) it.
router.get('/', async (req, res, next) => {
  try {
    const rows = await SavedCar.find({ user: req.user.id }).sort({ createdAt: -1 }).populate('car');
    const items = rows
      .filter((r) => r.car) // car was deleted
      .map((r) => {
        const car = r.car.toJSON();
        return { car, savedAt: r.createdAt, priceWhenSaved: r.priceWhenSaved, drop: Math.max(0, r.priceWhenSaved - car.price), rise: Math.max(0, car.price - r.priceWhenSaved) };
      });
    res.json({ items, drops: items.filter((i) => i.drop > 0).length });
  } catch (e) {
    next(e);
  }
});

// Save (idempotent)
router.post('/:carId', async (req, res, next) => {
  try {
    if (!ok(req.params.carId)) return res.status(404).json({ error: 'Car not found' });
    const car = await Car.findById(req.params.carId);
    if (!car) return res.status(404).json({ error: 'Car not found' });
    await SavedCar.updateOne({ user: req.user.id, car: car._id }, { $setOnInsert: { priceWhenSaved: car.price } }, { upsert: true });
    res.status(201).json({ ok: true });
  } catch (e) {
    next(e);
  }
});

router.delete('/:carId', async (req, res, next) => {
  try {
    if (ok(req.params.carId)) await SavedCar.deleteOne({ user: req.user.id, car: req.params.carId });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// "Got it": forget the old price so the badge disappears until the next change.
router.post('/:carId/seen', async (req, res, next) => {
  try {
    const car = ok(req.params.carId) && (await Car.findById(req.params.carId));
    if (!car) return res.status(404).json({ error: 'Car not found' });
    await SavedCar.updateOne({ user: req.user.id, car: car._id }, { priceWhenSaved: car.price });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
