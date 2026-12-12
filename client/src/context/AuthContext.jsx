import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, auth } from '../lib/api.js';

const Ctx = createContext(null);
const USER_KEY = 'av_user';

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
};
const writeUser = (u) => {
  try {
    u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (auth.get() ? readUser() : null));
  const [ready, setReady] = useState(!auth.get());

  // Re-check the saved session with the server once on load
  useEffect(() => {
    if (!auth.get()) return;
    api
      .get('/auth/me')
      .then((r) => {
        setUser(r.user);
        writeUser(r.user);
      })
      .catch(() => {
        auth.set(null);
        writeUser(null);
        setUser(null);
      })
      .finally(() => setReady(true));
  }, []);

  const finish = (r) => {
    auth.set(r.token);
    writeUser(r.user);
    setUser(r.user);
    return r.user;
  };
  const login = useCallback(async (email, password) => finish(await api.post('/auth/login', { email, password })), []);
  const register = useCallback(async (data) => finish(await api.post('/auth/register', data)), []);
  const logout = useCallback(() => {
    auth.set(null);
    writeUser(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, login, register, logout, isAdmin: user?.role === 'admin' }), [user, ready, login, register, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
