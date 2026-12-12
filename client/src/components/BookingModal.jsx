import { useState } from 'react';
import { X, CheckCircle2, Video, CarFront, PhoneCall } from 'lucide-react';
import { api } from '../lib/api.js';
import { carFull } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';

const TYPES = [
  ['video_inspection', 'Live video inspection', Video],
  ['test_drive', 'Test drive', CarFront],
  ['call_back', 'Call back', PhoneCall],
];

export default function BookingModal({ car, onClose, source = 'web' }) {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '', type: 'video_inspection', preferredTime: '', note: '' });
  const [state, setState] = useState('idle'); // idle | sending | done
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      await api.post('/leads', { ...form, carId: car.id, source });
      setState('done');
    } catch (err) {
      setError(err.message);
      setState('idle');
    }
  };

  return (
    <div className="modal-back" onClick={onClose} role="dialog" aria-modal="true" aria-label="Book an inspection">
      <div className="modal glass" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn modal-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        {state === 'done' ? (
          <div className="modal-done">
            <CheckCircle2 size={44} color="#067647" />
            <h3>Request sent!</h3>
            <p className="muted">{car.dealer?.name || 'The dealer'} will contact you on {form.phone} to confirm your {form.type.replace('_', ' ')}.</p>
            <button className="btn btn-primary" onClick={onClose}>Back to showroom</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h3>Book with {car.dealer?.name || 'the dealer'}</h3>
            <p className="muted">{carFull(car)} · {car.city}</p>
            <div className="type-pick">
              {TYPES.map(([k, label, Icon]) => (
                <button type="button" key={k} className={form.type === k ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, type: k }))}>
                  <Icon size={16} /> {label}
                </button>
              ))}
            </div>
            <label>Your name<input required value={form.name} onChange={set('name')} placeholder="e.g. Ahmed Raza" /></label>
            <label>Phone / WhatsApp<input required value={form.phone} onChange={set('phone')} placeholder="03xx xxxxxxx" inputMode="tel" /></label>
            <label>Preferred time<input value={form.preferredTime} onChange={set('preferredTime')} placeholder="e.g. Tonight 9 pm" /></label>
            <label>Note (optional)<textarea rows={2} value={form.note} onChange={set('note')} placeholder="Anything you want the dealer to show on camera?" /></label>
            {error && <div className="notice">{error}</div>}
            <button className="btn btn-primary btn-block" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send request'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
