// Demo inventory (sample data inspired by the PakWheels/Kaggle dataset – replace with your own cars or import the CSV).
// Exterior hotspot anchors per body type (x,y,z in model space: +z = front of car, +x = right side).
const ANCHORS = {
  sedan: { bonnet: [0, 1.02, 1.5], fender: [-0.95, 0.8, 1.9], door: [-0.95, 0.84, 0], tyre: [0.98, 0.36, 1.4], rear: [0, 0.66, -2.4] },
  hatchback: { bonnet: [0, 0.98, 1.2], fender: [-0.87, 0.78, 1.6], door: [-0.87, 0.8, 0.1], tyre: [0.9, 0.33, 1.15], rear: [0, 0.72, -1.99] },
  suv: { bonnet: [0, 1.14, 1.6], fender: [-1.01, 0.92, 1.9], door: [-1.01, 0.97, 0], tyre: [1.03, 0.43, 1.45], rear: [0, 0.78, -2.4] },
};
const GRADE_UR = { A: 'بہترین', B: 'اچھی', C: 'قدرے توجہ طلب' };
const pos = ([x, y, z]) => ({ x, y, z });

function hotspotsFor(c) {
  const a = ANCHORS[c.bodyType];
  const ins = c.inspection;
  const list = [
    {
      view: 'exterior', category: 'engine', severity: ins.engine.grade === 'C' ? 'warn' : 'ok',
      title: 'Engine bay', titleUr: 'انجن',
      note: `Engine condition: grade ${ins.engine.grade}. ${ins.engine.note}`,
      noteUr: `انجن کی حالت ${GRADE_UR[ins.engine.grade]} ہے۔`,
      position: pos(a.bonnet),
    },
    c.dent
      ? {
          view: 'exterior', category: 'dent', severity: 'warn',
          title: c.dent.title, titleUr: c.dent.titleUr, note: c.dent.note, noteUr: c.dent.noteUr,
          position: pos(c.dent.spot === 'fender' ? a.fender : a.door),
        }
      : {
          view: 'exterior', category: 'paint', severity: 'ok',
          title: 'Body panels – original paint', titleUr: 'باڈی پینل – اصلی پینٹ',
          note: `Paint condition: grade ${ins.paint.grade}. ${ins.paint.note}`,
          noteUr: `پینٹ کی حالت ${GRADE_UR[ins.paint.grade]} ہے، کوئی ری پینٹ نہیں۔`,
          position: pos(a.door),
        },
    {
      view: 'exterior', category: 'tyre', severity: ins.tyres.grade === 'C' ? 'warn' : 'ok',
      title: 'Tyres & alloy rims', titleUr: 'ٹائر اور الائے رمز',
      note: `Tyre condition: grade ${ins.tyres.grade}. ${ins.tyres.note}`,
      noteUr: `ٹائر ${GRADE_UR[ins.tyres.grade]} حالت میں ہیں۔`,
      position: pos(a.tyre),
    },
    {
      view: 'exterior', category: 'paint', severity: c.rearWarn ? 'warn' : 'ok',
      title: 'Rear bumper', titleUr: 'پچھلا بمپر', note: c.rearNote,
      noteUr: c.rearWarn ? 'پچھلے بمپر پر معمولی ٹچ اپ ہے۔' : 'پچھلا بمپر اصلی پینٹ میں ہے۔',
      position: pos(a.rear),
    },
    {
      view: 'interior', category: 'infotainment', severity: 'info',
      title: 'Infotainment screen', titleUr: 'انفوٹینمنٹ اسکرین', note: c.infotainment,
      noteUr: 'انفوٹینمنٹ اسکرین بالکل ٹھیک کام کر رہی ہے۔', yaw: 0, pitch: -8,
    },
    {
      view: 'interior', category: 'odometer', severity: 'ok',
      title: 'Odometer', titleUr: 'میٹر',
      note: `Odometer reads ${c.mileageKm.toLocaleString('en-US')} km and matches the auction sheet / service history.`,
      noteUr: `میٹر پر ${c.mileageKm.toLocaleString('en-US')} کلومیٹر ہیں اور آکشن شیٹ سے میچ کرتے ہیں۔`,
      yaw: 22, pitch: -12,
    },
    {
      view: 'interior', category: 'interior', severity: ins.interior.grade === 'C' ? 'warn' : 'ok',
      title: 'Rear seats', titleUr: 'پچھلی سیٹیں',
      note: `Interior condition: grade ${ins.interior.grade}. ${ins.interior.note}`,
      noteUr: `اندرونی حالت ${GRADE_UR[ins.interior.grade]} ہے۔`, yaw: 180, pitch: -16,
    },
    {
      view: 'interior', category: 'interior', severity: 'info',
      title: 'Front seat', titleUr: 'اگلی سیٹ', note: c.seatNote,
      noteUr: 'اگلی سیٹیں صاف ستھری ہیں۔', yaw: -92, pitch: -10,
    },
  ];
  return list;
}

