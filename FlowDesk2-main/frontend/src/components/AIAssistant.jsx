import { useState } from 'react'; import { Link } from 'react-router-dom'; import { Sparkles, X } from 'lucide-react'; import { api } from '../api.js';
export default function AIAssistant() {
  const [open, setOpen] = useState(false); const [mode, setMode] = useState('discover'); const [text, setText] = useState(''); const [out, setOut] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const ask = async (e) => { e.preventDefault(); setBusy(true); setErr(''); setOut(null);
    try { setOut(await api(mode === 'discover' ? '/ai/discover' : '/ai/assistant', { method: 'POST', body: { message: text } })); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  if (!open) return <button onClick={() => setOpen(true)} className="btn-primary fixed bottom-5 right-5 z-[1500] shadow-lg"><Sparkles size={16} />Ask AI</button>;
  return (<div className="glass fixed bottom-5 right-5 z-[1500] w-[min(92vw,380px)] rounded-3xl bg-white p-4 shadow-xl">
    <div className="flex items-center justify-between"><p className="font-bold">FlowDesk assistant</p><button onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18} /></button></div>
    <div className="mt-2 flex gap-2 text-sm">{[['discover', 'Find a specialty'], ['help', 'Booking help']].map(([k, l]) => <button key={k} onClick={() => { setMode(k); setOut(null); }} className={`rounded-full px-3 py-1 ${mode === k ? 'bg-flow-blue text-white' : 'bg-slate-100'}`}>{l}</button>)}</div>
    <form onSubmit={ask} className="mt-3 space-y-2"><textarea required minLength={3} maxLength={500} rows={3} className="input" value={text} onChange={(e) => setText(e.target.value)}
      placeholder={mode === 'discover' ? 'e.g. I need someone for recurring headaches' : 'e.g. How do I book an appointment?'} />
      <p className="text-xs text-navy/60">Don't include names, phone numbers or other personal details.</p>
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Thinking…' : 'Ask'}</button></form>
    {err && <p role="alert" className="mt-2 text-sm text-red-600">{err}</p>}
    {out && <div className="mt-3 text-sm"><p>{out.reply}</p>
      {out.specialties?.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{out.specialties.map((s) => <Link key={s} onClick={() => setOpen(false)} to={`/search?specialty=${encodeURIComponent(s)}`} className="btn-ghost !py-1 text-sm">Find {s}</Link>)}</div>}
      <p className="mt-2 text-xs text-navy/60">{out.disclaimer}{out.fallback ? ' (Basic mode: AI is currently unavailable.)' : ''}</p></div>}
  </div>);
}
