import { useEffect, useState } from 'react'; import { Link } from 'react-router-dom'; import { X } from 'lucide-react';
import { api } from '../api.js'; import { useAuth } from '../auth.jsx';
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export default function BookingModal({ doctor, onClose }) {
  const { user } = useAuth();
  const [date, setDate] = useState(iso(1)); const [slots, setSlots] = useState(null); const [slot, setSlot] = useState(null);
  const [f, setF] = useState({ patientName: '', phone: '', email: user?.email || '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(null);
  const load = () => { setSlots(null); setSlot(null); api(`/doctors/${doctor.id}/slots?date=${date}`).then(setSlots).catch((e) => setErr(e.message)); };
  useEffect(load, [date]);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { setDone(await api('/appointments', { method: 'POST', body: { slotId: slot.id, ...f } })); }
    catch (x) { setErr(x.message); load(); } finally { setBusy(false); }
  };
  const t = (s) => new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (<div className="fixed inset-0 z-[2000] flex items-center justify-center bg-navy/40 p-4" role="dialog" aria-modal="true">
    <div className="max-h-[92vh] w-full max-w-lg overflow-auto rounded-3xl bg-white p-6 shadow-xl">
      <div className="flex items-start justify-between"><div><h2 className="text-xl font-extrabold">Book with {doctor.full_name}</h2><p className="text-sm text-navy/70">{doctor.clinic_name}, {doctor.city} · ₹{doctor.fee}</p></div>
        <button onClick={onClose} aria-label="Close"><X /></button></div>
      {done ? (<div className="mt-6 text-center"><h3 className="text-lg font-bold">Appointment requested</h3><p className="mt-1 text-navy/70">Reference #{done.id}. Status: {done.status}. The clinic will confirm it.</p>
        {!user && <p className="mt-3 text-sm">Want to track or reschedule it? <Link className="font-semibold text-flow-blue" to="/register">Create an account</Link> and book while logged in.</p>}
        <button className="btn-primary mt-5" onClick={onClose}>Done</button></div>) : (
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm font-semibold">Date<input type="date" min={iso(0)} value={date} onChange={(e) => setDate(e.target.value)} className="input mt-1" /></label>
        <div><p className="text-sm font-semibold">Available times</p>
          {slots === null ? <p className="mt-2 text-sm text-navy/60">Loading times…</p> : slots.length === 0 ? <p className="mt-2 text-sm text-navy/60">No free times on this date. Try another day.</p> :
          <div className="mt-2 grid grid-cols-4 gap-2">{slots.map((s) => <button type="button" key={s.id} onClick={() => setSlot(s)} className={`rounded-xl border px-2 py-2 text-sm ${slot?.id === s.id ? 'border-flow-blue bg-flow-blue text-white' : 'border-navy/15'}`}>{t(s.starts_at)}</button>)}</div>}</div>
        <input required className="input" placeholder="Full name" value={f.patientName} onChange={(e) => setF({ ...f, patientName: e.target.value })} />
        <input required className="input" placeholder="Contact number" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <input required type="email" className="input" placeholder="Email address" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <button className="btn-primary w-full" disabled={!slot || busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
      </form>)}
    </div></div>);
}
