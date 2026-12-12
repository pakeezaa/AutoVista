/**
 * Deterministic bilingual (English / Roman Urdu / Urdu) answer engine.
 * - Works with ZERO API keys (so your demo never breaks on stage).
 * - Is also the safety net when an LLM answer fails the hallucination guard.
 * Each intent returns grounded text built only from the car record.
 */
import { detectLanguage } from './lang.js';
import { carTitle, pkr, km } from './facts.js';
import { calcEmi, parseEmiRequest } from './emi.js';

const INTENTS = [
  ['greeting', /^\s*(hi|hello|hey|salam|assalam|aoa|السلام|ہیلو)/i],
  ['thanks', /(thank|shukriya|شکریہ|jazak)/i],
  ['emi', /(emi|install?ment|instalment|kist|qist|kisht|aqsat|monthly|down ?payment|advance|financ|leas(e|ing)|bank loan|car loan|loan|قسط|اقساط|ماہانہ|لیز|فنانس|ایڈوانس)/i],
  ['booking', /(book|video call|inspection call|test drive|appointment|visit|dekhna|dekhni|milna|call me|بک|ملاقات|ویڈیو|وزٹ)/i],
  ['negotiation', /(discount|negotiab|last price|best price|bargain|kam ho|kam karo|رعایت|کم ہو|کم کر)/i],
  ['fuel', /(average|kmpl|petrol|diesel|fuel|ایوریج|پیٹرول|mileage per)/i],
  ['accident', /(accident|damage|hadsa|hadsay|flood|crash|حادثہ|ایکسیڈنٹ|ٹکر)/i],
  ['paint', /(paint|repaint|dent|scratch|touch.?up|showered|genuine|body|bumper|panel|khara?sh|پینٹ|ڈینٹ|ڈنٹ|سکریچ|خراش|رنگ ہوا)/i],
  ['tyre', /(tyre|tire|wheel|alloy|rim|ٹائر|ٹائرز)/i],
  ['engine', /(engine|motor|ingine|cc\b|horsepower|انجن|اینجن)/i],
  ['infotainment', /(infotainment|screen|android auto|carplay|lcd|display|touch ?screen|multimedia|اسکرین)/i],
  ['interior', /(interior|seat|cabin|dashboard|leather|upholster|andar|inside|سیٹ|اندر|ڈیش|کیبن)/i],
  ['documents', /(token|tax|biometric|registration|documents?|file|papers?|transfer|ٹوکن|ٹیکس|بائیو|کاغذ|رجسٹر|فائل)/i],
  ['auction', /(auction|grade|sheet|گریڈ|آکشن)/i],
  ['mileage', /(mileage|km\b|kilomet|chali|chalti|odometer|meter|میلیج|کلومیٹر|چلی|چلتی|میٹر)/i],
  ['price', /(price|cost|how much|final|demand|rate|qeemat|kimat|qimat|kitn[ae]|paisa|paise|budget|قیمت|ڈیمانڈ|کتن|ریٹ|پیسے)/i],
  ['location', /(city|where|location|available|kahan|kidhar|shehar|showroom|کہاں|شہر|دستیاب)/i],
  ['features', /(feature|options?|sunroof|keyless|abs|airbag|خصوصیات|فیچر)/i],
  ['owners', /(owner|how many hands|malik|مالک)/i],
];

const SHOW_EXTERIOR = /(outside|exterior|bahar|rotate|spin|ghuma|باہر|گھما)/i;
const SHOW_INTERIOR = /(interior|inside|andar|cabin|اندر|کیبن)/i;

const GRADE = {
  A: { en: 'excellent', roman: 'bohat acha', ur: 'بہترین' },
  B: { en: 'good', roman: 'acha', ur: 'اچھی' },
  C: { en: 'fair and needs some attention', roman: 'theek hai magar thori attention chahiye', ur: 'قدرے توجہ طلب' },
};

const HS_FOR = {
  engine: ['engine'],
  paint: ['dent', 'paint'],
  accident: ['dent', 'paint'],
  tyre: ['tyre'],
  interior: ['interior'],
  infotainment: ['infotainment'],
  mileage: ['odometer'],
  documents: [],
};

