/**
 * "Zara" – a lip-synced 2D SVG avatar (zero downloads, works offline).
 * `level` (0..1) drives the mouth opening in real time; `speaking`, `listening`, `thinking` change the aura and posture.
 *
 * Want a 3D avatar instead? Replace this component with a TalkingHead.js / Ready Player Me renderer that
 * accepts the same props (speaking, level) – see README → "Swap the avatar".
 */
export default function AvatarFace({ speaking, listening, thinking, level = 0 }) {
  const open = speaking ? Math.min(1, 0.18 + level * 0.95) : 0;
  const mouthH = 3 + open * 20;
  const state = listening ? 'listening' : thinking ? 'thinking' : speaking ? 'speaking' : 'idle';

  return (
    <div className={`avatar avatar-${state}`} aria-label={`Zara, AI sales advisor – ${state}`}>
      <div className="avatar-aura" />
      <svg viewBox="0 0 200 240" role="img" className="avatar-svg">
        <defs>
          <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f2c9a8" />
            <stop offset="1" stopColor="#e2a982" />
          </linearGradient>
          <linearGradient id="blazer" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a3144" />
            <stop offset="1" stopColor="#151a26" />
          </linearGradient>
          <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2b1b17" />
            <stop offset="1" stopColor="#0f0908" />
          </linearGradient>
          <radialGradient id="cheek" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ff8f7a" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ff8f7a" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g className="avatar-body">
          {/* hair back */}
          <path d="M42 112c-6-52 24-86 58-86s64 34 58 86c-1 40 8 70 14 92H28c6-22 15-52 14-92z" fill="url(#hair)" />
          {/* shoulders / blazer */}
          <path d="M14 240c2-34 24-52 54-58l32 14 32-14c30 6 52 24 54 58z" fill="url(#blazer)" />
          <path d="M100 196l-22-12 22 56 22-56z" fill="#f5f6fa" opacity="0.92" />
          <path d="M68 182l32 14-22 44-30-26z M132 182l-32 14 22 44 30-26z" fill="#1d2335" />
          <rect x="128" y="206" width="26" height="9" rx="4.5" fill="#6d4ce0" />
          {/* neck */}
          <path d="M84 150h32v34c-8 8-24 8-32 0z" fill="#d99c76" />

          <g className="avatar-head">
            {/* ears */}
            <ellipse cx="55" cy="112" rx="7" ry="11" fill="#e2a982" />
            <ellipse cx="145" cy="112" rx="7" ry="11" fill="#e2a982" />
            {/* face */}
            <path d="M58 100c0-34 18-54 42-54s42 20 42 54c0 36-20 58-42 58s-42-22-42-58z" fill="url(#skin)" />
            {/* hair front / parting */}
            <path d="M56 104c-4-40 14-64 44-64 8 0 14 2 20 6-18 2-38 12-52 34-4 8-8 16-12 24z" fill="url(#hair)" />
            <path d="M144 104c4-40-14-64-44-64 20 2 36 16 44 40z" fill="url(#hair)" />
            {/* cheeks */}
            <circle cx="72" cy="128" r="14" fill="url(#cheek)" />
            <circle cx="128" cy="128" r="14" fill="url(#cheek)" />
            {/* brows */}
            <path d={thinking ? 'M68 90q10-8 20-3' : 'M68 92q10-7 20-2'} stroke="#2a1a14" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d={thinking ? 'M112 87q10-5 20 3' : 'M112 90q10-5 20 2'} stroke="#2a1a14" strokeWidth="3" fill="none" strokeLinecap="round" />
            {/* eyes */}
            <g className="avatar-eyes">
              <ellipse cx="78" cy="108" rx="8" ry="6.5" fill="#fff" />
              <ellipse cx="122" cy="108" rx="8" ry="6.5" fill="#fff" />
              <circle cx="79" cy="108" r="4.4" fill="#4a2c1d" />
              <circle cx="121" cy="108" r="4.4" fill="#4a2c1d" />
              <circle cx="80.4" cy="106.4" r="1.4" fill="#fff" />
              <circle cx="122.4" cy="106.4" r="1.4" fill="#fff" />
              <path d="M69 104q9-7 18 0M113 104q9-7 18 0" stroke="#1a0f0b" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </g>
            {/* nose */}
            <path d="M100 112c-2 8-6 14-4 17 3 3 8 3 10 0" stroke="#c98b66" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {/* mouth (lip-sync) */}
            <g transform={`translate(100 ${142})`}>
              <path
                d={`M-16 0 Q0 ${-4 - open * 3} 16 0 Q0 ${mouthH + 4} -16 0 Z`}
                fill={open > 0.05 ? '#5a1a22' : '#c9556a'}
                stroke="#b0405a"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {open > 0.25 && <path d={`M-10 ${1 + open * 1.5} Q0 ${-1 + open * 2} 10 ${1 + open * 1.5} L10 ${3 + open * 2} Q0 ${2 + open * 2} -10 ${3 + open * 2}Z`} fill="#fff" opacity="0.92" />}
              {open > 0.45 && <ellipse cx="0" cy={mouthH * 0.72} rx="8" ry={Math.min(5, mouthH * 0.22)} fill="#d4687e" />}
            </g>
            {/* earrings */}
            <circle cx="55" cy="124" r="2.6" fill="#ffd27a" />
            <circle cx="145" cy="124" r="2.6" fill="#ffd27a" />
          </g>
        </g>
      </svg>
      <div className="avatar-status">
        <span className="pulse-dot" />
        {state === 'listening' ? 'Listening…' : state === 'thinking' ? 'Thinking…' : state === 'speaking' ? 'Speaking' : 'Zara · AI Sales Advisor'}
      </div>
    </div>
  );
}
