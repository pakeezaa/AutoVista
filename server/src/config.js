import 'dotenv/config';

const bool = (v, d = false) => (v === undefined ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));

export const config = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/autovista',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  autoSeed: bool(process.env.AUTO_SEED, true),
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@autovista.pk',
    password: process.env.ADMIN_PASSWORD || 'admin123',
  },
  ai: {
    provider: (process.env.AI_PROVIDER || 'auto').toLowerCase(),
    groq: {
      key: process.env.GROQ_API_KEY || '',
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      sttModel: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo',
      baseUrl: 'https://api.groq.com/openai/v1',
    },
    gemini: {
      key: process.env.GEMINI_API_KEY || '',
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    },
    openai: {
      baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
      key: process.env.OPENAI_API_KEY || '',
      model: process.env.OPENAI_MODEL || '',
    },
    edgeTts: bool(process.env.EDGE_TTS, false),
    voiceUr: process.env.EDGE_TTS_VOICE_UR || 'ur-PK-UzmaNeural',
    voiceEn: process.env.EDGE_TTS_VOICE_EN || 'en-IN-NeerjaNeural',
  },
};
