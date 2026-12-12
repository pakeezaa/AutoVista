import jwt from 'jsonwebtoken';
import { config } from '../config.js';

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

/** Sets req.user when a valid token is present, but never blocks (used for guest vs customer views). */
export function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, config.jwtSecret);
    } catch {
      /* treat as guest */
    }
  }
  next();
}

export function requireUser(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Please log in' });
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    next();
  } catch {
    res.status(401).json({ error: 'Session expired, please log in again' });
  }
}

/** The one and only admin. Customers can never reach these routes. */
export function requireAdmin(req, res, next) {
  requireUser(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    next();
  });
}
