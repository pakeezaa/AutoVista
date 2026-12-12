import { Link, NavLink } from 'react-router-dom';
import { MapPin, Gauge, Fuel, Settings2, Box, ShieldCheck, Heart } from 'lucide-react';
import { fmtNum, fmtPrice, carFull } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSaved } from '../context/SavedContext.jsx';
import SaveButton from './SaveButton.jsx';

/** Lightweight SVG car illustration for cards (keeps the inventory page tiny – no images to download). */
export function CarSilhouette({ type = 'sedan', color = '#c0c4cc' }) {
  const paths = {
    sedan: 'M14 70c2-14 14-22 30-24l26-16c10-6 22-8 34-8h28c14 0 24 4 32 12l18 14c18 2 30 8 34 20v8c0 4-3 6-7 6h-8',
    hatchback: 'M18 70c2-14 12-22 28-24l22-20c8-6 16-8 28-8h40c12 0 22 6 28 16l14 16c18 2 30 8 34 20v8c0 4-3 6-7 6h-8',
    suv: 'M14 72c2-12 8-18 20-20l12-26c4-8 12-12 22-12h96c10 0 16 4 22 12l14 24c18 2 30 8 34 22v8c0 4-3 6-7 6h-8',
  };
  const body = {
    sedan: 'M14 78v-8c2-14 14-22 30-24l26-16c10-6 22-8 34-8h28c14 0 24 4 32 12l18 14c18 2 30 8 34 20v10H14z',
    hatchback: 'M18 78v-8c2-14 12-22 28-24l22-20c8-6 16-8 28-8h40c12 0 22 6 28 16l14 16c18 2 30 8 34 20v8H18z',
    suv: 'M14 80v-8c2-12 8-18 20-20l12-26c4-8 12-12 22-12h96c10 0 16 4 22 12l14 24c18 2 30 8 34 22v8H14z',
  };
  return (
    <svg viewBox="0 0 280 100" className="silhouette" aria-hidden="true">
      <defs>
        <linearGradient id={`pg-${type}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.62" />
        </linearGradient>
      </defs>
      <ellipse cx="140" cy="92" rx="112" ry="6" fill="#000" opacity="0.35" />
      <path d={body[type] || body.sedan} fill={`url(#pg-${type})`} />
      <path d={paths[type] || paths.sedan} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
      <path d="M78 46l12-14c6-4 14-6 24-6h26v20z M146 26h26c10 0 16 4 22 12l8 8h-56z" fill="#0b1018" opacity="0.78" />
      <circle cx="68" cy="80" r="13" fill="#0b0b0d" />
      <circle cx="68" cy="80" r="6.5" fill="#b6bcc6" />
      <circle cx="216" cy="80" r="13" fill="#0b0b0d" />
      <circle cx="216" cy="80" r="6.5" fill="#b6bcc6" />
    </svg>
  );
}

export function CarCard({ car }) {
  return (
    <Link to={`/car/${car.id}`} className="car-card">
      <div className="car-card-media" style={{ '--tint': car.colorHex }}>
        <CarSilhouette type={car.bodyType} color={car.colorHex} />
        <span className="badge"><Box size={12} /> 360° + AI</span>
        <SaveButton carId={car.id} className="on-card" />
        {car.status && car.status !== 'available' && <span className="badge status">{car.status}</span>}
      </div>
      <div className="car-card-body">
        <div className="car-card-title">
          <h3>{car.make} {car.model}</h3>
          <span className="muted">{car.variant} · {car.year}</span>
        </div>
        <div className="price">{fmtPrice(car.price)}</div>
        <ul className="meta">
          <li><Gauge size={14} /> {fmtNum(car.mileageKm)} km</li>
          <li><Fuel size={14} /> {car.fuel}</li>
          <li><Settings2 size={14} /> {car.transmission.split(' ')[0]}</li>
          <li><MapPin size={14} /> {car.city}</li>
        </ul>
        <div className="card-foot">
          <span className="muted"><ShieldCheck size={13} /> Auction grade {car.auctionGrade}</span>
          <span className="link-arrow">Open →</span>
        </div>
      </div>
    </Link>
  );
}

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { drops } = useSaved();
  return (
    <header className="nav">
      <div className="container nav-in">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 64 64"><path d="M8 40c2-10 9-15 18-16l9-7c3-2 7-2 10-1l8 8c5 1 8 4 8 9v4c0 2-2 3-4 3h-3a6 6 0 0 0-12 0H29a6 6 0 0 0-12 0h-3c-3 0-5-1-6-4z" fill="currentColor" /></svg>
          </span>
          AutoVista<span className="brand-ai">AI</span>
        </Link>
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/inventory">Showroom</NavLink>
          {user && !isAdmin && (
            <NavLink to="/saved" className="nav-saved">
              <Heart size={15} /> Saved{drops > 0 && <span className="nav-dot" title="Price dropped on a saved car">{drops}</span>}
            </NavLink>
          )}
          {isAdmin && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <div className="nav-auth">
          {user ? (
            <>
              <span className="nav-user" title={user.email}>{user.name?.split(' ')[0]}</span>
              <button className="btn btn-ghost btn-sm" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">Log in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-in">
        <div>
          <div className="brand">AutoVista<span className="brand-ai">AI</span></div>
          <p>360° showroom with a bilingual AI sales advisor.</p>
        </div>
        <p>Demo inventory is sample data.</p>
      </div>
    </footer>
  );
}

export function carMetaTitle(c) {
  return carFull(c);
}
