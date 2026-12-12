import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { config } from '../config.js';

/** Speech-to-text via Groq Whisper (free tier). Returns the transcript. */
export async function transcribe({ buffer, mimetype, filename = 'speech.webm', language }) {
  const { key, sttModel, baseUrl } = config.ai.groq;
  if (!key) {
    const e = new Error('STT not configured (set GROQ_API_KEY). Browser speech recognition will be used instead.');
    e.status = 501;
    throw e;
  }
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimetype || 'audio/webm' }), filename);
  form.append('model', sttModel);
  form.append('response_format', 'json');
  form.append('temperature', '0');
  // Hint Whisper only when the user picked a language; "auto" lets Whisper detect Urdu / English by itself.
  if (language === 'ur') form.append('language', 'ur');
  else if (language === 'en') form.append('language', 'en');
  // Helps Whisper with local vocabulary.
  form.append('prompt', 'Pakistani used car showroom: Corolla, Civic, price, mileage, engine, qeemat, gari, token tax, biometric, final demand.');

  const res = await fetch(`${baseUrl}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Whisper HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return String(data.text || '').trim();
}

/** Text-to-speech via the free Microsoft Edge voices (python package `edge-tts`). Returns an MP3 buffer. */
export async function synthesize({ text, lang }) {
  if (!config.ai.edgeTts) {
    const e = new Error('Server TTS disabled (set EDGE_TTS=true and pip install edge-tts). Browser voices will be used instead.');
    e.status = 501;
    throw e;
  }
  const voice = lang === 'ur' ? config.ai.voiceUr : config.ai.voiceEn;
  const dir = await mkdtemp(path.join(tmpdir(), 'avtts-'));
  const out = path.join(dir, 'out.mp3');
  try {
    await new Promise((resolve, reject) => {
      const p = spawn('edge-tts', ['--voice', voice, '--text', text.slice(0, 700), '--write-media', out], { stdio: 'ignore' });
      p.on('error', reject);
      p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`edge-tts exited with ${code}`))));
    });
    return await readFile(out);
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