const D = (name, phone, city) => ({ name, phone, city });

const RAW = [
  {
    make: 'Toyota', model: 'Corolla', variant: 'Altis Grande 1.8 CVT', year: 2020, price: 6950000, mileageKm: 64000, engineCc: 1798,
    transmission: 'Automatic', bodyType: 'sedan', color: 'Super White', colorHex: '#e9ebee', city: 'Karachi', registrationCity: 'Karachi',
    auctionGrade: '4.5', fuelAverage: { city: 10, highway: 15 }, owners: 1, negotiable: true,
    description: 'Single-owner Corolla Altis Grande, company maintained with complete service history. Genuine paint, biometric available.',
    features: ['Sunroof', 'Leather seats', 'Cruise control', 'Push start', 'Rear camera', '7-inch touchscreen', 'Dual-zone climate'],
    inspection: {
      engine: { grade: 'A', note: 'Oil changed at 60,000 km; no leaks, smooth idle.' },
      paint: { grade: 'A', note: 'Genuine paint on all panels (measured with paint meter).' },
      tyres: { grade: 'B', note: 'Tyres have roughly 60% tread left; alloy rims clean.' },
      interior: { grade: 'A', note: 'Leather is clean, no tears or odours.' },
      accident: { grade: 'A', note: 'No accident history.' },
    },
    dent: { spot: 'door', title: 'Minor scratch – left rear door', titleUr: 'بائیں پچھلے دروازے پر خراش',
      note: 'Light 6 cm clear-coat scratch on the left rear door. Can be polished out; no dent or filler.', noteUr: 'بائیں پچھلے دروازے پر معمولی خراش ہے، ڈینٹ نہیں ہے۔' },
    rearNote: 'Original rear bumper paint, no touch-up.', infotainment: '7-inch touchscreen with Apple CarPlay and Android Auto, rear camera works fine.',
    seatNote: 'Leather seats with light driver-side bolster wear only.',
    dealer: D('Karachi Auto Gallery', '+92 300 1234567', 'Karachi'),
  },
  {
    make: 'Honda', model: 'Civic', variant: 'Oriel 1.8 i-VTEC CVT', year: 2018, price: 6150000, mileageKm: 71000, engineCc: 1799,
    transmission: 'Automatic', bodyType: 'sedan', color: 'Modern Steel', colorHex: '#6e7783', city: 'Lahore', registrationCity: 'Lahore',
    auctionGrade: '4', fuelAverage: { city: 9, highway: 14 }, owners: 2, negotiable: true,
    description: 'Well-kept Civic Oriel from Jail Road, Lahore. Rear bumper has a documented touch-up; everything else is original.',
    features: ['Sunroof', 'Paddle shifters', 'Keyless entry', 'LED headlights', 'Cruise control', 'ABS + EBD'],
    inspection: {
      engine: { grade: 'A', note: 'Serviced regularly, strong pickup, no warning lights.' },
      paint: { grade: 'B', note: 'Original except rear bumper (touch-up).' },
      tyres: { grade: 'B', note: 'Tyres at about 50% tread.' },
      interior: { grade: 'B', note: 'Minor wear on steering wheel, seats clean.' },
      accident: { grade: 'A', note: 'No structural accident.' },
    },
    dent: null, rearWarn: true, rearNote: 'Small touch-up on the rear bumper (about 10 cm), done professionally, no dent or crack.',
    infotainment: 'Factory 7-inch display with Bluetooth, USB and reverse camera.', seatNote: 'Fabric/leather combination, no tears.',
    dealer: D('Jail Road Motors', '+92 321 7654321', 'Lahore'),
  },
  {
    make: 'Suzuki', model: 'Alto', variant: 'VXL AGS', year: 2022, price: 3150000, mileageKm: 22000, engineCc: 660,
    transmission: 'Automatic (AGS)', bodyType: 'hatchback', color: 'Silky Silver', colorHex: '#b9bec6', city: 'Islamabad', registrationCity: 'Islamabad',
    auctionGrade: '4.5', fuelAverage: { city: 18, highway: 22 }, owners: 1, negotiable: false,
    description: 'Low-mileage Alto VXL AGS, perfect for city driving. Fixed price, ready for transfer.',
    features: ['Auto gear shift', 'Power windows', 'Power steering', 'AC', 'Touchscreen audio', 'Keyless entry'],
    inspection: {
      engine: { grade: 'A', note: 'Almost new, serviced at 20,000 km.' },
      paint: { grade: 'A', note: 'Genuine paint throughout.' },
      tyres: { grade: 'A', note: 'Tyres at about 80% tread.' },
      interior: { grade: 'A', note: 'Interior clean, no stains.' },
      accident: { grade: 'A', note: 'No accident history.' },
    },
    dent: null, rearNote: 'Original rear bumper, no repaint.', infotainment: 'Touchscreen with Bluetooth and USB. Works fine.', seatNote: 'Fabric seats, clean and uniform.',
    dealer: D('G-8 Car Point', '+92 333 2223344', 'Islamabad'),
  },
  {
    make: 'Suzuki', model: 'Cultus', variant: 'VXL', year: 2019, price: 2650000, mileageKm: 58000, engineCc: 998,
    transmission: 'Manual', bodyType: 'hatchback', color: 'Bright Red', colorHex: '#c0272d', city: 'Lahore', registrationCity: 'Punjab',
    auctionGrade: '3.5', fuelAverage: { city: 14, highway: 19 }, owners: 1, negotiable: true,
    description: 'Economical Cultus VXL, family used, regularly serviced. Small dent on the front fender reported honestly.',
    features: ['ABS', 'Airbags', 'Power windows', 'Alloy rims', 'Touchscreen audio'],
    inspection: {
      engine: { grade: 'B', note: 'Runs well, slight valve-cover seepage (dry).' },
      paint: { grade: 'B', note: 'Front fender repainted.' },
      tyres: { grade: 'B', note: 'Tyres at about 55% tread.' },
      interior: { grade: 'B', note: 'Fabric seats show light wear.' },
      accident: { grade: 'B', note: 'Minor front fender hit, repaired.' },
    },
    dent: { spot: 'fender', title: 'Repainted – front left fender', titleUr: 'اگلا بایاں فینڈر ری پینٹ',
      note: 'Front left fender has been repainted after a light parking hit. No structural damage.', noteUr: 'اگلا بایاں فینڈر ہلکی ٹکر کے بعد ری پینٹ ہے، اسٹرکچر ٹھیک ہے۔' },
    rearNote: 'Original paint, small scuffs on the lower edge.', rearWarn: true, infotainment: 'Aftermarket Android touchscreen, works fine.', seatNote: 'Seat fabric shows light wear on the driver side.',
    dealer: D('Mall Road Autos', '+92 322 5556677', 'Lahore'),
  },
  {
    make: 'Honda', model: 'City', variant: 'Aspire 1.3 i-VTEC', year: 2021, price: 4350000, mileageKm: 38000, engineCc: 1300,
    transmission: 'Manual', bodyType: 'sedan', color: 'Platinum White Pearl', colorHex: '#f1f1ec', city: 'Faisalabad', registrationCity: 'Faisalabad',
    auctionGrade: '4.5', fuelAverage: { city: 12, highway: 17 }, owners: 1, negotiable: true,
    description: 'Clean City Aspire with original paint and a full dealership service record. Token tax paid.',
    features: ['Push start', 'Auto AC', 'Rear camera', 'Touchscreen', 'Fog lamps', 'Alloy rims'],
    inspection: {
      engine: { grade: 'A', note: 'Smooth and quiet; serviced every 5,000 km.' },
      paint: { grade: 'A', note: 'Original paint.' },
      tyres: { grade: 'A', note: 'Recently changed to a new set.' },
      interior: { grade: 'A', note: 'Fabric seats are in excellent condition.' },
      accident: { grade: 'A', note: 'No accident history.' },
    },
    dent: null, rearNote: 'Original paint, no repaint.', infotainment: '7-inch touchscreen with Bluetooth and rear camera.', seatNote: 'Seats are clean and the fabric is in good condition.',
    dealer: D('Faisalabad Car Hub', '+92 301 9988776', 'Faisalabad'),
  },
  {
    make: 'Toyota', model: 'Yaris', variant: 'ATIV X 1.5 CVT', year: 2021, price: 4450000, mileageKm: 41000, engineCc: 1496,
    transmission: 'Automatic', bodyType: 'sedan', color: 'Attitude Black', colorHex: '#16181d', city: 'Karachi', registrationCity: 'Karachi',
    auctionGrade: '4', fuelAverage: { city: 11, highway: 16 }, owners: 1, negotiable: true,
    description: 'Toyota Yaris ATIV X in black, comfortable and fuel efficient, with Toyota Sure-style maintenance.',
    features: ['Cruise control', 'Push start', 'Touchscreen with CarPlay', 'ABS', '7 airbags', 'Rear camera'],
    inspection: {
      engine: { grade: 'A', note: 'Smooth and reliable, no leakage.' },
      paint: { grade: 'B', note: 'Minor polish marks on the bonnet.' },
      tyres: { grade: 'B', note: 'Tyres at about 65% tread.' },
      interior: { grade: 'A', note: 'Interior spotless.' },
      accident: { grade: 'A', note: 'No accident history.' },
    },
    dent: { spot: 'door', title: 'Scratch – right front door', titleUr: 'دائیں اگلے دروازے پر خراش',
      note: 'Minor 4 cm scratch on the right front door near the handle. Easily polished.', noteUr: 'دائیں اگلے دروازے پر ہینڈل کے قریب معمولی خراش ہے۔' },
    rearNote: 'Original rear bumper paint.', infotainment: 'Touchscreen with Apple CarPlay and Android Auto.', seatNote: 'Seats are clean, no wear marks.',
    dealer: D('Khalid Bin Waleed Motors', '+92 300 8765432', 'Karachi'),
  },
  {
    make: 'Toyota', model: 'Fortuner', variant: '2.7 VVTi TRD Sportivo', year: 2019, price: 11900000, mileageKm: 83000, engineCc: 2694,
    transmission: 'Automatic', bodyType: 'suv', color: 'Pearl White', colorHex: '#f4f4f0', city: 'Lahore', registrationCity: 'Lahore',
    auctionGrade: '4', fuelAverage: { city: 7, highway: 10 }, owners: 1, negotiable: true,
    description: 'Fortuner 2.7 VVTi Sportivo with a spotless history and the full 7-seat configuration.',
    features: ['Sunroof', 'Leather seats', '7 seats', '4x4 option', 'Cruise control', 'Rear camera', 'Touch screen'],
    inspection: {
      engine: { grade: 'A', note: 'Engine running perfectly, no leaks, service history available.' },
      paint: { grade: 'B', note: 'Original paint, some stone chips on the bonnet.' },
      tyres: { grade: 'B', note: 'Tyres at about 55% tread.' },
      interior: { grade: 'A', note: 'Leather interior in clean condition.' },
      accident: { grade: 'A', note: 'No accident history.' },
    },
    dent: null, rearNote: 'Original rear bumper with light stone marks.', infotainment: 'Large touchscreen with navigation, Bluetooth and rear camera.', seatNote: 'Leather seats, cleaned and conditioned.',
    dealer: D('Jail Road Motors', '+92 321 7654321', 'Lahore'),
  },
  {
    make: 'KIA', model: 'Sportage', variant: 'Alpha 2.0 FWD', year: 2022, price: 8350000, mileageKm: 35000, engineCc: 1998,
    transmission: 'Automatic', bodyType: 'suv', color: 'Steel Grey', colorHex: '#4c525c', city: 'Islamabad', registrationCity: 'Islamabad',
    auctionGrade: '4.5', fuelAverage: { city: 9, highway: 13 }, owners: 1, negotiable: true,
    description: 'Low-mileage Sportage Alpha with a panoramic sunroof, still in warranty-style condition.',
    features: ['Panoramic sunroof', 'Leather seats', 'Ventilated front seats', 'Wireless charging', 'Rear camera', 'Cruise control'],
    inspection: {
      engine: { grade: 'A', note: 'Fully serviced at the authorised dealer, no issues.' },
      paint: { grade: 'A', note: 'Original paint throughout.' },
      tyres: { grade: 'A', note: 'Tyres at about 75% tread.' },
      interior: { grade: 'A', note: 'Interior in excellent condition, no marks.' },
      accident: { grade: 'A', note: 'No accident history.' },
    },
    dent: null, rearNote: 'Original paint, no repaint.', infotainment: '8-inch infotainment screen with CarPlay and Android Auto.', seatNote: 'Leather seats with ventilation, very clean.',
    dealer: D('Blue Area Prestige Cars', '+92 345 1112233', 'Islamabad'),
  },
];

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const SEED_CARS = RAW.map((c) => ({
  ...c,
  slug: slugify(`${c.make}-${c.model}-${c.year}-${c.city}`),
  tokenTaxPaid: true,
  biometricAvailable: true,
  hotspots: hotspotsFor(c),
}));
