import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { requireUser } from '../middleware/auth.js';

const router = Router();

const publicUser = (u) => ({ id: String(u._id), name: u.name, email: u.email, phone: u.phone, role: u.role });
const sign = (u) => jwt.sign({ id: String(u._id), email: u.email, name: u.name, role: u.role }, config.jwtSecret, { expiresIn: '12h' });

// Customers register themselves. There is NO way to register an admin: the admin is created from server/.env.
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body || {};
    const mail = String(email || '').trim().toLowerCase();
    if (!name || String(name).trim().length < 2) return res.status(400).json({ error: 'Please enter your name' });
    if (!/^\S+@\S+\.\S+$/.test(mail)) return res.status(400).json({ error: 'Please enter a valid email' });
    if (!phone || String(phone).replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Please enter a valid phone number' });
    if (!password || String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    if (await User.findOne({ email: mail })) return res.status(409).json({ error: 'An account with this email already exists' });

    const user = await User.create({
      name: String(name).trim().slice(0, 80),
      email: mail,
      phone: String(phone).trim().slice(0, 30),
      passwordHash: await bcrypt.hash(String(password), 10),
      role: 'customer',
    });
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = await User.findOne({ email: String(email || '').trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

router.get('/me', requireUser, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ error: 'Account no longer exists' });
  res.json({ user: publicUser(user) });
});

export default router;
