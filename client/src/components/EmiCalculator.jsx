import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { calcEmi, EMI_DEFAULTS, pkrFull } from '../lib/emi.js';

const YEARS = [1, 2, 3, 4, 5, 6, 7];

/** `preset` = {downPct, years, rate, n} pushed by the AI avatar; `n` changes every time so repeated questions re-apply. */
export default function EmiCalculator({ car, preset }) {
  const [downPct, setDown] = useState(EMI_DEFAULTS.downPct);
  const [years, setYears] = useState(EMI_DEFAULTS.years);
  const [rate, setRate] = useState(EMI_DEFAULTS.rate);
  const root = useRef(null);

  useEffect(() => {
    if (!preset) return;
    if (preset.downPct != null) setDown(preset.downPct);
    if (preset.years != null) setYears(Math.round(preset.years));
    if (preset.rate != null) setRate(preset.rate);
    root.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [preset]);

  const e = useMemo(() => calcEmi({ price: car.price, downPct, years, rate }), [car.price, downPct, years, rate]);
  const principalPct = Math.round((e.principal / e.total) * 100);

  return (
    <section className="glass emi" id="emi" ref={root}>
      <div className="emi-head">
        <span className="feature-ic"><Calculator size={20} /></span>
        <div>
          <span className="eyebrow">Installment calculator</span>
          <h3>Plan your monthly payment</h3>
        </div>
      </div>

      <div className="emi-grid">
        <div className="emi-controls">
          <label className="emi-field">
            <span className="emi-row"><span>Down payment</span><b>{e.downPct}% · {pkrFull(e.down)}</b></span>
            <input type="range" min={0} max={80} step={1} value={downPct} onChange={(ev) => setDown(Number(ev.target.value))} />
          </label>

          <div className="emi-field">
            <span className="emi-row"><span>Duration</span><b>{years} {years === 1 ? 'year' : 'years'}</b></span>
            <div className="emi-years" role="group" aria-label="Duration in years">
              {YEARS.map((y) => (
                <button key={y} type="button" className={y === years ? 'on' : ''} aria-pressed={y === years} onClick={() => setYears(y)}>{y}</button>
              ))}
            </div>
          </div>

          <label className="emi-field">
            <span className="emi-row"><span>Yearly markup rate</span><b>{rate}%</b></span>
            <input type="range" min={5} max={35} step={0.5} value={rate} onChange={(ev) => setRate(Number(ev.target.value))} />
          </label>
        </div>

        <div className="emi-result">
          <span className="muted small">Monthly installment</span>
          <div className="emi-monthly">{pkrFull(e.monthly)}</div>
          <div className="emi-bar" aria-hidden="true">
            <span style={{ width: `${principalPct}%` }} />
          </div>
          <div className="emi-legend">
            <span><i className="dot-a" /> Car loan {pkrFull(e.principal)}</span>
            <span><i className="dot-b" /> Markup {pkrFull(e.markup)}</span>
          </div>
          <dl className="emi-sum">
            <div><dt>Car price</dt><dd>{pkrFull(e.price)}</dd></div>
            <div><dt>Down payment</dt><dd>{pkrFull(e.down)}</dd></div>
            <div><dt>Total payable (loan)</dt><dd>{pkrFull(e.total)}</dd></div>
          </dl>
        </div>
      </div>

      <p className="emi-note"><Info size={14} /> Estimate only. Banks and leasing companies set their own rate and fees, so confirm with them before you decide.</p>
    </section>
  );
}
