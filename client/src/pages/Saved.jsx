import { Link } from 'react-router-dom';
import { Heart, TrendingDown, Trash2, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSaved } from '../context/SavedContext.jsx';
import { carFull, fmtPrice } from '../lib/format.js';
import { pkrFull } from '../lib/emi.js';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Saved() {
  const { user, ready } = useAuth();
  const { items, toggle, dismiss, refresh } = useSaved();
  const nav = useNavigate();

  useEffect(() => {
    if (ready && !user) nav('/login?next=/saved', { replace: true });
  }, [ready, user, nav]);
  useEffect(() => {
    refresh(); // pick up price changes made while the tab was open
  }, [refresh]);

  if (!ready || !user) return <div className="container page-pad center-msg"><div className="spinner" /></div>;

  return (
    <div className="container page-pad">
      <span className="eyebrow">Your list</span>
      <h1>Saved cars</h1>
      {!items.length ? (
        <div className="empty glass">
          <Heart size={28} />
          <h3>Nothing saved yet</h3>
          <p className="muted">Tap the heart on any car. If its price drops, you will see it here.</p>
          <Link className="btn btn-primary" to="/inventory">Browse cars</Link>
        </div>
      ) : (
        <div className="saved-list">
          {items.map(({ car, drop, rise }) => (
            <article key={car.id} className={`saved-row glass ${drop ? 'has-drop' : ''}`}>
              <Link to={`/car/${car.id}`} className="saved-main">
                <h3>{carFull(car)}</h3>
                <p className="muted small">{car.city} · {car.mileageKm?.toLocaleString('en-US')} km</p>
                <div className="price">{fmtPrice(car.price)}</div>
                {drop > 0 && <span className="drop-badge"><TrendingDown size={15} /> Price dropped by {pkrFull(drop)}</span>}
                {rise > 0 && <span className="muted small">Price went up by {pkrFull(rise)}</span>}
                {car.status && car.status !== 'available' && <span className="pill st-reserved">{car.status}</span>}
              </Link>
              <div className="saved-actions">
                {(drop > 0 || rise > 0) && (
                  <button className="btn btn-ghost btn-sm" onClick={() => dismiss(car.id)}><Check size={15} /> Got it</button>
                )}
                <button className="icon-btn danger" title="Remove" aria-label="Remove from saved" onClick={() => toggle(car.id)}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
