export const fmtNum = (n) => Number(n || 0).toLocaleString('en-US');

export function fmtPrice(n) {
  const lakh = n / 100000;
  if (lakh >= 100) return `PKR ${(lakh / 100).toFixed(2).replace(/\.?0+$/, '')} crore`;
  return `PKR ${lakh.toFixed(2).replace(/\.?0+$/, '')} lakh`;
}

export const carName = (c) => `${c.make} ${c.model}`;
export const carFull = (c) => `${c.year} ${c.make} ${c.model}${c.variant ? ' ' + c.variant : ''}`;
export const isUrdu = (t = '') => /[؀-ۿ]/.test(t);

export const CATEGORY_META = {
  engine: { label: 'Engine', color: '#6d4ce0' },
  tyre: { label: 'Tyres', color: '#475467' },
  paint: { label: 'Paint', color: '#0E9F8E' },
  dent: { label: 'Dent / Scratch', color: '#D97706' },
  infotainment: { label: 'Infotainment', color: '#2f80ed' },
  interior: { label: 'Interior', color: '#C11574' },
  odometer: { label: 'Odometer', color: '#0E9F8E' },
  feature: { label: 'Feature', color: '#6d4ce0' },
  document: { label: 'Document', color: '#475467' },
};
