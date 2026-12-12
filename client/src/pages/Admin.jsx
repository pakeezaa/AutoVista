import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, LogOut, LayoutDashboard, Car, Inbox, MessageSquare, Store, BadgeCheck, X } from 'lucide-react';
import { api, normalizeCar } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtNum, fmtPrice, carFull } from '../lib/format.js';

const TABS = [
  ['overview', 'Overview', LayoutDashboard],
  ['dealers', 'Dealers', Store],
  ['cars', 'Inventory', Car],
  ['leads', 'Leads', Inbox],
  ['chats', 'AI chats', MessageSquare],
];

export default function Admin() {
  const { user, ready, isAdmin, logout: signOut } = useAuth();
  const [dealers, setDealers] = useState([]);
  const [verifying, setVerifying] = useState(null);
  const [dealerForm, setDealerForm] = useState(null);
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [cars, setCars] = useState([]);
  const [leads, setLeads] = useState([]);
  const [chats, setChats] = useState([]);
  const nav = useNavigate();

  const logout = useCallback(() => {
    signOut();
    nav('/login');
  }, [signOut, nav]);

  const load = useCallback(async () => {
    try {
      const [s, c, l, ch, d] = await Promise.all([api.get('/admin/stats'), api.get('/cars'), api.get('/leads'), api.get('/admin/chats'), api.get('/dealers')]);
      setDealers(d);
      setStats(s);
      setCars(c.map(normalizeCar));
      setLeads(l);
      setChats(ch);
    } catch (e) {
      if (e.status === 401) logout();
    }
  }, [logout]);

  useEffect(() => {
    if (!ready) return;
    if (!user) nav('/login?next=/admin', { replace: true });
    else if (isAdmin) load();
  }, [ready, user, isAdmin, load, nav]);

  if (!ready || !user) return <div className="container page-pad center-msg"><div className="spinner" /></div>;
  if (!isAdmin)
    return (
      <div className="container page-pad center-msg">
        <h2>Admin only</h2>
        <p className="muted">Only the administrator can manage dealers and cars.</p>
        <Link className="btn btn-primary" to="/inventory">Browse cars</Link>
      </div>
    );

  const verifiedCount = dealers.filter((d) => d.status === 'verified').length;
  const delDealer = async (d) => {
    if (!confirm(`Delete ${d.name}?`)) return;
    try { await api.del(`/dealers/${d.id}`); load(); } catch (e) { alert(e.message); }
  };
  const reject = async (d) => {
    const note = prompt(`Why is ${d.name} rejected? Their cars will be marked reserved.`);
    if (note === null) return;
    await api.post(`/dealers/${d.id}/reject`, { inspectionNote: note });
    load();
  };

  const del = async (c) => {
    if (!confirm(`Delete ${carFull(c)}?`)) return;
    await api.del(`/cars/${c.id}`);
    load();
  };
  const setLead = async (l, status) => {
    await api.patch(`/leads/${l.id}`, { status });
    load();
  };

  return (
    <div className="container page-pad">
      <div className="admin-head">
        <div>
          <span className="eyebrow">Admin</span>
          <h1>Dashboard</h1>
        </div>
        <div className="row-gap">
          <button className="btn btn-ghost" onClick={() => setDealerForm({})}><Store size={16} /> Add dealer</button>
          <button className="btn btn-primary" disabled={!verifiedCount} title={verifiedCount ? '' : 'Verify a dealer in person first'} onClick={() => nav('/admin/cars/new')}><Plus size={16} /> Add car</button>
          <button className="btn btn-ghost" onClick={logout}><LogOut size={16} /> Log out</button>
        </div>
      </div>

      <div className="tabs tabs-lg" role="tablist">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} role="tab" aria-selected={tab === k}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && stats && (
        <>
          <div className="stat-grid">
            <Stat k="Cars listed" v={stats.cars} />
            <Stat k="Verified dealers" v={stats.dealers} />
            <Stat k="Waiting for verification" v={stats.pendingDealers} />
            <Stat k="Registered customers" v={stats.customers} />
            <Stat k="Leads captured" v={stats.leads} />
            <Stat k="AI conversations" v={stats.chats} />
            <Stat k="Hallucinations blocked" v={stats.hallucinationsBlocked} hint="LLM answers rejected by the number-grounding guard" />
          </div>
          <h3 className="mt">Evaluation metrics (for your FYP report)</h3>
          <div className="stat-grid">
            <Stat k="Avg. server answer time" v={`${stats.avgServerLatencyMs} ms`} />
            <Stat k="Avg. voice → speech latency" v={stats.avgVoiceLatencyMs ? `${(stats.avgVoiceLatencyMs / 1000).toFixed(2)} s` : '—'} hint="Measured in the browser from end of speech to avatar speaking" />
            <Stat k="Voice replies under 2.5 s" v={stats.voiceUnder2500Pct == null ? '—' : `${stats.voiceUnder2500Pct}%`} />
            <Stat k="LLM-generated answers" v={stats.llmAnswers} />
          </div>
          <p className="muted small">Run <code>npm run eval</code> in <code>/server</code> for the 50-question bilingual grounding test (writes eval/report.json).</p>
        </>
      )}

      {tab === 'dealers' && (
        <>
          <p className="muted">Visit the showroom, check the documents, then press <b>Verify</b>. Cars can only be added for verified dealers.</p>
          <div className="table-wrap glass">
            <table>
              <thead><tr><th>Dealer</th><th>City</th><th>Phone</th><th>Cars</th><th>Status</th><th /></tr></thead>
              <tbody>
                {dealers.map((d) => (
                  <tr key={d.id}>
                    <td><b>{d.name}</b><br /><span className="muted small">{d.ownerName}</span></td>
                    <td>{d.city}</td>
                    <td>{d.phone}</td>
                    <td>{d.carCount}</td>
                    <td>
                      <span className={`pill dl-${d.status}`}>{d.status}</span>
                      {d.inspectionDate && <div className="muted small">visited {new Date(d.inspectionDate).toLocaleDateString()}</div>}
                    </td>
                    <td className="actions">
                      {d.status !== 'verified' && <button className="btn btn-primary btn-sm" onClick={() => setVerifying(d)}><BadgeCheck size={15} /> Verify</button>}
                      {d.status === 'verified' && <button className="btn btn-ghost btn-sm" onClick={() => reject(d)}>Reject</button>}
                      <button className="icon-btn" title="Edit" onClick={() => setDealerForm(d)}><Pencil size={15} /></button>
                      <button className="icon-btn danger" title="Delete" onClick={() => delDealer(d)}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
                {!dealers.length && <tr><td colSpan={6} className="muted">No dealers yet. Press “Add dealer”.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'cars' && (
        <div className="table-wrap glass">
          <table>
            <thead><tr><th>Car</th><th>City</th><th>Price</th><th>Mileage</th><th>Pins</th><th>Status</th><th /></tr></thead>
            <tbody>
              {cars.map((c) => (
                <tr key={c.id}>
                  <td><Link to={`/car/${c.id}`}><b>{carFull(c)}</b></Link></td>
                  <td>{c.city}</td>
                  <td>{fmtPrice(c.price)}</td>
                  <td>{fmtNum(c.mileageKm)} km</td>
                  <td>{c.hotspots.length}</td>
                  <td><span className={`pill st-${c.status}`}>{c.status}</span></td>
                  <td className="actions">
                    <button className="icon-btn" title="Edit & hotspot builder" onClick={() => nav(`/admin/cars/${c.id}`)}><Pencil size={15} /></button>
                    <button className="icon-btn danger" title="Delete" onClick={() => del(c)}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'leads' && (
        <div className="table-wrap glass">
          <table>
            <thead><tr><th>When</th><th>Name</th><th>Phone</th><th>Car</th><th>Type</th><th>Time</th><th>Source</th><th>Status</th></tr></thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id}>
                  <td>{new Date(l.createdAt).toLocaleString()}</td>
                  <td>{l.name}</td>
                  <td>{l.phone}</td>
                  <td>{l.carTitle}</td>
                  <td>{l.type?.replace('_', ' ')}</td>
                  <td>{l.preferredTime || '—'}</td>
                  <td>{l.source}</td>
                  <td>
                    <select value={l.status} onChange={(e) => setLead(l, e.target.value)}>
                      <option value="new">new</option><option value="contacted">contacted</option><option value="closed">closed</option>
                    </select>
                  </td>
                </tr>
              ))}
              {!leads.length && <tr><td colSpan={8} className="muted">No leads yet – book an inspection from a car page.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'chats' && (
        <div className="table-wrap glass">
          <table>
            <thead><tr><th>When</th><th>Car</th><th>Shopper asked</th><th>Avatar replied</th><th>Engine</th><th>ms</th></tr></thead>
            <tbody>
              {chats.map((c) => (
                <tr key={c.id}>
                  <td>{new Date(c.createdAt).toLocaleTimeString()}</td>
                  <td>{c.car ? `${c.car.make} ${c.car.model}` : '—'}</td>
                  <td dir="auto">{c.userText}</td>
                  <td dir="auto" className="clip">{c.reply}</td>
                  <td>{c.provider}{c.guard ? ' 🛡' : ''}</td>
                  <td>{c.latencyMs}{c.voiceLatencyMs ? ` / ${c.voiceLatencyMs}` : ''}</td>
                </tr>
              ))}
              {!chats.length && <tr><td colSpan={6} className="muted">No conversations yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {verifying && <VerifyModal dealer={verifying} onClose={() => setVerifying(null)} onDone={() => { setVerifying(null); load(); }} />}
      {dealerForm && <DealerModal dealer={dealerForm} onClose={() => setDealerForm(null)} onDone={() => { setDealerForm(null); load(); }} />}
    </div>
  );
}

const Stat = ({ k, v, hint }) => (
  <div className="stat glass" title={hint}>
    <span className="muted">{k}</span>
    <b>{v}</b>
  </div>
);

function VerifyModal({ dealer, onClose, onDone }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/dealers/${dealer.id}/verify`, { inspectionDate: date, inspectionNote: note });
      onDone();
    } catch (e2) {
      setErr(e2.message);
    }
  };
  return (
    <div className="modal-back" onClick={onClose} role="dialog" aria-modal="true">
      <form className="modal glass" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="icon-btn modal-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <h3>Verify {dealer.name}</h3>
        <p className="muted">Confirm that you visited this showroom in person. This is shown to customers as “inspected in person”.</p>
        <label>Date of visit<input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} required /></label>
        <label>What did you check?<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} required placeholder="Showroom exists, owner ID and NTN checked, cars seen on site…" /></label>
        {err && <div className="notice">{err}</div>}
        <button className="btn btn-primary btn-block"><BadgeCheck size={16} /> I verified this dealer in person</button>
      </form>
    </div>
  );
}

function DealerModal({ dealer, onClose, onDone }) {
  const [f, setF] = useState({ name: '', ownerName: '', phone: '', whatsapp: '', email: '', address: '', city: '', licenseNo: '', ...dealer });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    try {
      const body = Object.fromEntries(['name', 'ownerName', 'phone', 'whatsapp', 'email', 'address', 'city', 'licenseNo'].map((k) => [k, f[k]]));
      dealer.id ? await api.put(`/dealers/${dealer.id}`, body) : await api.post('/dealers', body);
      onDone();
    } catch (e2) {
      setErr(e2.message);
    }
  };
  return (
    <div className="modal-back" onClick={onClose} role="dialog" aria-modal="true">
      <form className="modal glass" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="icon-btn modal-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <h3>{dealer.id ? 'Edit dealer' : 'Add dealer'}</h3>
        {!dealer.id && <p className="muted">New dealers start as “pending” until you verify them in person.</p>}
        <div className="form-grid">
          <label>Showroom name<input value={f.name} onChange={set('name')} required /></label>
          <label>Owner name<input value={f.ownerName || ''} onChange={set('ownerName')} /></label>
          <label>Phone<input value={f.phone} onChange={set('phone')} required /></label>
          <label>WhatsApp<input value={f.whatsapp || ''} onChange={set('whatsapp')} /></label>
          <label>Email<input type="email" value={f.email || ''} onChange={set('email')} /></label>
          <label>City<input value={f.city} onChange={set('city')} required /></label>
          <label className="span-2">Address<input value={f.address || ''} onChange={set('address')} /></label>
          <label className="span-2">NTN / licence no. (admin only)<input value={f.licenseNo || ''} onChange={set('licenseNo')} /></label>
        </div>
        {err && <div className="notice">{err}</div>}
        <button className="btn btn-primary btn-block">{dealer.id ? 'Save' : 'Add dealer'}</button>
      </form>
    </div>
  );
}
