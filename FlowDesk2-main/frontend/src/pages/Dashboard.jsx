import { useEffect, useState } from 'react'; import { api } from '../api.js';
const t = (s) => new Date(s).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
export default function Dashboard() {
  const [list, setList] = useState(null); const [msg, setMsg] = useState(''); const [resched, setResched] = useState(null); const [date, setDate] = useState(''); const [slots, setSlots] = useState([]);
  const load = () => api('/appointments/mine').then(setList).catch((e) => setMsg(e.message)); useEffect(() => { load(); }, []);
  const cancel = async (a) => { if (!confirm('Cancel this appointment?')) return; try { await api(`/appointments/${a.id}/cancel`, { method: 'POST' }); setMsg('Appointment cancelled.'); load(); } catch (e) { setMsg(e.message); } };
  const openResched = (a) => { setResched(a); setDate(''); setSlots([]); };
  const pickDate = async (v) => { setDate(v); setSlots(await api(`/doctors/${resched.doctor_id}/slots?date=${v}`)); };
  const doResched = async (slotId) => { try { await api(`/appointments/${resched.id}/reschedule`, { method: 'POST', body: { slotId } }); setMsg('Appointment rescheduled.'); setResched(null); load(); } catch (e) { setMsg(e.message); } };
  const now = Date.now(); const up = list?.filter((a) => new Date(a.starts_at) > now && a.status !== 'cancelled') || []; const past = list?.filter((a) => !up.includes(a)) || [];
  const Row = ({ a, live }) => (<li className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-navy/10 p-4"><div><p className="font-bold">{a.doctor}</p><p className="text-sm text-navy/70">{a.clinic} · {t(a.starts_at)}</p></div>
    <div className="flex items-center gap-2"><span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold">{a.status}</span>
      {live && ['pending', 'confirmed'].includes(a.status) && <><button className="btn-ghost !py-1 text-sm" onClick={() => openResched(a)}>Reschedule</button><button className="btn-ghost !py-1 text-sm" onClick={() => cancel(a)}>Cancel</button></>}</div></li>);
  return (<div className="mx-auto max-w-3xl px-4 py-10"><h1 className="text-3xl font-extrabold">My appointments</h1>
    {msg && <p role="status" className="mt-3 rounded-xl bg-sky-50 p-3 text-sm">{msg}</p>}
    {list === null ? <div className="mt-6 h-24 animate-pulse rounded-2xl bg-slate-100" /> : <>
      <h2 className="mt-6 text-lg font-bold">Upcoming</h2>{up.length ? <ul className="mt-2 space-y-2">{up.map((a) => <Row key={a.id} a={a} live />)}</ul> : <p className="mt-2 text-navy/60">Nothing booked. Find a doctor to book your next visit.</p>}
      <h2 className="mt-8 text-lg font-bold">History</h2>{past.length ? <ul className="mt-2 space-y-2">{past.map((a) => <Row key={a.id} a={a} />)}</ul> : <p className="mt-2 text-navy/60">No past appointments.</p>}</>}
    {resched && <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-navy/40 p-4"><div className="w-full max-w-md rounded-3xl bg-white p-6"><h2 className="text-lg font-bold">Reschedule with {resched.doctor}</h2>
      <input type="date" className="input mt-3" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => pickDate(e.target.value)} />
      <div className="mt-3 grid grid-cols-4 gap-2">{slots.map((s) => <button key={s.id} className="rounded-xl border border-navy/15 py-2 text-sm hover:border-flow-blue" onClick={() => doResched(s.id)}>{new Date(s.starts_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</button>)}</div>
      {date && !slots.length && <p className="mt-2 text-sm text-navy/60">No free times that day.</p>}<button className="btn-ghost mt-4" onClick={() => setResched(null)}>Close</button></div></div>}
  </div>);
}
