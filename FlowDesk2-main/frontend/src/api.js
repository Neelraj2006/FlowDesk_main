const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, '');

export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(`${API_BASE}/api${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });

  const j = await r.json().catch(() => ({}));

  if (!r.ok) throw new Error(j.error || 'Request failed');

  return j.data;
}