/**
 * Car-financing (EMI) maths. Reducing-balance loan, the way Pakistani banks and leasing companies quote it.
 * Only used for cars where the admin ticked "Installments allowed".
 * The same formula lives in client/src/lib/emi.js (the calculator widget).
 * The rate is an ASSUMPTION the shopper can change; real rates depend on the bank / leasing company.
 */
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

/** Pull "20% down", "5 saal", "10 lakh advance", "18% markup" out of a free-text question (English / Roman Urdu / Urdu). */
export function parseEmiRequest(text, price) {
  const t = String(text || '');
  const out = {};
  const y = t.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|saal|sal|سال)/i);
  const mo = t.match(/(\d+)\s*(?:months?|mahine|mahinay|maah|مہین)/i);
  if (y) out.years = Number(y[1]);
  else if (mo) out.years = Number(mo[1]) / 12;

  const DOWN = /(down|advance|deposit|dp\b|ڈاؤن|ایڈوانس)/i;
  const RATE = /(rate|markup|mark-up|interest|profit|byaj|سود|مارک)/i;
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent|فیصد)/gi)) {
    // the keyword right after the number wins ("18% markup"), then the one right before ("markup 18%")
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 14);
    const before = t.slice(Math.max(0, m.index - 14), m.index);
    const kind = RATE.test(after) ? 'rate' : DOWN.test(after) ? 'down' : RATE.test(before) ? 'rate' : DOWN.test(before) ? 'down' : null;
    if (kind === 'rate') out.rate = Number(m[1]);
    else if (kind === 'down') out.downPct = Number(m[1]);
  }
  const lakh = t.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|lakhs|لاکھ)/i);
  if (lakh && DOWN.test(t) && out.downPct == null && price) out.downPct = ((Number(lakh[1]) * 100000) / price) * 100;
  if (out.downPct != null) out.downPct = Math.round(clamp(out.downPct, 0, 80) * 10) / 10;
  if (out.years != null) out.years = clamp(out.years, 1, 7);
  if (out.rate != null) out.rate = clamp(out.rate, 0, 40);
  return out;
}
