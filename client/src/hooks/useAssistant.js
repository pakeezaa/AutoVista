import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { speak, stopSpeaking, listenBrowser, listenServer, browserSttSupported, recorderSupported } from '../lib/speech.js';
import { carFull } from '../lib/format.js';

let msgId = 0;
const sessionId = Math.random().toString(36).slice(2);

/**
 * The avatar's brain on the client side.
 *  - keeps the transcript
 *  - sends the question + the CURRENT VIEW STATE (state sync: active hotspot, interior/exterior) to the backend
 *  - executes the action the AI returns (focus a hotspot, switch view, open booking)
 *  - speaks the reply and exposes `speaking` + `level` for lip-sync
 */
export function useAssistant({ car, getContext, onAction }) {
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [level, setLevel] = useState(0);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [lang, setLang] = useState('auto'); // auto | en | roman | ur
  const [voiceOn, setVoiceOn] = useState(true);
  const [caps, setCaps] = useState({ provider: 'rules', llm: false, stt: false, tts: false });
  const [notice, setNotice] = useState('');
  const [lastLatency, setLastLatency] = useState(null);
  const recRef = useRef(null);
  const msgsRef = useRef([]);
  msgsRef.current = messages;

  useEffect(() => {
    api.get('/ai/status').then(setCaps).catch(() => {});
    window.speechSynthesis?.getVoices?.();
    return () => stopSpeaking();
  }, []);

  const push = (m) => setMessages((prev) => [...prev, { id: ++msgId, ...m }]);

  const say = useCallback(
    async (text, language, { t0, logId } = {}) => {
      if (!voiceOn) return;
      const res = await speak(text, language, {
        serverTts: caps.tts,
        onStart: () => {
          setSpeaking(true);
          if (t0) {
            const ms = Math.round(performance.now() - t0);
            setLastLatency(ms);
            if (logId) api.post('/ai/metrics', { logId, voiceLatencyMs: ms }).catch(() => {});
          }
        },
        onEnd: () => {
          setSpeaking(false);
          setLevel(0);
        },
        onLevel: setLevel,
      });
      if (!res.spoken && res.reason === 'no-urdu-voice') {
        setNotice('Your browser has no Urdu voice installed. Enable server Edge-TTS (see README) for natural Urdu speech.');
      } else if (res.spoken) setNotice('');
    },
    [voiceOn, caps.tts],
  );

  // greeting once the car is known
  useEffect(() => {
    if (!car) return;
    setMessages([
      {
        id: ++msgId,
        role: 'assistant',
        language: 'en',
        text: `Assalam o Alaikum! I'm Zara. Ask me about this ${car.make} ${car.model} in English, Roman Urdu or اردو.`,
      },
    ]);
    stopSpeaking();
  }, [car?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(
    async (text, { t0 = performance.now(), fromVoice = false } = {}) => {
      const message = text.trim();
      if (!message || !car || busy) return;
      stopSpeaking();
      push({ role: 'user', text: message, voice: fromVoice });
      setBusy(true);
      try {
        const res = await api.post('/ai/chat', {
          carId: car.id,
          message,
          lang,
          sessionId,
          history: msgsRef.current.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          context: getContext?.() || {},
        });
        push({ role: 'assistant', text: res.reply, language: res.language, provider: res.provider, latencyMs: res.latencyMs, guarded: !!res.guard });
        if (res.action && res.action.type !== 'none') onAction?.(res.action);
        say(res.reply, res.language, { t0: fromVoice ? t0 : null, logId: res.logId });
      } catch (e) {
        push({ role: 'assistant', language: 'en', text: `Sorry, I couldn't reach the server (${e.message}).` });
      } finally {
        setBusy(false);
      }
    },
    [car, busy, lang, getContext, onAction, say],
  );

  /** Avatar proactively explains a hotspot the shopper just clicked (pure state-sync, no LLM call needed). */
  const narrate = useCallback(
    (h) => {
      if (!h) return;
      const useUr = lang === 'ur' && h.noteUr;
      const text = `${useUr ? h.titleUr || h.title : h.title}. ${useUr ? h.noteUr : h.note}`.trim();
      push({ role: 'assistant', text, language: useUr ? 'ur' : 'en', hotspot: h.title });
      say(text, useUr ? 'ur' : 'en');
    },
    [lang, say],
  );

  const startListening = useCallback(async () => {
    if (listening) return;
    stopSpeaking();
    setNotice('');
    setInterim('');
    const common = {
      lang,
      onFinal: (t) => send(t, { t0: performance.now(), fromVoice: true }),
      onError: (err) => setNotice(err === 'no-speech' ? "I didn't hear anything — try again." : `Mic problem: ${err}`),
      onEnd: () => {
        setListening(false);
        setInterim('');
      },
    };
    try {
      if (caps.stt && recorderSupported) {
        recRef.current = await listenServer(common);
        setListening(true);
      } else if (browserSttSupported) {
        recRef.current = listenBrowser({ ...common, onInterim: setInterim });
        setListening(true);
      } else {
        setNotice('Voice input needs Chrome/Edge, or set GROQ_API_KEY on the server for Whisper. You can still type.');
      }
    } catch (e) {
      setNotice(`Microphone blocked: ${e.message}`);
    }
  }, [listening, lang, caps.stt, send]);

  const stopListening = useCallback(() => recRef.current?.stop?.(), []);
  const toggleVoice = () => {
    setVoiceOn((v) => {
      if (v) stopSpeaking();
      return !v;
    });
    setSpeaking(false);
    setLevel(0);
  };

  return {
    messages, busy, speaking, level, listening, interim, lang, setLang, voiceOn, toggleVoice,
    caps, notice, lastLatency, send, narrate, startListening, stopListening,
    canListen: (caps.stt && recorderSupported) || browserSttSupported,
  };
}
