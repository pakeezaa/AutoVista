import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Crosshair, Trash2, Upload, Check } from 'lucide-react';
import { api, normalizeCar } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORY_META, carFull } from '../lib/format.js';

const ExteriorViewer = lazy(() => import('../components/ExteriorViewer.jsx'));
const InteriorViewer = lazy(() => import('../components/InteriorViewer.jsx'));

const BLANK = {
  make: '', model: '', variant: '', year: new Date().getFullYear() - 2, price: 3000000, negotiable: true, installmentsAllowed: true, mileageKm: 40000, engineCc: 1300,
  fuel: 'Petrol', transmission: 'Automatic', bodyType: 'sedan', color: 'White', colorHex: '#e9ebee', city: 'Lahore', registrationCity: 'Lahore',
  auctionGrade: '4', fuelAverage: { city: 10, highway: 15 }, owners: 1, tokenTaxPaid: true, biometricAvailable: true, description: '', features: [],
  inspection: {
    engine: { grade: 'A', note: '' }, paint: { grade: 'A', note: '' }, tyres: { grade: 'A', note: '' }, interior: { grade: 'A', note: '' }, accident: { grade: 'A', note: 'No accident history.' },
  },
  dealerRef: '', status: 'available', hotspots: [],
};
const BLANK_HS = { title: '', titleUr: '', category: 'feature', severity: 'info', note: '', noteUr: '', imageUrl: '' };

