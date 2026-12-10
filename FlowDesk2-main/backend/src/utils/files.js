const bad = (m) => Object.assign(new Error(m), { status: 400 });
// Files are stored as base64 data URLs in Postgres (Vercel has no persistent disk).
export function dataUrl(v, { types, max }) {
  if (v == null || v === '') return null;
  const m = typeof v === 'string' && /^data:([\w/+.-]+);base64,/.exec(v);
  if (!m || !types.includes(m[1])) throw bad('File type not allowed');
  if (Math.floor((v.length - m[0].length) * 3 / 4) > max) throw bad('File too large');
  return v;
}
export const IMG = ['image/jpeg', 'image/png', 'image/webp'];
export const photo = (v) => (typeof v === 'string' && /^https:\/\/\S{1,480}$/.test(v)) ? v : dataUrl(v, { types: IMG, max: 250 * 1024 });
export const doc = (v) => dataUrl(v, { types: [...IMG, 'application/pdf'], max: 600 * 1024 });
export { bad };
