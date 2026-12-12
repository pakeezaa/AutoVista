import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCw, Pause, Play, Zap, CalendarCheck, Sofa, Car as CarIcon } from 'lucide-react';
import { api, normalizeCar } from '../lib/api.js';
import { carFull, fmtPrice } from '../lib/format.js';
import { useAssistant } from '../hooks/useAssistant.js';
import AssistantPanel from '../components/AssistantPanel.jsx';
import BookingModal from '../components/BookingModal.jsx';
import EmiCalculator from '../components/EmiCalculator.jsx';
import SaveButton from '../components/SaveButton.jsx';
import { HotspotDetail, SpecsTabs, DealerCard } from '../components/Showcase.jsx';

const ExteriorViewer = lazy(() => import('../components/ExteriorViewer.jsx'));
const InteriorViewer = lazy(() => import('../components/InteriorViewer.jsx'));

const SWATCHES = [
  ['Original', null],
  ['White', '#e9ebee'],
  ['Black', '#15171c'],
  ['Silver', '#b9bec6'],
  ['Red', '#c0272d'],
  ['Blue', '#2b4a80'],
  ['Green', '#2f6b4f'],
];

const lsGet = (k, d) => {
  try {
    return localStorage.getItem(k) ?? d;
  } catch {
    return d;
  }
};

