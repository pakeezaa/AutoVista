import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api, normalizeCar } from '../lib/api.js';
import { CarCard } from '../components/Shared.jsx';

export default function Inventory() {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [body, setBody] = useState('');
  const [city, setCity] = useState('');
  const [sort, setSort] = useState('new');

  useEffect(() => {
    api.get('/cars').then((l) => setCars(l.map(normalizeCar))).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);

  const cities = useMemo(() => [...new Set(cars.map((c) => c.city))].sort(), [cars]);
  const list = useMemo(() => {
    let l = cars.filter((c) => (!body || c.bodyType === body) && (!city || c.city === city));
    if (q) {
      const s = q.toLowerCase();
      l = l.filter((c) => `${c.make} ${c.model} ${c.variant} ${c.city}`.toLowerCase().includes(s));
    }
    const sorters = { new: () => 0, 'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price, mileage: (a, b) => a.mileageKm - b.mileageKm };
    return [...l].sort(sorters[sort]);
  }, [cars, q, body, city, sort]);

  return (
    <div className="container page-pad">
      <div className="section-head">
        <span className="eyebrow">Inventory</span>
        <h1>Choose a car</h1>
      </div>
      <div className="filters glass">
        <label className="search">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search make, model, city…" aria-label="Search" />
        </label>
        <select value={body} onChange={(e) => setBody(e.target.value)} aria-label="Body type">
          <option value="">All body types</option>
          <option value="sedan">Sedan</option>
          <option value="hatchback">Hatchback</option>
          <option value="suv">SUV</option>
        </select>
        <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
          <option value="">All cities</option>
          {cities.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="new">Newest listed</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="mileage">Lowest mileage</option>
        </select>
      </div>
      {loading && <div className="center-msg"><div className="spinner" /></div>}
      {error && <div className="notice">Could not load cars: {error}. Is the backend running?</div>}
      <div className="grid-cars">
        {list.map((c) => <CarCard key={c.id} car={c} />)}
      </div>
      {!loading && !list.length && !error && <p className="muted center-msg">No cars match your filters.</p>}
    </div>
  );
}