export default function CarEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const { isAdmin, ready } = useAuth();
  const [dealers, setDealers] = useState([]);
  const [car, setCar] = useState(isNew ? BLANK : null);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [view, setView] = useState('exterior');
  const [placing, setPlacing] = useState(false);
  const [draft, setDraft] = useState(null); // {view, position|yaw,pitch}
  const [form, setForm] = useState(BLANK_HS);
  const [editId, setEditId] = useState(null);
  const [upInfo, setUpInfo] = useState('');

  useEffect(() => {
    if (!ready) return;
    if (!isAdmin) {
      nav('/login?next=/admin');
      return;
    }
    api.get('/dealers').then((l) => setDealers(l.filter((d) => d.status === 'verified'))).catch(() => {});
    if (!isNew) api.get(`/cars/${id}`).then((c) => setCar(normalizeCar(c))).catch((e) => setError(e.message));
  }, [id, isNew, nav, isAdmin, ready]);

  if (error && !car) return <div className="container page-pad"><div className="notice">{error}</div></div>;
  if (!car) return <div className="container page-pad center-msg"><div className="spinner" /></div>;

  const set = (k) => (e) => setCar((c) => ({ ...c, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value }));
  const setChk = (k) => (e) => setCar((c) => ({ ...c, [k]: e.target.checked }));
  const setNested = (a, b) => (e) => setCar((c) => ({ ...c, [a]: { ...c[a], [b]: e.target.type === 'number' ? Number(e.target.value) : e.target.value } }));
  const setIns = (part, k) => (e) => setCar((c) => ({ ...c, inspection: { ...c.inspection, [part]: { ...c.inspection[part], [k]: e.target.value } } }));

  const save = async () => {
    setError('');
    if (!car.dealerRef) return setError('Select a verified dealer first. Verify the dealer in person from Admin > Dealers.');
    try {
      const payload = { ...car, features: Array.isArray(car.features) ? car.features : String(car.features).split(',').map((s) => s.trim()).filter(Boolean) };
      if (isNew) {
        const created = await api.post('/cars', payload);
        nav(`/admin/cars/${created.id}`, { replace: true });
      } else {
        const updated = normalizeCar(await api.put(`/cars/${car.id}`, payload));
        setCar(updated);
        setSaved('Saved ✓');
        setTimeout(() => setSaved(''), 2000);
      }
    } catch (e) {
      setError(e.message);
    }
  };

  const uploadPano = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.upload('/uploads?kind=panorama', fd);
      setCar((c) => ({ ...c, panoramaUrl: r.url }));
      setUpInfo(`${(r.originalBytes / 1024).toFixed(0)} KB → ${(r.bytes / 1024).toFixed(0)} KB${r.webp ? ' (WebP)' : ''} · remember to press Save`);
      if (!isNew) await api.put(`/cars/${car.id}`, { panoramaUrl: r.url });
    } catch (err) {
      setError(err.message);
    }
  };

  const uploadHsImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.upload('/uploads?kind=image', fd);
      setForm((f) => ({ ...f, imageUrl: r.url }));
    } catch (err) {
      setError(err.message);
    }
  };

  // ───── hotspot builder ─────
  const onPlace = (p) => {
    setDraft(p);
    setPlacing(false);
  };
  const resetHs = () => {
    setDraft(null);
    setForm(BLANK_HS);
    setEditId(null);
    setPlacing(false);
  };
  const pickExisting = (h) => {
    setView(h.view);
    setEditId(h.id);
    setForm({ title: h.title, titleUr: h.titleUr || '', category: h.category, severity: h.severity, note: h.note || '', noteUr: h.noteUr || '', imageUrl: h.imageUrl || '' });
    setDraft(null);
  };
  const saveHotspot = async () => {
    if (!form.title.trim()) return setError('Give the hotspot a title');
    setError('');
    try {
      let res;
      if (editId) {
        const body = { ...form, ...(draft ? (draft.view === 'exterior' ? { view: 'exterior', position: draft.position } : { view: 'interior', yaw: draft.yaw, pitch: draft.pitch }) : {}) };
        res = await api.put(`/cars/${car.id}/hotspots/${editId}`, body);
      } else {
        if (!draft) return setError('Click “Place pin”, then click on the car / panorama first');
        const body = { ...form, ...(draft.view === 'exterior' ? { view: 'exterior', position: draft.position } : { view: 'interior', yaw: draft.yaw, pitch: draft.pitch }) };
        res = await api.post(`/cars/${car.id}/hotspots`, body);
      }
      setCar(normalizeCar(res));
      resetHs();
    } catch (e) {
      setError(e.message);
    }
  };
  const delHotspot = async (h) => {
    const res = await api.del(`/cars/${car.id}/hotspots/${h.id}`);
    setCar(normalizeCar(res));
    if (editId === h.id) resetHs();
  };

  const features = Array.isArray(car.features) ? car.features.join(', ') : car.features;

  return (
    <div className="container page-pad">
      <Link to="/admin" className="back"><ArrowLeft size={16} /> Dashboard</Link>
      <div className="admin-head">
        <h1>{isNew ? 'Add a car' : carFull(car)}</h1>
        <div className="row-gap">
          {saved && <span className="ok-text"><Check size={15} /> {saved}</span>}
          <button className="btn btn-primary" onClick={save}><Save size={16} /> {isNew ? 'Create car' : 'Save changes'}</button>
        </div>
      </div>
      {error && <div className="notice">{error}</div>}

      <div className="editor-grid">
        <section className="glass form-card">
          <h3>Car details</h3>
          <div className="form-grid">
            <label>Make<input value={car.make} onChange={set('make')} /></label>
            <label>Model<input value={car.model} onChange={set('model')} /></label>
            <label>Variant<input value={car.variant || ''} onChange={set('variant')} /></label>
            <label>Year<input type="number" value={car.year} onChange={set('year')} /></label>
            <label>Price (PKR)<input type="number" value={car.price} onChange={set('price')} /></label>
            <label>Mileage (km)<input type="number" value={car.mileageKm} onChange={set('mileageKm')} /></label>
            <label>Engine (cc)<input type="number" value={car.engineCc || ''} onChange={set('engineCc')} /></label>
            <label>Transmission<input value={car.transmission} onChange={set('transmission')} /></label>
            <label>Body type<select value={car.bodyType} onChange={set('bodyType')}><option value="sedan">Sedan</option><option value="hatchback">Hatchback</option><option value="suv">SUV</option></select></label>
            <label>Colour name<input value={car.color || ''} onChange={set('color')} /></label>
            <label>Paint colour<input type="color" value={car.colorHex} onChange={set('colorHex')} /></label>
            <label>City<input value={car.city} onChange={set('city')} /></label>
            <label>Registered in<input value={car.registrationCity || ''} onChange={set('registrationCity')} /></label>
            <label>Auction grade<input value={car.auctionGrade || ''} onChange={set('auctionGrade')} /></label>
            <label>Owners<input type="number" value={car.owners} onChange={set('owners')} /></label>
            <label>Fuel avg city (km/l)<input type="number" value={car.fuelAverage?.city ?? ''} onChange={setNested('fuelAverage', 'city')} /></label>
            <label>Fuel avg highway (km/l)<input type="number" value={car.fuelAverage?.highway ?? ''} onChange={setNested('fuelAverage', 'highway')} /></label>
            <label>Status<select value={car.status} onChange={set('status')}><option>available</option><option>reserved</option><option>sold</option></select></label>
            <label className="span-2">Verified dealer
              <select value={car.dealerRef || ''} onChange={set('dealerRef')}>
                <option value="">Select a verified dealer…</option>
                {dealers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.city}</option>)}
              </select>
              {!dealers.length && <span className="muted small">No verified dealers yet. <Link to="/admin">Add and verify one first</Link>.</span>}
            </label>
          </div>
          <div className="check-row">
            <label><input type="checkbox" checked={!!car.negotiable} onChange={setChk('negotiable')} /> Price negotiable</label>
            <label title="Untick if the dealer only accepts full payment. The installment calculator is hidden on the car page."><input type="checkbox" checked={car.installmentsAllowed !== false} onChange={setChk('installmentsAllowed')} /> Down payment / installments allowed</label>
            <label><input type="checkbox" checked={!!car.tokenTaxPaid} onChange={setChk('tokenTaxPaid')} /> Token tax paid</label>
            <label><input type="checkbox" checked={!!car.biometricAvailable} onChange={setChk('biometricAvailable')} /> Biometric on the spot</label>
          </div>
          <label>Description<textarea rows={3} value={car.description || ''} onChange={set('description')} /></label>
          <label>Features (comma separated)<input value={features} onChange={(e) => setCar((c) => ({ ...c, features: e.target.value }))} /></label>

          <h3 className="mt">Inspection report (the AI quotes this)</h3>
          {['engine', 'paint', 'tyres', 'interior', 'accident'].map((p) => (
            <div className="ins-row" key={p}>
              <b>{p[0].toUpperCase() + p.slice(1)}</b>
              <select value={car.inspection?.[p]?.grade || 'A'} onChange={setIns(p, 'grade')}><option>A</option><option>B</option><option>C</option></select>
              <input value={car.inspection?.[p]?.note || ''} onChange={setIns(p, 'note')} placeholder="Note shown to buyers" />
            </div>
          ))}

          <h3 className="mt">Interior 360° photo</h3>
          <p className="muted small">Upload a 2:1 equirectangular photo (Google Street View / smartphone Panorama). It is converted to WebP for fast loading. Leave empty to use the built-in procedural cabin.</p>
          <label className="upload"><Upload size={16} /> Upload panorama<input type="file" accept="image/*" onChange={uploadPano} hidden /></label>
          {car.panoramaUrl && <p className="small ok-text">Using: {car.panoramaUrl} <button className="link" onClick={() => setCar((c) => ({ ...c, panoramaUrl: '' }))}>remove</button></p>}
          {upInfo && <p className="small muted">{upInfo}</p>}
        </section>

        <section className="glass form-card builder">
          <h3>Hotspot builder</h3>
          {isNew ? (
            <p className="muted">Create the car first, then you can place hotspot pins on its 3D model and 360° cabin photo.</p>
          ) : (
            <>
              <div className="stage-top">
                <div className="seg seg-lg">
                  <button className={view === 'exterior' ? 'on' : ''} onClick={() => { setView('exterior'); setDraft(null); }}>Exterior</button>
                  <button className={view === 'interior' ? 'on' : ''} onClick={() => { setView('interior'); setDraft(null); }}>Interior 360°</button>
                </div>
                <button className={`btn btn-sm ${placing ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPlacing((p) => !p)}>
                  <Crosshair size={15} /> {placing ? 'Click on the model…' : 'Place pin'}
                </button>
              </div>
              <div className={`stage-canvas builder-canvas ${placing ? 'placing' : ''}`}>
                <Suspense fallback={<div className="stage-loading"><div className="spinner" /></div>}>
                  {view === 'exterior' ? (
                    <ExteriorViewer car={car} hotspots={car.hotspots} activeId={editId} onSelect={pickExisting} autoRotate={false} placing={placing} onPlace={onPlace} draft={draft} />
                  ) : (
                    <InteriorViewer car={car} hotspots={car.hotspots} activeId={editId} onSelect={pickExisting} placing={placing} onPlace={onPlace} draft={draft} />
                  )}
                </Suspense>
              </div>
              <p className="muted small">
                {draft ? <b className="ok-text">Pin placed – fill in the details below and save.</b> : editId ? 'Editing a pin. Place a new position to move it, or just change the text.' : 'Press “Place pin”, then click on the car or panorama. Existing pins can be clicked to edit.'}
              </p>

              <div className="form-grid">
                <label>Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Minor scratch – left door" /></label>
                <label>Title (اردو)<input dir="rtl" value={form.titleUr} onChange={(e) => setForm({ ...form, titleUr: e.target.value })} /></label>
                <label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{Object.entries(CATEGORY_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select></label>
                <label>Severity<select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}><option value="ok">OK / verified</option><option value="info">Info</option><option value="warn">Needs attention</option></select></label>
              </div>
              <label>Note (English)<textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
              <label>Note (اردو)<textarea rows={2} dir="rtl" value={form.noteUr} onChange={(e) => setForm({ ...form, noteUr: e.target.value })} /></label>
              <label className="upload"><Upload size={16} /> {form.imageUrl ? 'Replace close-up photo' : 'Attach close-up photo'}<input type="file" accept="image/*" onChange={uploadHsImage} hidden /></label>
              {form.imageUrl && <img className="hs-img" src={form.imageUrl} alt="" />}
              <div className="row-gap">
                <button className="btn btn-primary" onClick={saveHotspot}>{editId ? 'Update hotspot' : 'Add hotspot'}</button>
                {(editId || draft || form.title) && <button className="btn btn-ghost" onClick={resetHs}>Cancel</button>}
              </div>

              <h4 className="mt">Pins on this car ({car.hotspots.length})</h4>
              <ul className="pin-list">
                {car.hotspots.map((h) => (
                  <li key={h.id} className={h.id === editId ? 'on' : ''}>
                    <button className="pin-main" onClick={() => pickExisting(h)}>
                      <span className="dot" style={{ background: (CATEGORY_META[h.category] || {}).color }} />
                      <b>{h.title}</b>
                      <span className="muted small">{h.view}</span>
                    </button>
                    <button className="icon-btn danger" onClick={() => delHotspot(h)} aria-label="Delete pin"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
