import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Gauge, Cog, Fuel, MapPin, FileCheck2, ShieldCheck, Users, Sparkles, BadgeCheck, Phone, MessageCircle, Mail, Lock, Store } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORY_META, fmtNum, isUrdu } from '../lib/format.js';

const GRADE_COLOR = { A: '#067647', B: '#B54708', C: '#D92D20' };

export function HotspotDetail({ h, lang, onAsk, onClose }) {
  if (!h) {
    return (
      <div className="hs-detail empty">
        <Sparkles size={18} />
        <div>
          <b>Tap a pin to inspect</b>
          <p>Zara explains each one.</p>
        </div>
      </div>
    );
  }
  const meta = CATEGORY_META[h.category] || CATEGORY_META.feature;
  const ur = lang === 'ur' && h.noteUr;
  return (
    <div className="hs-detail" style={{ '--hs': meta.color }}>
      <div className="hs-detail-head">
        <span className="hs-chip">{meta.label}</span>
        <span className={`sev sev-${h.severity}`}>{h.severity === 'warn' ? 'Needs attention' : h.severity === 'ok' ? 'Verified OK' : 'Info'}</span>
        <button className="link" onClick={onClose}>Close</button>
      </div>
      <h4 dir={ur ? 'rtl' : 'ltr'} className={ur ? 'urdu' : ''}>{ur ? h.titleUr || h.title : h.title}</h4>
      <p dir={ur ? 'rtl' : 'ltr'} className={ur ? 'urdu' : ''}>{ur ? h.noteUr : h.note}</p>
      {h.imageUrl && <img src={h.imageUrl} alt={h.title} loading="lazy" className="hs-img" />}
      <button className="btn btn-ghost btn-sm" onClick={() => onAsk(h)}>Ask Zara about this</button>
    </div>
  );
}

export function SpecsTabs({ car }) {
  const [tab, setTab] = useState('overview');
  const ins = car.inspection || {};
  const rows = [
    ['Engine', ins.engine], ['Paint', ins.paint], ['Tyres', ins.tyres], ['Interior', ins.interior], ['Accident check', ins.accident],
  ];
  return (
    <section className="specs glass">
      <div className="tabs" role="tablist">
        {['overview', 'inspection', 'features'].map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      {tab === 'overview' && (
        <div className="spec-grid">
          <Spec icon={Gauge} k="Mileage" v={`${fmtNum(car.mileageKm)} km`} />
          <Spec icon={Cog} k="Engine" v={`${fmtNum(car.engineCc)} cc · ${car.transmission}`} />
          <Spec icon={Fuel} k="Fuel average" v={car.fuelAverage?.city ? `${car.fuelAverage.city} city / ${car.fuelAverage.highway} hwy km/l` : '—'} />
          <Spec icon={MapPin} k="Location" v={`${car.city} · reg. ${car.registrationCity || car.city}`} />
          <Spec icon={ShieldCheck} k="Auction grade" v={car.auctionGrade || '—'} />
          <Spec icon={Users} k="Owners" v={car.owners} />
          <Spec icon={FileCheck2} k="Token tax" v={car.tokenTaxPaid ? 'Paid' : 'Unpaid'} />
          <Spec icon={FileCheck2} k="Biometric" v={car.biometricAvailable ? 'On the spot' : 'Not available'} />
          <p className="spec-desc">{car.description}</p>
        </div>
      )}
      {tab === 'inspection' && (
        <ul className="inspect">
          {rows.map(([name, s]) =>
            s ? (
              <li key={name}>
                <span className="grade" style={{ '--g': GRADE_COLOR[s.grade] }}>{s.grade}</span>
                <div>
                  <b>{name}</b>
                  <p className="muted">{s.note}</p>
                </div>
              </li>
            ) : null,
          )}
        </ul>
      )}
      {tab === 'features' && (
        <ul className="feat">
          {(car.features || []).map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

const Spec = ({ icon: Icon, k, v }) => (
  <div className="spec">
    <Icon size={16} />
    <div>
      <span className="muted">{k}</span>
      <b>{v}</b>
    </div>
  </div>
);

export { isUrdu };

/** Dealer details shown under the car. Guests see name/city/verified badge; registered customers also get the contact details. */
export function DealerCard({ car }) {
  const { user } = useAuth();
  const loc = useLocation();
  const [d, setD] = useState(null);
  const ref = car.dealerRef;

  useEffect(() => {
    setD(null);
    if (ref) api.get(`/dealers/${ref}`).then(setD).catch(() => setD(null));
  }, [ref, user?.id]);

  const info = d || (car.dealer?.name ? { name: car.dealer.name, city: car.dealer.city, verified: false, contactVisible: false } : null);
  if (!info) return null;
  const next = encodeURIComponent(loc.pathname);
  const wa = (info.whatsapp || info.phone || '').replace(/\D/g, '');

  return (
    <section className="glass dealer-card">
      <div className="dealer-head">
        <span className="feature-ic"><Store size={20} /></span>
        <div>
          <span className="eyebrow">Sold by</span>
          <h3>{info.name}</h3>
          <p className="muted small">{info.city}{info.address && user ? ` · ${info.address}` : ''}</p>
        </div>
        {info.verified && (
          <span className="verified-badge" title="Checked in person by our admin">
            <BadgeCheck size={16} /> Verified dealer
          </span>
        )}
      </div>
      {info.verified && info.inspectionDate && (
        <p className="muted small">Showroom inspected in person on {new Date(info.inspectionDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
      )}

      {info.contactVisible ? (
        <div className="dealer-contact">
          {info.ownerName && <span className="muted small">Contact: {info.ownerName}</span>}
          <div className="row-gap">
            {info.phone && <a className="btn btn-primary btn-sm" href={`tel:${info.phone.replace(/\s/g, '')}`}><Phone size={15} /> {info.phone}</a>}
            {wa && <a className="btn btn-ghost btn-sm" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>}
            {info.email && <a className="btn btn-ghost btn-sm" href={`mailto:${info.email}`}><Mail size={15} /> Email</a>}
          </div>
        </div>
      ) : (
        <div className="dealer-locked">
          <Lock size={16} />
          <span>Register free to see the phone number, WhatsApp and address.</span>
          <Link className="btn btn-primary btn-sm" to={`/register?next=${next}`}>Register</Link>
          <Link className="btn btn-ghost btn-sm" to={`/login?next=${next}`}>Log in</Link>
        </div>
      )}
    </section>
  );
}
