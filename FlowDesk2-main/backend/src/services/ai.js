// Provider-agnostic: swap `generate` to change AI vendor. Returns null when unavailable -> callers use fallbacks.
export async function generate(system, user) {
  const key = process.env.GEMINI_API_KEY; if (!key) return null;
  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: 600, temperature: 0.3 } }),
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || null;
  } catch { return null; }
}
export const SAFETY = 'You are FlowDesk\'s assistant. Give general information only. Never diagnose, never prescribe medicines, never recommend treatment. Encourage consulting a qualified healthcare professional. If the user describes an emergency, tell them to contact local emergency services immediately. Keep answers under 120 words.';
// Strip obvious personal identifiers before text leaves our server.
export const redact = (s) => s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/\+?\d[\d\s-]{7,}\d/g, '[number]').slice(0, 500);
