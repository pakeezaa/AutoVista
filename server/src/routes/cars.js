import { Router } from 'express';
import mongoose from 'mongoose';
import { Car } from '../models/Car.js';
import { SavedCar } from '../models/index.js';
import { Dealer, dealerSnapshot } from '../models/Dealer.js';
import { requireAdmin, optionalAuth } from '../middleware/auth.js';

const router = Router();

const findCar = (idOrSlug) =>
  mongoose.isValidObjectId(idOrSlug) ? Car.findById(idOrSlug) : Car.findOne({ slug: idOrSlug });

// Guests never receive the dealer's phone number (it is shown only to registered customers, via /api/dealers/:id).
const forViewer = (car, user) => {
  const o = car.toJSON ? car.toJSON() : car;
  if (!user && o.dealer) o.dealer = { name: o.dealer.name, city: o.dealer.city };
  return o;
};

// A car can only be listed under a dealer the admin has verified in person.
async function verifiedDealer(id) {
  if (!id || !mongoose.isValidObjectId(id)) return null;
  const d = await Dealer.findById(id);
  return d && d.status === 'verified' ? d : null;
}
const NEEDS_DEALER = 'Select a dealer that you have verified in person first';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// Public: list with filters
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { q, bodyType, city, maxPrice, sort = 'new' } = req.query;
    const filter = {};
    if (bodyType) filter.bodyType = bodyType;
    if (city) filter.city = city;
    if (maxPrice) filter.price = { $lte: Number(maxPrice) };
    if (q) {
      const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ make: rx }, { model: rx }, { variant: rx }, { city: rx }];
    }
    const sorts = { new: { createdAt: -1 }, 'price-asc': { price: 1 }, 'price-desc': { price: -1 }, mileage: { mileageKm: 1 } };
    const cars = await Car.find(filter).sort(sorts[sort] || sorts.new);
    res.json(cars.map((c) => forViewer(c, req.user)));
  } catch (e) {
    next(e);
  }
});

router.get('/:idOrSlug', optionalAuth, async (req, res, next) => {
  try {
    const car = await findCar(req.params.idOrSlug);
    if (!car) return res.status(404).json({ error: 'Car not found' });
    res.json(forViewer(car, req.user));
  } catch (e) {
    next(e);
  }
});

// ───────────── Admin-only ─────────────
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { dealer: _ignored, dealerRef, ...body } = req.body || {};
    const dealer = await verifiedDealer(dealerRef);
    if (!dealer) return res.status(400).json({ error: NEEDS_DEALER });
    body.dealerRef = dealer._id;
    body.dealer = dealerSnapshot(dealer);
    body.slug = slugify(`${body.make}-${body.model}-${body.year}-${body.city}-${Date.now().toString(36)}`);
    const car = await Car.create(body);
    res.status(201).json(car);
  } catch (e) {
    next(e);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { hotspots, slug, _id, id, dealer: _ignored, dealerRef, ...rest } = req.body || {}; // hotspots are edited via their own endpoints
    if (dealerRef) {
      const dealer = await verifiedDealer(dealerRef);
      if (!dealer) return res.status(400).json({ error: NEEDS_DEALER });
      rest.dealerRef = dealer._id;
      rest.dealer = dealerSnapshot(dealer);
    }
    const car = await Car.findByIdAndUpdate(req.params.id, rest, { new: true, runValidators: true });
    if (!car) return res.status(404).json({ error: 'Car not found' });
    res.json(car);
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await Car.findByIdAndDelete(req.params.id);
    await SavedCar.deleteMany({ car: req.params.id });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// Hotspot builder endpoints (used live by the admin page)
router.post('/:id/hotspots', requireAdmin, async (req, res, next) => {
  try {
    const car = await Car.findById(req.params.id);
    if (!car) return res.status(404).json({ error: 'Car not found' });
    car.hotspots.push(req.body);
    await car.save();
    res.status(201).json(car);
  } catch (e) {
    next(e);
  }
});

router.put('/:id/hotspots/:hid', requireAdmin, async (req, res, next) => {
  try {
    const car = await Car.findById(req.params.id);
    const h = car?.hotspots.id(req.params.hid);
    if (!h) return res.status(404).json({ error: 'Hotspot not found' });
    h.set(req.body);
    await car.save();
    res.json(car);
  } catch (e) {
    next(e);
  }
});

router.delete('/:id/hotspots/:hid', requireAdmin, async (req, res, next) => {
  try {
    const car = await Car.findById(req.params.id);
    if (!car) return res.status(404).json({ error: 'Car not found' });
    car.hotspots.pull({ _id: req.params.hid });
    await car.save();
    res.json(car);
  } catch (e) {
    next(e);
  }
});

export default router;
