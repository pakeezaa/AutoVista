/**
 * ────────────────────────────────────────────────────────────────
 *  AI ENVIRONMENT – the one file that wires everything together.
 *
 *  Pipeline per question:
 *    1. RAG:    the viewed car's DB record -> fact sheet -> system prompt   (prompt.js / facts.js)
 *    2. Brain:  LLM provider (Groq / Gemini / any OpenAI-compatible)       (providers/*)
 *    3. Guard:  every number in the reply must exist in the car record      (facts.js -> checkGrounding)
 *    4. Safety: if the LLM fails/hallucinates -> deterministic rules engine (rules.js)
 *
 *  To plug in YOUR OWN model: add a provider in providers/, register it in getProviders() below.
 * ────────────────────────────────────────────────────────────────
 */
import { config } from '../config.js';
import { buildSystemPrompt } from './prompt.js';
import { checkGrounding } from './facts.js';
import { rulesAnswer } from './rules.js';
import { detectLanguage } from './lang.js';
import { openAICompat } from './providers/openaiCompat.js';
import { gemini } from './providers/gemini.js';

function getProviders() {
  const { groq, gemini: g, openai } = config.ai;
  const list = {};
  if (groq.key) list.groq = openAICompat({ name: 'groq', baseUrl: groq.baseUrl, apiKey: groq.key, model: groq.model });
  if (g.key) list.gemini = gemini({ apiKey: g.key, model: g.model });
  if (openai.model) list.openai = openAICompat({ name: 'openai', baseUrl: openai.baseUrl, apiKey: openai.key, model: openai.model });
  // ➕ Add your own provider here, e.g.  list.mine = { name:'mine', chat: async ({system,history,message}) => '...json string...' }
  return list;
}

export function activeProvider() {
  const providers = getProviders();
  const want = config.ai.provider;
  if (want === 'rules') return null;
  if (want !== 'auto') return providers[want] || null;
  return providers.groq || providers.gemini || providers.openai || null;
}

export function aiStatus() {
  const p = activeProvider();
  return {
    provider: p ? p.name : 'rules',
    llm: !!p,
    stt: !!config.ai.groq.key,
    tts: config.ai.edgeTts,
  };
}

function parseModelJson(raw) {
  const text = String(raw || '').trim();
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        /* fall through */
      }
    }
    return { reply: text, action: { type: 'none' } };
  }
}

function sanitizeAction(action, car) {
  if (!action || typeof action !== 'object') return { type: 'none' };
  if (action.type === 'focus_hotspot') {
    const ok = (car.hotspots || []).some((h) => String(h._id || h.id) === String(action.hotspotId));
    return ok ? { type: 'focus_hotspot', hotspotId: String(action.hotspotId) } : { type: 'none' };
  }
  if (action.type === 'set_view' && ['interior', 'exterior'].includes(action.view)) return { type: 'set_view', view: action.view };
  if (action.type === 'open_booking') return { type: 'open_booking' };
  if (action.type === 'show_emi') return car.installmentsAllowed === false ? { type: 'none' } : { type: 'show_emi', downPct: Number(action.downPct) || 30, years: Number(action.years) || 5, rate: Number(action.rate) || 20 };
  return { type: 'none' };
}

export async function answer({ car, message, history = [], context = {}, langPref = 'auto' }) {
  const started = Date.now();
  const provider = activeProvider();
  const rules = rulesAnswer({ car, message, langPref, context });

  // Installment questions are pure maths: always answered by the deterministic engine (LLMs get arithmetic wrong).
  if (!provider || /(^|\+)emi($|\+)/.test(rules.intent)) {
    return { ...rules, provider: provider ? `${provider.name}→rules` : 'rules', grounded: true, latencyMs: Date.now() - started };
  }

  try {
    const raw = await provider.chat({
      system: buildSystemPrompt({ car, context, langPref }),
      history,
      message,
    });
    const parsed = parseModelJson(raw);
    const reply = String(parsed.reply || '').trim();
    if (!reply) throw new Error('Empty reply from model');

    const check = checkGrounding(reply, car);
    if (!check.ok) {
      // Hallucination guard tripped -> use the deterministic, DB-grounded answer instead.
      return {
        ...rules,
        provider: `${provider.name}→rules`,
        grounded: true,
        guard: { blocked: reply, ungroundedNumbers: check.bad },
        latencyMs: Date.now() - started,
      };
    }
    return {
      reply,
      language: ['ur', 'roman', 'en'].includes(parsed.language) ? parsed.language : detectLanguage(reply),
      action: sanitizeAction(parsed.action, car),
      provider: provider.name,
      grounded: true,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    console.warn(`[ai] ${provider.name} failed, using rules engine:`, err.message);
    return { ...rules, provider: `${provider.name}→rules`, grounded: true, error: err.message, latencyMs: Date.now() - started };
  }
}
