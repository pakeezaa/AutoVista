/**
 * Generic OpenAI-compatible chat provider.
 * Works with Groq, OpenAI, Ollama (http://localhost:11434/v1), LM Studio, vLLM, OpenRouter, ...
 */
export function openAICompat({ name, baseUrl, apiKey, model, jsonMode = true, timeoutMs = 15000 }) {
  return {
    name,
    async chat({ system, history = [], message }) {
      const messages = [
        { role: 'system', content: system },
        ...history.slice(-8).map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: String(h.text || '') })),
        { role: 'user', content: message },
      ];
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.2,
          max_tokens: 400,
          ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`${name} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      return data.choices?.[0]?.message?.content || '';
    },
  };
}
