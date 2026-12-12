import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, Sparkles, Zap } from 'lucide-react';
import AvatarFace from './AvatarFace.jsx';
import { isUrdu } from '../lib/format.js';

const CHIPS = {
  auto: ['Is gari ki final demand kya hai?', 'Engine kaisa hai?', 'Any dent or scratch?', 'اندر سے دکھائیں', 'Token tax paid hai?', 'Monthly qist kitni banegi?'],
  en: ["What's the final price?", 'How is the engine?', 'Any dent or scratch?', 'Show me the interior', 'Is token tax paid?', 'What is my monthly installment?'],
  roman: ['Is gari ki final demand kya hai?', 'Engine kaisa hai?', 'Paint ya dent to nahi?', 'Andar se dikhao', 'Biometric on the spot hogi?', 'Monthly qist kitni banegi?'],
  ur: ['اس گاڑی کی قیمت کیا ہے؟', 'انجن کیسا ہے؟', 'کوئی ڈینٹ یا خراش؟', 'اندر سے دکھائیں', 'ٹوکن ٹیکس ادا ہے؟', 'ماہانہ قسط کتنی بنے گی؟'],
};

const mostlyUrdu = (t = '') => (t.match(/[\u0600-\u06FF]/g) || []).length > t.length * 0.3;

const LANGS = [
  ['auto', 'Auto'],
  ['en', 'EN'],
  ['roman', 'Roman'],
  ['ur', 'اردو'],
];

export default function AssistantPanel({ a }) {
  const [text, setText] = useState('');
  const endRef = useRef(null);
  useEffect(() => {
    const el = endRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [a.messages, a.busy, a.interim]);

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    a.send(text);
    setText('');
  };

  return (
    <aside className="assistant glass">
      <header className="assistant-head">
        <div className="live-badge">
          <span className="pulse-dot" /> LIVE AI
        </div>
        <div className="assistant-tools">
          <div className="seg" role="group" aria-label="Language">
            {LANGS.map(([k, label]) => (
              <button key={k} className={a.lang === k ? 'on' : ''} onClick={() => a.setLang(k)}>
                {label}
              </button>
            ))}
          </div>
          <button className="icon-btn" onClick={a.toggleVoice} title={a.voiceOn ? 'Mute avatar' : 'Unmute avatar'}>
            {a.voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
      </header>

      <AvatarFace speaking={a.speaking} listening={a.listening} thinking={a.busy} level={a.level} />

      <div className="chat" ref={endRef}>
        {a.messages.map((m) => (
          <div key={m.id} className={`bubble b-${m.role}`}>
            {m.hotspot && (
              <div className="bubble-tag">
                <Sparkles size={11} /> {m.hotspot}
              </div>
            )}
            <p dir="auto" className={mostlyUrdu(m.text) ? 'urdu' : ''}>
              {m.text}
            </p>
            {m.role === 'assistant' && m.provider && (
              <div className="bubble-meta">
                {m.provider} · {m.latencyMs} ms{m.guarded ? ' · guard ✓' : ''}
              </div>
            )}
          </div>
        ))}
        {a.interim && <div className="bubble b-user ghost"><p>{a.interim}…</p></div>}
        {a.busy && (
          <div className="bubble b-assistant typing">
            <span /><span /><span />
          </div>
        )}
      </div>

      {a.notice && <div className="notice">{a.notice}</div>}
      {a.lastLatency != null && (
        <div className={`latency ${a.lastLatency < 2500 ? 'ok' : 'slow'}`}>
          <Zap size={12} /> Voice → avatar speaking: {(a.lastLatency / 1000).toFixed(2)} s {a.lastLatency < 2500 ? '(< 2.5 s target)' : ''}
        </div>
      )}

      <div className="chips">
        {CHIPS[a.lang].filter((_, i) => i < 3 || i === 5).map((c) => (
          <button key={c} className={`chip ${isUrdu(c) ? 'urdu' : ''}`} onClick={() => a.send(c)} disabled={a.busy}>
            {c}
          </button>
        ))}
      </div>

      <form className="composer" onSubmit={submit}>
        {a.canListen && (
          <button
            type="button"
            className={`mic ${a.listening ? 'on' : ''}`}
            onClick={a.listening ? a.stopListening : a.startListening}
            title={a.listening ? 'Stop' : 'Speak (Urdu / English)'}
            aria-pressed={a.listening}
          >
            {a.listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={a.lang === 'ur' ? 'اپنا سوال لکھیں…' : 'Ask in English, Roman Urdu or اردو…'}
          dir="auto"
          aria-label="Message"
        />
        <button className="send" type="submit" disabled={!text.trim() || a.busy} aria-label="Send">
          <Send size={16} />
        </button>
      </form>
      <div className="assistant-foot">
        Engine: <b>{a.caps.provider}</b> · STT: <b>{a.caps.stt ? 'Whisper' : 'browser'}</b> · Voice: <b>{a.caps.tts ? 'Edge-TTS' : 'browser'}</b>
      </div>
    </aside>
  );
}
