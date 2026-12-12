import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Rotate3d, Layers, MousePointerClick, Languages, ShieldCheck, Wifi, ArrowRight, Mic, Bot, Camera, Box, CalendarCheck } from 'lucide-react';
import { api, normalizeCar } from '../lib/api.js';
import { CarCard } from '../components/Shared.jsx';

const ExteriorViewer = lazy(() => import('../components/ExteriorViewer.jsx'));

const FEATURES = [
  [Rotate3d, '360° exterior', 'Drag to rotate and zoom on any panel.'],
  [Layers, 'Interior view', 'Look around the cabin from your phone.'],
  [MousePointerClick, 'Inspection pins', 'Engine, tyres, paint and dents, verified.'],
  [Languages, 'Urdu and English', 'Ask by voice or text.'],
  [ShieldCheck, 'Trusted answers', 'Only facts from the dealer’s records.'],
  [Wifi, 'Fast on 4G', 'Light pages that open in seconds.'],
];

const STEPS = [
  [Camera, 'Capture', 'Dealer adds specs and photos.'],
  [Box, 'Explore', 'Spin the car and tap pins.'],
  [Bot, 'Ask', 'Zara answers in your language.'],
  [CalendarCheck, 'Book', 'Schedule a video inspection.'],
];

export default function Home() {
  const [cars, setCars] = useState([]);
  useEffect(() => {
    api.get('/cars?sort=new').then((l) => setCars(l.map(normalizeCar))).catch(() => {});
  }, []);
  const hero = cars[0];

  return (
    <>
      <section className="hero">
        <div className="container hero-in">
          <div className="hero-copy">
            <span className="eyebrow">Virtual car showroom</span>
            <h1>
              Inspect the car.<br />
              <span className="grad">Ask it anything.</span>
            </h1>
            <p dir="rtl" className="urdu hero-ur">گاڑی دیکھیں، پوچھیں، اعتماد سے خریدیں</p>
            <p className="lead">Spin it in 360°, step inside, and talk to Zara, your AI advisor, in Urdu or English.</p>
            <div className="hero-cta">
              <Link to={hero ? `/car/${hero.id}` : '/inventory'} className="btn btn-primary btn-lg">Enter showroom <ArrowRight size={18} /></Link>
              <Link to="/inventory" className="btn btn-ghost btn-lg">Browse cars</Link>
            </div>
            <ul className="hero-stats">
              <li><b>360°</b><span>Exterior and cabin</span></li>
              <li><b>24/7</b><span>AI sales advisor</span></li>
              <li><b>3</b><span>Languages</span></li>
            </ul>
          </div>
          <div className="hero-stage">
            <div className="hero-canvas">
              <Suspense fallback={<div className="stage-loading"><div className="spinner" /></div>}>
                <ExteriorViewer hero car={hero || { bodyType: 'sedan', colorHex: '#c9ced6' }} paint="#c9ced6" autoRotate />
              </Suspense>
            </div>
            <div className="floating-card fc-1"><Mic size={15} /> “Is gari ki final demand kya hai?”</div>
            <div className="floating-card fc-2"><Bot size={15} /> “PKR 6,950,000 · 64,000 km”</div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2>From photos to a booked inspection</h2>
          </div>
          <ol className="steps">
            {STEPS.map(([Icon, t, d]) => (
              <li key={t} className="step glass">
                <Icon size={24} />
                <h4>{t}</h4>
                <p>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Features</span>
            <h2>Everything a buyer needs</h2>
          </div>
          <div className="feature-grid">
            {FEATURES.map(([Icon, t, d]) => (
              <article key={t} className="feature glass">
                <span className="feature-ic"><Icon size={22} /></span>
                <h4>{t}</h4>
                <p>{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head row">
            <div>
              <span className="eyebrow">Inventory</span>
              <h2>Featured cars</h2>
            </div>
            <Link to="/inventory" className="btn btn-ghost">View all <ArrowRight size={16} /></Link>
          </div>
          <div className="grid-cars">
            {cars.slice(0, 6).map((c) => <CarCard key={c.id} car={c} />)}
          </div>
          {!cars.length && <p className="muted">Loading cars…</p>}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="cta glass">
            <div>
              <h2>Every dealer is verified</h2>
              <p>We visit each showroom in person before any car is listed.</p>
            </div>
            <Link to="/register" className="btn btn-primary btn-lg">Create free account</Link>
          </div>
        </div>
      </section>
    </>
  );
}