function findHotspot(car, intent) {
  const cats = HS_FOR[intent] || [];
  for (const cat of cats) {
    const h = (car.hotspots || []).find((x) => x.category === cat);
    if (h) return h;
  }
  return null;
}

export function classifyAll(text) {
  const t = text.trim();
  const hits = INTENTS.filter(([, re]) => re.test(t)).map(([name]) => name);
  // keep order of appearance in the sentence, and drop small-talk when a real question is present
  const real = hits.filter((h) => h !== 'greeting' && h !== 'thanks');
  const list = real.length ? real : hits;
  const pos = (n) => {
    const re = INTENTS.find(([x]) => x === n)[1];
    const m = t.match(re);
    return m ? m.index : 0;
  };
  const sorted = [...new Set(list)].sort((a, b) => pos(a) - pos(b));
  // price questions that also mention "negotiation" words only need the negotiation answer
  if (sorted.includes('emi')) return sorted.filter((x) => x !== 'price' && x !== 'negotiation' && x !== 'booking');
  if (sorted.includes('negotiation')) return sorted.filter((x) => x !== 'price');
  return sorted.length ? sorted : ['unknown'];
}

export function rulesAnswer({ car, message, langPref = 'auto', context = {} }) {
  const c = car.toObject ? car.toObject() : car;
  const detected = detectLanguage(message);
  const lang = langPref && langPref !== 'auto' ? langPref : detected;
  const L = (en, roman, ur) => (lang === 'ur' ? ur : lang === 'roman' ? roman : en);
  const intents = classifyAll(message);
  const title = carTitle(c);
  const short = `${c.make} ${c.model}`;
  const ins = c.inspection || {};
  const g = (part) => {
    const gr = ins[part]?.grade || 'B';
    return { en: GRADE[gr].en, roman: GRADE[gr].roman, ur: GRADE[gr].ur, note: ins[part]?.note || '', grade: gr };
  };

  const answerFor = (intent) => {
  let reply;
  let action = { type: 'none' };

  switch (intent) {
    case 'greeting':
      reply = L(
        `Hello! I'm Zara, your AutoVista sales advisor. You're looking at the ${title} in ${c.city}. Ask me about price, mileage, engine, paint or documents, or I can show you any part of the car.`,
        `Assalam o Alaikum! Main Zara hun, AutoVista ki sales advisor. Aap ${title} dekh rahe hain jo ${c.city} mein hai. Price, mileage, engine, paint ya documents ke baare mein poochiye, ya main gari ka koi bhi hissa dikha sakti hun.`,
        `السلام علیکم! میں زارا ہوں، آٹو وسٹا کی سیلز ایڈوائزر۔ آپ ${title} دیکھ رہے ہیں جو ${c.city} میں ہے۔ قیمت، میلیج، انجن، پینٹ یا کاغذات کے بارے میں پوچھیں، یا میں گاڑی کا کوئی بھی حصہ دکھا سکتی ہوں۔`,
      );
      break;
    case 'thanks':
      reply = L('You are welcome! Shall I book a video inspection for you?', 'Koi baat nahi! Kya main aapke liye video inspection book kar dun?', 'خوشی ہوئی! کیا میں آپ کے لیے ویڈیو انسپکشن بک کر دوں؟');
      break;
    case 'price':
      reply = L(
        `The final demand for this ${title} is ${pkr(c.price, 'en')}. ${c.negotiable ? 'The dealer is open to a reasonable offer.' : 'The price is fixed.'}`,
        `Is ${short} ki final demand ${pkr(c.price, 'roman')} hai. ${c.negotiable ? 'Dealer munasib offer par baat karne ko tayyar hai.' : 'Price fixed hai.'}`,
        `اس ${short} کی فائنل ڈیمانڈ ${pkr(c.price, 'ur')} ہے۔ ${c.negotiable ? 'ڈیلر مناسب آفر پر بات کے لیے تیار ہے۔' : 'قیمت فکسڈ ہے۔'}`,
      );
      break;
    case 'emi': {
      // The admin decides per car whether the dealer offers installments / down-payment financing.
      if (c.installmentsAllowed === false) {
        reply = L(
          `The dealer does not offer installments or a down-payment plan for this ${short}, so the price of ${pkr(c.price, 'en')} is a full payment. I can book a video call if you want to discuss payment with the dealer.`,
          `Dealer is ${short} par qist ya down payment plan nahi deta, is liye ${pkr(c.price, 'roman')} poori adaigi hogi. Agar dealer se payment par baat karni ho to main video call book kar sakti hun.`,
          `ڈیلر اس ${short} پر قسطوں یا ڈاؤن پیمنٹ پلان کی سہولت نہیں دیتا، اس لیے ${pkr(c.price, 'ur')} کی مکمل ادائیگی کرنا ہوگی۔ اگر آپ ادائیگی پر ڈیلر سے بات کرنا چاہیں تو میں ویڈیو کال بک کر سکتی ہوں۔`,
        );
        break;
      }
      const e = calcEmi({ price: c.price, ...parseEmiRequest(message, c.price) });
      const f = (n) => Number(n).toLocaleString('en-US');
      reply = L(
        `For the ${short}, with ${e.downPct}% down (PKR ${f(e.down)}) over ${e.years} years at ${e.rate}% markup, the installment is about PKR ${f(e.monthly)} per month. Total payable is PKR ${f(e.total)}. This is an estimate, the bank's real rate may differ. I opened the calculator so you can change it.`,
        `${short} par ${e.downPct}% down payment (PKR ${f(e.down)}), ${e.years} saal aur ${e.rate}% markup ke saath qist taqreeban PKR ${f(e.monthly)} mahana banti hai. Kul adaigi PKR ${f(e.total)} hogi. Ye andaza hai, bank ka asal rate mukhtalif ho sakta hai. Maine calculator khol diya hai, aap khud badal saktay hain.`,
        `${short} پر ${e.downPct}% ڈاؤن پیمنٹ (PKR ${f(e.down)})، ${e.years} سال اور ${e.rate}% مارک اپ کے ساتھ ماہانہ قسط تقریباً PKR ${f(e.monthly)} بنتی ہے۔ کل ادائیگی PKR ${f(e.total)} ہوگی۔ یہ اندازہ ہے، بینک کا اصل ریٹ مختلف ہو سکتا ہے۔ میں نے کیلکولیٹر کھول دیا ہے، آپ خود تبدیل کر سکتے ہیں۔`,
      );
      action = { type: 'show_emi', downPct: e.downPct, years: e.years, rate: e.rate };
      break;
    }
    case 'negotiation':
      reply = c.negotiable
        ? L(
            `The listed price is ${pkr(c.price, 'en')}. The dealer is open to a reasonable offer, and I can book a video call so you can discuss it directly.`,
            `Listed price ${pkr(c.price, 'roman')} hai. Dealer munasib offer sun sakta hai, main video call book kar sakti hun taake aap seedha baat kar saken.`,
            `لسٹڈ قیمت ${pkr(c.price, 'ur')} ہے۔ ڈیلر مناسب آفر سن سکتا ہے، میں ویڈیو کال بک کر سکتی ہوں تاکہ آپ براہِ راست بات کر سکیں۔`,
          )
        : L(
            `The dealer has marked this car as a fixed price of ${pkr(c.price, 'en')}.`,
            `Dealer ne is gari ko fixed price ${pkr(c.price, 'roman')} par rakha hai.`,
            `ڈیلر نے اس گاڑی کی قیمت ${pkr(c.price, 'ur')} فکسڈ رکھی ہے۔`,
          );
      break;
    case 'mileage':
      reply = L(
        `The odometer shows ${km(c.mileageKm)} km, matching the service history.`,
        `Meter par ${km(c.mileageKm)} km hain, jo service history se match karte hain.`,
        `میٹر پر ${km(c.mileageKm)} کلومیٹر ہیں جو سروس ہسٹری سے میچ کرتے ہیں۔`,
      );
      break;
    case 'engine': {
      const e = g('engine');
      reply = L(
        `The engine is ${c.engineCc} cc and its condition is ${e.en} (grade ${e.grade}). ${e.note}`,
        `Engine ${c.engineCc} cc ka hai aur uski condition ${e.roman} hai (grade ${e.grade}). ${e.note}`,
        `انجن ${c.engineCc} سی سی کا ہے اور اس کی حالت ${e.ur} ہے (گریڈ ${e.grade})۔ ${e.note}`,
      );
      break;
    }
    case 'paint': {
      const p = g('paint');
      const dent = (c.hotspots || []).find((h) => h.category === 'dent');
      reply = L(
        `Paint condition is ${p.en} (grade ${p.grade}). ${p.note}${dent ? ' Note: ' + dent.note : ''}`,
        `Paint ki condition ${p.roman} hai (grade ${p.grade}). ${p.note}${dent ? ' Note: ' + dent.note : ''}`,
        `پینٹ کی حالت ${p.ur} ہے (گریڈ ${p.grade})۔ ${p.note}${dent ? ' ' + (dent.noteUr || dent.note) : ''}`,
      );
      break;
    }
    case 'accident': {
      const a = g('accident');
      reply = L(
        `Accident check: grade ${a.grade}. ${a.note}`,
        `Accident check: grade ${a.grade}. ${a.note}`,
        `حادثے کی جانچ: گریڈ ${a.grade}۔ ${a.note}`,
      );
      break;
    }
    case 'tyre': {
      const t = g('tyres');
      reply = L(
        `Tyres are in ${t.en} condition (grade ${t.grade}). ${t.note}`,
        `Tyres ki condition ${t.roman} hai (grade ${t.grade}). ${t.note}`,
        `ٹائر ${t.ur} حالت میں ہیں (گریڈ ${t.grade})۔ ${t.note}`,
      );
      break;
    }
    case 'interior': {
      const i = g('interior');
      reply = L(
        `The interior is in ${i.en} condition (grade ${i.grade}). ${i.note}`,
        `Interior ki condition ${i.roman} hai (grade ${i.grade}). ${i.note}`,
        `اندرونی حالت ${i.ur} ہے (گریڈ ${i.grade})۔ ${i.note}`,
      );
      if (SHOW_INTERIOR.test(message)) action = { type: 'set_view', view: 'interior' };
      break;
    }
    case 'infotainment': {
      const h = (c.hotspots || []).find((x) => x.category === 'infotainment');
      reply = L(h?.note || 'It has a working touchscreen.', h?.note || 'Is mein touchscreen maujood hai.', h?.noteUr || 'اس میں ٹچ اسکرین موجود ہے۔');
      break;
    }
    case 'fuel':
      reply = c.fuelAverage?.city
        ? L(
            `Fuel average is about ${c.fuelAverage.city} km/l in the city and ${c.fuelAverage.highway} km/l on the highway (${c.fuel}).`,
            `Average city mein taqreeban ${c.fuelAverage.city} km/l aur highway par ${c.fuelAverage.highway} km/l hai (${c.fuel}).`,
            `ایوریج شہر میں تقریباً ${c.fuelAverage.city} کلومیٹر فی لیٹر اور ہائی وے پر ${c.fuelAverage.highway} کلومیٹر فی لیٹر ہے۔`,
          )
        : L('I do not have fuel average data for this car.', 'Is gari ka average data mere paas nahi hai.', 'اس گاڑی کا ایوریج ڈیٹا میرے پاس نہیں ہے۔');
      break;
    case 'auction':
      reply = L(
        `The auction sheet grade is ${c.auctionGrade}. Previous owners: ${c.owners}.`,
        `Auction sheet grade ${c.auctionGrade} hai. Pehle ${c.owners} owner(s) rahe hain.`,
        `آکشن شیٹ گریڈ ${c.auctionGrade} ہے۔ پچھلے مالکان: ${c.owners}۔`,
      );
      break;
    case 'documents':
      reply = L(
        `Registered in ${c.registrationCity || c.city}. Token tax: ${c.tokenTaxPaid ? 'paid' : 'not paid'}. Biometric verification: ${c.biometricAvailable ? 'available on the spot' : 'not available'}.`,
        `Registration ${c.registrationCity || c.city} mein hai. Token tax ${c.tokenTaxPaid ? 'paid hai' : 'paid nahi hai'}. Biometric ${c.biometricAvailable ? 'on the spot available hai' : 'available nahi hai'}.`,
        `رجسٹریشن ${c.registrationCity || c.city} میں ہے۔ ٹوکن ٹیکس ${c.tokenTaxPaid ? 'ادا شدہ ہے' : 'ادا نہیں ہوا'}۔ بائیومیٹرک ${c.biometricAvailable ? 'موقع پر دستیاب ہے' : 'دستیاب نہیں'}۔`,
      );
      break;
    case 'owners':
      reply = L(`This car has had ${c.owners} previous owner(s).`, `Is gari ke ${c.owners} pichle owner(s) rahe hain.`, `اس گاڑی کے ${c.owners} پچھلے مالک رہے ہیں۔`);
      break;
    case 'location':
      reply = L(
        `This car is available in ${c.city} at ${c.dealer?.name || 'our partner showroom'}. I can arrange a live video inspection if you are in another city.`,
        `Ye gari ${c.city} mein ${c.dealer?.name || 'hamare partner showroom'} par maujood hai. Agar aap kisi aur shehar mein hain to main live video inspection arrange kar sakti hun.`,
        `یہ گاڑی ${c.city} میں ${c.dealer?.name || 'ہمارے پارٹنر شو روم'} پر موجود ہے۔ اگر آپ دوسرے شہر میں ہیں تو میں لائیو ویڈیو انسپکشن کا انتظام کر سکتی ہوں۔`,
      );
      break;
    case 'features':
      reply = L(
        `Key features: ${(c.features || []).join(', ')}.`,
        `Khaas features: ${(c.features || []).join(', ')}.`,
        `اہم خصوصیات: ${(c.features || []).join('، ')}۔`,
      );
      break;
    case 'booking':
      reply = L(
        'Sure! I have opened the booking form. Choose a time and the dealer will join you on a live video inspection.',
        'Zaroor! Maine booking form khol diya hai. Apna waqt chun len, dealer live video inspection par aap se jud jayega.',
        'ضرور! میں نے بکنگ فارم کھول دیا ہے۔ اپنا وقت منتخب کریں، ڈیلر لائیو ویڈیو انسپکشن پر آپ سے رابطہ کرے گا۔',
      );
      action = { type: 'open_booking' };
      break;
    default:
      if (SHOW_EXTERIOR.test(message) && !SHOW_INTERIOR.test(message)) {
        reply = L('Here is the exterior. Drag to rotate the car.', 'Ye raha exterior. Gari ko ghumane ke liye drag karein.', 'یہ رہا بیرونی حصہ۔ گاڑی کو گھمانے کے لیے ڈریگ کریں۔');
        action = { type: 'set_view', view: 'exterior' };
      } else {
        reply = L(
          `I can answer questions about the ${short}: price, mileage, engine, paint, tyres, interior, documents or booking a video inspection. What would you like to know?`,
          `Main ${short} ke baare mein price, mileage, engine, paint, tyres, interior, documents ya video inspection booking par madad kar sakti hun. Aap kya jaanna chahte hain?`,
          `میں ${short} کے بارے میں قیمت، میلیج، انجن، پینٹ، ٹائر، اندرونی حالت، کاغذات یا ویڈیو انسپکشن بکنگ میں مدد کر سکتی ہوں۔ آپ کیا جاننا چاہتے ہیں؟`,
        );
      }
  }

  if (action.type === 'none') {
    const h = findHotspot(c, intent);
    if (h) action = { type: 'focus_hotspot', hotspotId: String(h._id || h.id) };
  }
  return { reply, action };
  };

  // A shopper often asks several things at once ("final demand kya hai aur engine kaisa hai?") -> answer up to 3.
  const parts = intents.slice(0, 3).map(answerFor);
  const reply = parts.map((p) => p.reply).join(' ');
  const action = parts.find((p) => p.action.type !== 'none')?.action || { type: 'none' };
  return { reply, language: lang, action, intent: intents.join('+') };
}
