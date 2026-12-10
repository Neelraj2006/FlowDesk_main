import { X } from 'lucide-react';
const COLORS = { pending: 'bg-amber-100 text-amber-800', confirmed: 'bg-sky-100 text-sky-800', completed: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-slate-200 text-slate-700',
  approved: 'bg-emerald-100 text-emerald-800', rejected: 'bg-red-100 text-red-800', active: 'bg-emerald-100 text-emerald-800', suspended: 'bg-red-100 text-red-800' };
export const Badge = ({ s }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORS[s] || 'bg-slate-100'}`}>{s}</span>;
export const Tabs = ({ tabs, value, onChange }) => (<div className="flex gap-1 overflow-x-auto border-b border-navy/10" role="tablist">{tabs.map((t) => (
  <button key={t} role="tab" aria-selected={value === t} onClick={() => onChange(t)} className={`whitespace-nowrap px-4 py-2 text-sm font-semibold ${value === t ? 'border-b-2 border-flow-blue text-flow-blue' : 'text-navy/60'}`}>{t}</button>))}</div>);
export const Modal = ({ title, onClose, children }) => (<div className="fixed inset-0 z-[2000] flex items-center justify-center bg-navy/40 p-4" role="dialog" aria-modal="true"><div className="max-h-[92vh] w-full max-w-lg overflow-auto rounded-3xl bg-white p-6 shadow-xl">
  <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-extrabold">{title}</h2><button onClick={onClose} aria-label="Close"><X /></button></div>{children}</div></div>);
export const Field = ({ label, ...p }) => <label className="block text-sm font-semibold">{label}<input className="input mt-1 font-normal" {...p} /></label>;
export const Stat = ({ label, value }) => <div className="rounded-2xl bg-slate-50 p-4"><p className="text-2xl font-extrabold">{value ?? '–'}</p><p className="text-sm text-navy/70">{label}</p></div>;
export const Flash = ({ msg }) => msg ? <p role="status" className="mb-3 rounded-xl bg-sky-50 p-3 text-sm">{msg}</p> : null;
export const Empty = ({ children }) => <p className="rounded-2xl bg-slate-50 p-6 text-center text-navy/60">{children}</p>;
export const when = (s) => new Date(s).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
// Read an image/PDF into a data URL, enforcing a size cap in the browser too (server re-checks).
export const readFile = (file, max) => new Promise((res, rej) => { if (file.size > max) return rej(new Error(`File too large (max ${Math.round(max / 1024)} KB)`)); const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
