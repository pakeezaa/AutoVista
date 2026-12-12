const URDU_RE = /[؀-ۿ]/;
const ROMAN_HINTS =
  /\b(kya|kia|hai|hain|gari|gaari|gadi|kitna|kitni|kitne|ka|ki|ke|mein|aap|apni|qeemat|kimat|qimat|demand|bataiye|batao|batayen|dikhao|dikhayen|andar|bahar|kaisa|kaisi|kaise|haan|nahi|chali|chalti|ghuma|rang|wali|wala|mujhe|chahiye|karna|karni|karen|dekhna|dekhni|salam|assalam|aoa|shukriya|kahan|konsi|kon)\b/i;

/** 'ur' (Urdu script) | 'roman' (Roman Urdu) | 'en' */
export function detectLanguage(text = '') {
  if (URDU_RE.test(text)) return 'ur';
  if (ROMAN_HINTS.test(text)) return 'roman';
  return 'en';
}

export const hasUrduScript = (t = '') => URDU_RE.test(t);
