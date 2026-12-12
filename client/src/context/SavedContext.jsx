import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const Ctx = createContext(null);

/** Saved (hearted) cars of the logged-in customer + how many of them dropped in price. */
export function SavedProvider({ children }) {
  const { user, isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const nav = useNavigate();
  const loc = useLocation();

  const refresh = useCallback(async () => {
    if (!user || isAdmin) return setItems([]);
    try {
      const r = await api.get('/saved');
      setItems(r.items.map((i) => ({ ...i, car: { ...i.car, id: i.car.id || i.car._id } })));
    } catch {
      setItems([]);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const ids = useMemo(() => new Set(items.map((i) => i.car.id)), [items]);
  const drops = items.filter((i) => i.drop > 0).length;

  const toggle = useCallback(
    async (carId) => {
      if (!user) return nav(`/login?next=${encodeURIComponent(loc.pathname)}`); // guests are sent to log in first
      if (isAdmin) return;
      if (ids.has(carId)) {
        setItems((l) => l.filter((i) => i.car.id !== carId)); // optimistic
        await api.del(`/saved/${carId}`).catch(() => {});
      } else {
        await api.post(`/saved/${carId}`).catch(() => {});
      }
      refresh();
    },
    [user, isAdmin, ids, nav, loc.pathname, refresh],
  );

  const dismiss = useCallback(async (carId) => {
    await api.post(`/saved/${carId}/seen`).catch(() => {});
    refresh();
  }, [refresh]);

  const value = useMemo(() => ({ items, ids, drops, toggle, dismiss, refresh, canSave: !isAdmin }), [items, ids, drops, toggle, dismiss, refresh, isAdmin]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSaved = () => useContext(Ctx);
