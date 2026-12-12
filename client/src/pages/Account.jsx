import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Account({ mode = 'login' }) {
  const isReg = mode === 'register';
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const q = next ? `?next=${encodeURIComponent(next)}` : '';

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const u = isReg ? await register(form) : await login(form.email, form.password);
      nav(next || (u.role === 'admin' ? '/admin' : '/inventory'), { replace: true });
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  };

  return (
    <div className="container page-pad">
      <form className="login glass" onSubmit={submit}>
        <span className="feature-ic"><UserRound size={22} /></span>
        <h2>{isReg ? 'Create your account' : 'Welcome back'}</h2>
        <p className="muted">{isReg ? 'Register to see verified dealer contact details.' : 'Log in to continue.'}</p>
        {isReg && <label>Full name<input value={form.name} onChange={set('name')} required autoComplete="name" /></label>}
        <label>Email<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
        {isReg && <label>Phone<input type="tel" value={form.phone} onChange={set('phone')} required placeholder="03xx xxxxxxx" autoComplete="tel" /></label>}
        <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={isReg ? 6 : undefined} autoComplete={isReg ? 'new-password' : 'current-password'} /></label>
        {err && <div className="notice">{err}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Please wait…' : isReg ? 'Register' : 'Log in'}</button>
        <p className="muted small center">
          {isReg ? <>Already registered? <Link to={`/login${q}`}>Log in</Link></> : <>New here? <Link to={`/register${q}`}>Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}
