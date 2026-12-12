/**
 * Voice I/O for the avatar.
 *  - Listening:  server Whisper (if GROQ_API_KEY is set)  ->  otherwise browser Web Speech API
 *  - Speaking:   server Edge-TTS MP3 (if EDGE_TTS=true)   ->  otherwise browser speechSynthesis
 * Both paths report a mouth "level" (0..1) so the avatar can lip-sync.
 */
import { auth } from './api.js';

let audioEl = null;
let audioCtx = null;
let raf = 0;
let fakeTimer = 0;

export function stopSpeaking() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
  if (audioEl) {
    audioEl.pause();
    audioEl = null;
  }
  cancelAnimationFrame(raf);
  clearInterval(fakeTimer);
}

const LANG_CODES = {
  ur: ['ur-PK', 'ur-IN', 'ur'],
  roman: ['en-IN', 'hi-IN', 'en-GB', 'en-US'],
  en: ['en-US', 'en-GB', 'en-IN'],
};

export function pickVoice(lang) {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  for (const code of LANG_CODES[lang] || LANG_CODES.en) {
    const matches = voices.filter((v) => v.lang?.replace('_', '-').toLowerCase().startsWith(code.toLowerCase()));
    if (matches.length) return matches.find((v) => /female|zira|samantha|google|natural|aria|heera|neerja/i.test(v.name)) || matches[0];
  }
  return null;
}

/** Speak `text`. Resolves { spoken, via, reason }. Calls onStart() when sound begins, onEnd() when it finishes. */
export async function speak(text, lang, { serverTts = false, onStart, onEnd, onLevel } = {}) {
  stopSpeaking();
  if (!text) return { spoken: false, reason: 'empty' };

  if (serverTts) {
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const audio = new Audio(URL.createObjectURL(blob));
        audioEl = audio;
        try {
          audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
          const src = audioCtx.createMediaElementSource(audio);
          const an = audioCtx.createAnalyser();
          an.fftSize = 512;
          src.connect(an);
          an.connect(audioCtx.destination);
          const buf = new Uint8Array(an.fftSize);
          const tick = () => {
            an.getByteTimeDomainData(buf);
            let sum = 0;
            for (const b of buf) sum += (b - 128) ** 2;
            onLevel?.(Math.min(1, Math.sqrt(sum / buf.length) / 38));
            raf = requestAnimationFrame(tick);
          };
          audio.onplaying = () => {
            onStart?.();
            tick();
          };
        } catch {
          audio.onplaying = () => onStart?.();
        }
        audio.onended = () => {
          cancelAnimationFrame(raf);
          onLevel?.(0);
          onEnd?.();
        };
        await audio.play();
        return { spoken: true, via: 'edge-tts' };
      }
    } catch {
      /* fall through to browser voice */
    }
  }

  if (!('speechSynthesis' in window)) return { spoken: false, reason: 'unsupported' };
  const voice = pickVoice(lang);
  if (!voice && lang === 'ur') return { spoken: false, reason: 'no-urdu-voice' };
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.rate = 1.0;
    u.pitch = 1.05;
    u.onstart = () => {
      onStart?.();
      clearInterval(fakeTimer);
      fakeTimer = setInterval(() => onLevel?.(0.2 + Math.random() * 0.8), 95);
      resolve({ spoken: true, via: 'browser' });
    };
    const done = () => {
      clearInterval(fakeTimer);
      onLevel?.(0);
      onEnd?.();
    };
    u.onend = done;
    u.onerror = () => {
      done();
      resolve({ spoken: false, reason: 'error' });
    };
    window.speechSynthesis.speak(u);
  });
}

// ───────────── listening ─────────────
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const browserSttSupported = !!SR;
export const recorderSupported = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

const SR_LANG = { auto: 'en-US', en: 'en-US', roman: 'en-IN', ur: 'ur-PK' };

/** Browser speech recognition. Returns { stop }. */
export function listenBrowser({ lang = 'auto', onInterim, onFinal, onError, onEnd }) {
  const rec = new SR();
  rec.lang = SR_LANG[lang] || 'en-US';
  rec.interimResults = true;
  rec.continuous = false;
  let finalText = '';
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += t;
      else interim += t;
    }
    if (interim) onInterim?.(interim);
  };
  rec.onerror = (e) => onError?.(e.error);
  rec.onend = () => {
    onEnd?.();
    if (finalText.trim()) onFinal?.(finalText.trim());
  };
  rec.start();
  return { stop: () => rec.stop() };
}

/** Record mic audio and send to the server Whisper endpoint when stopped. Returns { stop }. */
export async function listenServer({ lang = 'auto', onFinal, onError, onEnd }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    onEnd?.();
    try {
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      if (blob.size < 1500) return onError?.('no-speech');
      const form = new FormData();
      form.append('audio', blob, 'speech.webm');
      form.append('lang', lang);
      const headers = {};
      const t = auth.get();
      if (t) headers.Authorization = `Bearer ${t}`;
      const res = await fetch('/api/ai/stt', { method: 'POST', body: form, headers });
      const data = await res.json();
      if (!res.ok) return onError?.(data.error || 'stt-failed');
      if (data.text) onFinal?.(data.text);
      else onError?.('no-speech');
    } catch (err) {
      onError?.(err.message);
    }
  };
  rec.start();
  setTimeout(() => rec.state === 'recording' && rec.stop(), 12000); // safety cut-off
  return { stop: () => rec.state === 'recording' && rec.stop() };
}
