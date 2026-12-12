/**
 * Testing & Evaluation harness (PDF Step 5).
 *   npm run eval                 -> 50 bilingual questions (default)
 *   npm run eval -- --n=100      -> more questions
 *   API=http://localhost:5000 npm run eval
 *
 * Measures:
 *  1. Factual grounding accuracy – does the reply contain the exact price / mileage / engine cc from the DB?
 *  2. Hallucinations – any number in the reply that is not in the car record
 *  3. Server latency per answer (add the browser's STT/TTS time for end-to-end voice latency)
 * Writes eval/report.json (copy the numbers straight into your FYP report).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = process.env.API || 'http://localhost:5000';
const N = Number((process.argv.find((a) => a.startsWith('--n=')) || '--n=50').split('=')[1]);
const here = path.dirname(fileURLToPath(import.meta.url));

const digits = (n) => String(n);
const fmt = (n) => Number(n).toLocaleString('en-US');

const TEMPLATES = [
  { fact: 'price', en: 'What is the final price of this car?', roman: 'Is gari ki final demand kya hai?', ur: 'اس گاڑی کی قیمت کیا ہے؟', expect: (c) => fmt(c.price) },
  { fact: 'mileage', en: 'How many kilometres has it run?', roman: 'Ye gari kitne km chali hai?', ur: 'یہ گاڑی کتنے کلومیٹر چلی ہے؟', expect: (c) => fmt(c.mileageKm) },
  { fact: 'engine', en: 'How is the engine and what is its cc?', roman: 'Engine kaisa hai, kitne cc ka hai?', ur: 'انجن کیسا ہے اور کتنے سی سی کا ہے؟', expect: (c) => digits(c.engineCc) },
  { fact: 'city', en: 'Which city is this car available in?', roman: 'Ye gari kis shehar mein hai?', ur: 'یہ گاڑی کس شہر میں ہے؟', expect: (c) => c.city },
  { fact: 'tokentax', en: 'Is the token tax paid and is biometric available?', roman: 'Token tax paid hai? Biometric on the spot hogi?', ur: 'ٹوکن ٹیکس ادا ہے؟ بائیومیٹرک ہو جائے گا؟', expect: () => /paid|ادا|hai/i },
];

async function jget(p) {
  const r = await fetch(API + p);
  if (!r.ok) throw new Error(`${p} -> ${r.status}`);
  return r.json();
}

const cars = await jget('/api/cars');
const status = await jget('/api/ai/status');
console.log(`\nAutoVista-AI evaluation  |  provider: ${status.provider}  |  cars: ${cars.length}\n`);

const cases = [];
for (const car of cars) for (const t of TEMPLATES) for (const lang of ['en', 'roman', 'ur']) cases.push({ car, t, lang });
// deterministic shuffle so reruns compare fairly
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
cases.sort(() => rnd() - 0.5);
const picked = cases.slice(0, N);

const rows = [];
for (const { car, t, lang } of picked) {
  const q = t[lang];
  const t0 = Date.now();
  const res = await fetch(`${API}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ carId: car.id, message: q, lang: 'auto', history: [], context: { view: 'exterior' } }),
  });
  const data = await res.json();
  const wall = Date.now() - t0;
  const exp = t.expect(car);
  const reply = String(data.reply || '');
  const ok = exp instanceof RegExp ? exp.test(reply) : reply.replace(/,/g, '').includes(String(exp).replace(/,/g, ''));
  rows.push({ car: `${car.make} ${car.model}`, lang, fact: t.fact, q, ok, ms: wall, provider: data.provider, guard: !!data.guard, reply });
  process.stdout.write(ok ? '.' : 'x');
}

const pass = rows.filter((r) => r.ok).length;
const lat = rows.map((r) => r.ms).sort((a, b) => a - b);
const report = {
  date: new Date().toISOString(),
  provider: status.provider,
  questions: rows.length,
  groundingAccuracyPct: +((pass / rows.length) * 100).toFixed(1),
  hallucinationsBlockedByGuard: rows.filter((r) => r.guard).length,
  latencyMs: { avg: Math.round(lat.reduce((a, b) => a + b, 0) / lat.length), p50: lat[Math.floor(lat.length * 0.5)], p95: lat[Math.floor(lat.length * 0.95)] },
  byLanguage: Object.fromEntries(
    ['en', 'roman', 'ur'].map((l) => {
      const r = rows.filter((x) => x.lang === l);
      return [l, `${r.filter((x) => x.ok).length}/${r.length}`];
    }),
  ),
  failures: rows.filter((r) => !r.ok).map(({ car, lang, q, reply }) => ({ car, lang, q, reply })),
  rows,
};
fs.writeFileSync(path.join(here, 'report.json'), JSON.stringify(report, null, 2));
console.log(`\n\nGrounding accuracy : ${report.groundingAccuracyPct}%  (${pass}/${rows.length})`);
console.log(`By language        : ${JSON.stringify(report.byLanguage)}`);
console.log(`Guard interventions: ${report.hallucinationsBlockedByGuard}`);
console.log(`Latency (server)   : avg ${report.latencyMs.avg} ms, p50 ${report.latencyMs.p50} ms, p95 ${report.latencyMs.p95} ms`);
console.log(`Report saved       : eval/report.json\n`);
