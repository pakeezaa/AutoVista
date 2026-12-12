/**
 * RAG grounding helpers.
 * The "retrieval" step is simple on purpose: the car the shopper is viewing IS the knowledge base,
 * so we serialise its database record into a compact fact sheet and inject it into the LLM prompt.
 */

export function carTitle(car) {
  return `${car.year} ${car.make} ${car.model}${car.variant ? ' ' + car.variant : ''}`;
}

export function buildFactSheet(car) {
  const c = car.toObject ? car.toObject() : car;
  return {
    id: String(c._id || c.id),
    title: carTitle(c),
    price_pkr: c.price,
    price_negotiable: !!c.negotiable,
    mileage_km: c.mileageKm,
    engine_cc: c.engineCc,
    fuel: c.fuel,
    transmission: c.transmission,
    body_type: c.bodyType,
    color: c.color,
    city: c.city,
    registration_city: c.registrationCity,
    auction_sheet_grade: c.auctionGrade,
    fuel_average_km_per_litre: c.fuelAverage,
    previous_owners: c.owners,
    token_tax_paid: !!c.tokenTaxPaid,
    biometric_available: !!c.biometricAvailable,
    installments_allowed: c.installmentsAllowed !== false,
    status: c.status,
    description: c.description,
    features: c.features,
    inspection: c.inspection,
    dealer: c.dealer ? { name: c.dealer.name, city: c.dealer.city } : undefined,
    hotspots: (c.hotspots || []).map((h) => ({
      id: String(h._id || h.id),
      view: h.view,
      category: h.category,
      title: h.title,
      note: h.note,
    })),
  };
}

/** Format a PKR amount in all three response languages (always includes the exact full number). */
export function pkr(n, lang = 'en') {
  const full = Number(n).toLocaleString('en-US');
  const lakh = n / 100000;
  const lakhStr = Number.isInteger(lakh) ? String(lakh) : lakh.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  if (lang === 'ur') return `${lakhStr} لاکھ روپے (PKR ${full})`;
  if (lang === 'roman') return `${lakhStr} lakh rupay (PKR ${full})`;
  return `PKR ${full} (${lakhStr} lakh)`;
}

export const km = (n) => Number(n).toLocaleString('en-US');

/**
 * Hallucination guard.
 * Every number >= 100 in the reply must exist somewhere in the car record (or be a lakh/crore
 * conversion of the price). If not, the reply is rejected and the deterministic rules answer is used instead.
 */
export function checkGrounding(reply, car) {
  const c = car.toObject ? car.toObject() : car;
  const haystack = JSON.stringify(c);
  const allowed = new Set();
  for (const m of haystack.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const v = Number(m[0].replace(/,/g, ''));
    if (!Number.isNaN(v)) allowed.add(v);
  }
  // digits inside phone numbers etc.
  (c.dealer?.phone || '').replace(/\D/g, '') && allowed.add(Number((c.dealer.phone || '').replace(/\D/g, '')));

  const bad = [];
  const text = String(reply || '');

  // lakh / crore expressions
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(lakh|lac|lakhs|لاکھ|crore|کروڑ)/gi)) {
    const unit = /crore|کروڑ/i.test(m[2]) ? 10000000 : 100000;
    const value = Number(m[1]) * unit;
    const ok = [...allowed].some((a) => a >= 1000 && Math.abs(a - value) / a < 0.006);
    if (!ok) bad.push(m[0]);
  }
  const stripped = text.replace(/(\d+(?:\.\d+)?)\s*(lakh|lac|lakhs|لاکھ|crore|کروڑ)/gi, '');
  for (const m of stripped.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const v = Number(m[0].replace(/,/g, ''));
    if (Number.isNaN(v) || v < 100) continue;
    if (!allowed.has(v)) bad.push(m[0]);
  }
  return { ok: bad.length === 0, bad };
}
