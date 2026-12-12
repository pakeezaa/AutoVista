// Same maths as server/src/ai/emi.js (reducing-balance loan). The rate is an assumption the user can change.
export const EMI_DEFAULTS = { downPct: 30, years: 5, rate: 20 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function calcEmi({ price, downPct = EMI_DEFAULTS.downPct, years = EMI_DEFAULTS.years, rate = EMI_DEFAULTS.rate }) {
  downPct = clamp(Number(downPct), 0, 80);
  years = clamp(Number(years), 1, 7);
  rate = clamp(Number(rate), 0, 40);
  const down = Math.round((price * downPct) / 100);
  const principal = price - down;
  const months = Math.round(years * 12);
  const r = rate / 1200;
  const raw = r === 0 ? principal / months : (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1);
  const monthly = Math.round(raw);
  const total = monthly * months;
  return { price, downPct, years, rate, down, principal, months, monthly, total, markup: total - principal };
}

export const pkrFull = (n) => `PKR ${Number(n).toLocaleString('en-US')}`;