export default function Showroom() {
  const { id } = useParams();
  const [car, setCar] = useState(null);
  const [error, setError] = useState('');
  const [view, setView] = useState('exterior');
  const [activeId, setActiveId] = useState(null);
  const [focus, setFocus] = useState(null);
  const [paint, setPaint] = useState(null);
  const [auto, setAuto] = useState(true);
  const [lowData, setLowData] = useState(lsGet('av_low', '0') === '1');
  const [booking, setBooking] = useState(false);
  const [emiPreset, setEmiPreset] = useState(null); // set by the AI avatar ("what's my installment?")

  useEffect(() => {
    setCar(null);
    setError('');
    setView('exterior');
    setActiveId(null);
    api.get(`/cars/${id}`).then((c) => setCar(normalizeCar(c))).catch((e) => setError(e.message));
  }, [id]);

  // refs so callbacks always see the latest viewer state without re-creating the assistant
  const live = useRef({});
  live.current = { view, activeId, car };

  const focusHotspot = useCallback((hid) => {
    const h = live.current.car?.hotspots.find((x) => x.id === hid);
    if (!h) return null;
    setView(h.view);
    setActiveId(h.id);
    setFocus({ id: h.id, n: Date.now() });
    setTimeout(() => setFocus(null), 2800);
    return h;
  }, []);

  const onAction = useCallback(
    (a) => {
      if (a.type === 'focus_hotspot') focusHotspot(a.hotspotId);
      else if (a.type === 'set_view') setView(a.view);
      else if (a.type === 'open_booking') setBooking(true);
      else if (a.type === 'show_emi') setEmiPreset({ downPct: a.downPct, years: a.years, rate: a.rate, n: Date.now() });
    },
    [focusHotspot],
  );

  // STATE SYNC: every question carries what the shopper is currently looking at.
  const getContext = useCallback(() => ({ view: live.current.view, activeHotspotId: live.current.activeId }), []);
  const assistant = useAssistant({ car, getContext, onAction });

  const selectHotspot = (h) => {
    setActiveId(h.id);
    setFocus({ id: h.id, n: Date.now() });
    setTimeout(() => setFocus(null), 2800);
    assistant.narrate(h);
  };

  if (error)
    return (
      <div className="container page-pad center-msg">
        <h2>Car not found</h2>
        <p className="muted">{error}</p>
        <Link className="btn btn-primary" to="/inventory">Back to inventory</Link>
      </div>
    );
  if (!car)
    return (
      <div className="container page-pad center-msg">
        <div className="spinner" />
        <p className="muted">Loading showroom…</p>
      </div>
    );

  const active = car.hotspots.find((h) => h.id === activeId);
  const viewHotspots = car.hotspots.filter((h) => h.view === view);

  return (
    <div className="container showroom-page">
      <div className="crumbs">
        <Link to="/inventory" className="back"><ArrowLeft size={16} /> All cars</Link>
        <div className="title-row">
          <div>
            <h1>{carFull(car)}</h1>
            <p className="muted">{car.city} · {car.dealer?.name}</p>
          </div>
          <div className="title-price">
            <div className="price big">{fmtPrice(car.price)}</div>
            <SaveButton carId={car.id} label />
            <button className="btn btn-primary btn-sm" onClick={() => setBooking(true)}><CalendarCheck size={15} /> Book video inspection</button>
          </div>
        </div>
      </div>

      <div className="showroom-grid">
        <div className="stage-col">
          <div className="stage glass">
            <div className="stage-top">
              <div className="seg seg-lg" role="tablist" aria-label="View">
                <button className={view === 'exterior' ? 'on' : ''} onClick={() => setView('exterior')} role="tab" aria-selected={view === 'exterior'}>
                  <CarIcon size={15} /> Exterior 360°
                </button>
                <button className={view === 'interior' ? 'on' : ''} onClick={() => setView('interior')} role="tab" aria-selected={view === 'interior'}>
                  <Sofa size={15} /> Interior 360°
                </button>
              </div>
              <div className="stage-tools">
                {view === 'exterior' && (
                  <button className="icon-btn" onClick={() => setAuto((a) => !a)} title={auto ? 'Pause rotation' : 'Auto-rotate'}>
                    {auto ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                )}
                <button
                  className={`icon-btn ${lowData ? 'on' : ''}`}
                  title="Low-data mode (lighter rendering for slow mobile networks)"
                  onClick={() => {
                    const v = !lowData;
                    setLowData(v);
                    try { localStorage.setItem('av_low', v ? '1' : '0'); } catch { /* ignore */ }
                  }}
                >
                  <Zap size={16} />
                </button>
              </div>
            </div>

            <div className="stage-canvas">
              <Suspense fallback={<div className="stage-loading"><div className="spinner" /></div>}>
                {view === 'exterior' ? (
                  <ExteriorViewer key="ext" car={car} paint={paint} hotspots={viewHotspots} activeId={activeId} onSelect={selectHotspot} focus={focus} autoRotate={auto} lowData={lowData} />
                ) : (
                  <InteriorViewer key="int" car={car} hotspots={viewHotspots} activeId={activeId} onSelect={selectHotspot} focus={focus} lowData={lowData} accent="#d9a15f" />
                )}
              </Suspense>
              {view === 'exterior' && <div className="pano-hint"><RotateCw size={13} /> Drag to rotate · scroll to zoom · tap pins</div>}
            </div>

            {view === 'exterior' && (
              <div className="paint-row">
                <span className="muted small">Paint preview</span>
                {SWATCHES.map(([name, hex]) => (
                  <button
                    key={name}
                    className={`swatch ${paint === hex ? 'on' : ''}`}
                    style={{ background: hex || car.colorHex }}
                    title={name === 'Original' ? `Original – ${car.color}` : name}
                    onClick={() => setPaint(hex)}
                    aria-label={name}
                  >
                    {!hex && <span className="swatch-o">★</span>}
                  </button>
                ))}
              </div>
            )}

            <div className="hs-strip">
              {car.hotspots.map((h) => (
                <button key={h.id} className={`hs-pill ${h.id === activeId ? 'on' : ''} sev-${h.severity}`} onClick={() => { setView(h.view); selectHotspot(h); }}>
                  <span className="dot" /> {h.title}
                </button>
              ))}
            </div>
          </div>

          <HotspotDetail h={active} lang={assistant.lang} onClose={() => setActiveId(null)} onAsk={(h) => assistant.send(`Tell me about: ${h.title}`)} />
          {car.installmentsAllowed !== false && <EmiCalculator car={car} preset={emiPreset} />}
          <DealerCard car={car} />
          <SpecsTabs car={car} />
        </div>

        <div className="assistant-col">
          <AssistantPanel a={assistant} />
        </div>
      </div>

      {booking && <BookingModal car={car} source={assistant.messages.length > 1 ? 'avatar' : 'web'} onClose={() => setBooking(false)} />}
    </div>
  );
}
