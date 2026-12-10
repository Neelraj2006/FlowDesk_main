import { useEffect, useState } from 'react'; import { api } from '../api.js'; import { Badge, Tabs, Modal, Field, Stat, Flash, Empty, when, readFile } from '../components/ui.jsx';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Overview({ data }) {
  const [ai, setAi] = useState(null); const [busy, setBusy] = useState(false); const s = data.stats; const c = data.clinic;
  const run = async () => { setBusy(true); try { setAi(await api('/ai/clinic-summary', { method: 'POST' })); } finally { setBusy(false); } };
  return (<div className="space-y-4">
    {c.status === 'pending' && <p className="rounded-2xl bg-amber-50 p-4 text-sm">Your application is pending review. Your clinic is hidden from patients until an administrator approves it.</p>}
    {c.status === 'rejected' && <p className="rounded-2xl bg-red-50 p-4 text-sm">Application rejected: {c.rejection_reason}. Update your clinic profile and save to resubmit.</p>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Stat label="Total appointments" value={s.total} /><Stat label="Today" value={s.today} /><Stat label="Upcoming" value={s.upcoming} /><Stat label="Completed" value={s.completed} />
      <Stat label="Cancelled" value={s.cancelled} /><Stat label="Doctors" value={s.doctors} /><Stat label="Revenue (completed visits)" value={`₹${s.revenue}`} /></div>
    <div className="rounded-2xl border border-navy/10 p-4"><div className="flex items-center justify-between"><p className="font-bold">AI daily summary</p><button className="btn-primary !py-1.5 text-sm" onClick={run} disabled={busy}>{busy ? 'Working…' : 'Summarise my schedule'}</button></div>
      {ai && <><p className="mt-3 text-sm">{ai.summary}</p><p className="mt-2 text-xs text-navy/60">Built from your clinic's appointment counts only; no patient details are shared. {ai.fallback ? 'Basic mode: AI unavailable.' : 'Informational only.'}</p></>}</div></div>);
}

function Appointments({ doctors, flash }) {
  const [list, setList] = useState(null); const [f, setF] = useState({ doctorId: '', date: '' }); const [rs, setRs] = useState(null); const [rd, setRd] = useState(''); const [slots, setSlots] = useState([]);
  const load = () => api('/clinic/appointments?' + new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v)))).then(setList).catch((e) => flash(e.message));
  useEffect(() => { load(); }, [f.doctorId, f.date]);
  const set = async (a, status) => { if (status === 'cancelled' && !confirm('Cancel this appointment?')) return; try { await api(`/clinic/appointments/${a.id}`, { method: 'PATCH', body: { status } }); flash(`Appointment #${a.id} ${status}.`); load(); } catch (e) { flash(e.message); } };
  const pick = async (v) => { setRd(v); setSlots(await api(`/doctors/${rs.doctor_id}/slots?date=${v}`)); };
  const move = async (slotId) => { try { await api(`/clinic/appointments/${rs.id}/reschedule`, { method: 'POST', body: { slotId } }); flash('Rescheduled.'); setRs(null); load(); } catch (e) { flash(e.message); } };
  return (<div><div className="mb-3 flex flex-wrap gap-2"><select className="input w-auto" value={f.doctorId} onChange={(e) => setF({ ...f, doctorId: e.target.value })}><option value="">All doctors</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select>
    <input type="date" className="input w-auto" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Filter by date" />{(f.doctorId || f.date) && <button className="btn-ghost" onClick={() => setF({ doctorId: '', date: '' })}>Clear</button>}</div>
    {list === null ? <div className="h-24 animate-pulse rounded-2xl bg-slate-100" /> : !list.length ? <Empty>No appointments match.</Empty> :
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-navy/60"><tr><th className="p-2">When</th><th>Doctor</th><th>Patient</th><th>Contact</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {list.map((a) => (<tr key={a.id} className="border-t border-navy/10"><td className="p-2">{when(a.starts_at)}</td><td>{a.doctor}</td><td>{a.patient_name}</td><td>{a.phone}<br /><span className="text-xs text-navy/60">{a.email}</span></td><td><Badge s={a.status} /></td>
        <td className="space-x-1 whitespace-nowrap">{a.status === 'pending' && <button className="btn-ghost !px-3 !py-1" onClick={() => set(a, 'confirmed')}>Confirm</button>}
          {a.status === 'confirmed' && <button className="btn-ghost !px-3 !py-1" onClick={() => set(a, 'completed')}>Complete</button>}
          {['pending', 'confirmed'].includes(a.status) && <><button className="btn-ghost !px-3 !py-1" onClick={() => { setRs(a); setRd(''); setSlots([]); }}>Reschedule</button><button className="btn-ghost !px-3 !py-1" onClick={() => set(a, 'cancelled')}>Cancel</button></>}</td></tr>))}</tbody></table></div>}
    {rs && <Modal title={`Reschedule #${rs.id}`} onClose={() => setRs(null)}><input type="date" className="input" min={new Date().toISOString().slice(0, 10)} value={rd} onChange={(e) => pick(e.target.value)} />
      <div className="mt-3 grid grid-cols-4 gap-2">{slots.map((s) => <button key={s.id} className="rounded-xl border border-navy/15 py-2 text-sm hover:border-flow-blue" onClick={() => move(s.id)}>{new Date(s.starts_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</button>)}</div>{rd && !slots.length && <p className="mt-2 text-sm text-navy/60">No free times that day.</p>}</Modal>}</div>);
}

function Doctors({ doctors, specs, reload, flash }) {
  const blank = { fullName: '', qualifications: '', experienceYears: 5, fee: 500, bio: '', photoUrl: '', specialties: [] }; const [form, setForm] = useState(null); const [id, setId] = useState(null);
  const edit = (d) => { setId(d?.id || null); setForm(d ? { fullName: d.full_name, qualifications: d.qualifications || '', experienceYears: d.experience_years, fee: d.fee, bio: d.bio || '', photoUrl: '', specialties: d.specialties } : blank); };
  const save = async (e) => { e.preventDefault(); try { await api(id ? `/clinic/doctors/${id}` : '/clinic/doctors', { method: id ? 'PUT' : 'POST', body: { ...form, photoUrl: form.photoUrl || undefined } }); flash('Doctor saved.'); setForm(null); reload(); } catch (x) { flash(x.message); } };
  const del = async (d) => { if (!confirm(`Remove ${d.full_name}? Their upcoming appointments will be cancelled.`)) return; try { await api(`/clinic/doctors/${d.id}`, { method: 'DELETE' }); flash('Doctor removed.'); reload(); } catch (x) { flash(x.message); } };
  const toggle = (s) => setForm((f) => ({ ...f, specialties: f.specialties.includes(s) ? f.specialties.filter((x) => x !== s) : [...f.specialties, s] }));
  return (<div><button className="btn-primary mb-3" onClick={() => edit(null)}>Add doctor</button>
    {!doctors.length ? <Empty>No doctors yet. Add your first doctor so patients can book.</Empty> : <ul className="space-y-2">{doctors.map((d) => (<li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-navy/10 p-3">
      <div className="flex items-center gap-3"><img src={d.photo_url} alt="" className="h-12 w-12 rounded-xl bg-sky-100 object-cover" /><div><p className="font-bold">{d.full_name}</p><p className="text-sm text-navy/70">{d.specialties.join(', ')} · ₹{d.fee} · {d.experience_years} yrs</p></div></div>
      <div className="space-x-1"><button className="btn-ghost !py-1" onClick={() => edit(d)}>Edit</button><button className="btn-ghost !py-1" onClick={() => del(d)}>Remove</button></div></li>))}</ul>}
    {form && <Modal title={id ? 'Edit doctor' : 'Add doctor'} onClose={() => setForm(null)}><form onSubmit={save} className="space-y-3">
      <Field label="Full name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /><Field label="Qualifications" value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} />
      <div className="grid grid-cols-2 gap-3"><Field label="Experience (years)" type="number" min="0" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} /><Field label="Consultation fee (₹)" type="number" min="0" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} /></div>
      <label className="block text-sm font-semibold">Biography<textarea rows={3} className="input mt-1 font-normal" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
      <div><p className="text-sm font-semibold">Specialties</p><div className="mt-1 flex flex-wrap gap-2">{specs.map((s) => <button type="button" key={s.id} onClick={() => toggle(s.name)} className={`rounded-full border px-3 py-1 text-sm ${form.specialties.includes(s.name) ? 'border-flow-blue bg-flow-blue text-white' : 'border-navy/15'}`}>{s.name}</button>)}</div></div>
      <label className="block text-sm font-semibold">Profile photo (JPG/PNG/WebP, 250 KB max)<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm font-normal" onChange={async (e) => { try { setForm({ ...form, photoUrl: await readFile(e.target.files[0], 250 * 1024) }); } catch (x) { flash(x.message); } }} /></label>
      <button className="btn-primary w-full" disabled={!form.specialties.length}>Save doctor</button></form></Modal>}</div>);
}

function Availability({ doctors, flash }) {
  const [did, setDid] = useState(doctors[0]?.id || ''); const [rules, setRules] = useState({}); const [off, setOff] = useState([]); const [day, setDay] = useState('');
  const load = async () => { if (!did) return; const a = await api(`/clinic/doctors/${did}/availability`); setRules(Object.fromEntries(a.rules.map((r) => [r.weekday, { on: true, open: r.open, close: r.close, minutes: r.minutes }]))); setOff(a.unavailable); };
  useEffect(() => { load().catch((e) => flash(e.message)); }, [did]);
  const upd = (w, patch) => setRules((r) => ({ ...r, [w]: { on: false, open: '09:00', close: '13:00', minutes: 30, ...r[w], ...patch } }));
  const save = async () => { try { await api(`/clinic/doctors/${did}/availability`, { method: 'PUT', body: { rules: Object.entries(rules).filter(([, r]) => r.on).map(([w, r]) => ({ weekday: +w, open: r.open, close: r.close, minutes: +r.minutes })) } }); flash('Availability saved and slots generated for the next 14 days.'); } catch (e) { flash(e.message); } };
  const addOff = async () => { if (!day) return; try { await api(`/clinic/doctors/${did}/unavailable`, { method: 'POST', body: { date: day } }); setDay(''); load(); flash('Date marked unavailable.'); } catch (e) { flash(e.message); } };
  const rmOff = async (d) => { await api(`/clinic/doctors/${did}/unavailable/${d}`, { method: 'DELETE' }); load(); };
  if (!doctors.length) return <Empty>Add a doctor first.</Empty>;
  return (<div className="space-y-4"><select className="input w-auto" value={did} onChange={(e) => setDid(e.target.value)} aria-label="Doctor">{doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select>
    <div className="space-y-2">{DAYS.map((n, w) => { const r = rules[w] || { on: false, open: '09:00', close: '13:00', minutes: 30 }; return (<div key={w} className="flex flex-wrap items-center gap-2 rounded-xl border border-navy/10 p-2">
      <label className="flex w-20 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={r.on} onChange={(e) => upd(w, { on: e.target.checked })} />{n}</label>
      <input type="time" className="input w-auto" value={r.open} disabled={!r.on} onChange={(e) => upd(w, { open: e.target.value })} aria-label={`${n} opens`} /><span>to</span><input type="time" className="input w-auto" value={r.close} disabled={!r.on} onChange={(e) => upd(w, { close: e.target.value })} aria-label={`${n} closes`} />
      <select className="input w-auto" value={r.minutes} disabled={!r.on} onChange={(e) => upd(w, { minutes: e.target.value })} aria-label={`${n} slot length`}>{[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}</select></div>); })}</div>
    <button className="btn-primary" onClick={save}>Save and generate slots</button>
    <div><p className="font-bold">Unavailable dates</p><div className="mt-2 flex gap-2"><input type="date" className="input w-auto" min={new Date().toISOString().slice(0, 10)} value={day} onChange={(e) => setDay(e.target.value)} /><button className="btn-ghost" onClick={addOff}>Mark unavailable</button></div>
      <div className="mt-2 flex flex-wrap gap-2">{off.map((d) => <button key={d} className="rounded-full bg-slate-100 px-3 py-1 text-sm" onClick={() => rmOff(d)} title="Click to remove">{d} ✕</button>)}</div></div></div>);
}

function Profile({ flash, reload }) {
  const [c, setC] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api('/clinic/profile').then((p) => setC({ ...p, facilities: p.facilities.join(', '), website: p.website || '', photos: p.photos || [] })); }, []);
  if (!c) return <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />;
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });
  const save = async (e) => { e.preventDefault(); try { const r = await api('/clinic/profile', { method: 'PUT', body: { name: c.name, category: c.category || 'General', address: c.address, city: c.city, state: c.state, pincode: c.pincode, phone: c.phone, email: c.email, website: c.website, description: c.description, facilities: c.facilities.split(',').map((x) => x.trim()).filter(Boolean), photos: c.photos, lat: Number(c.lat), lng: Number(c.lng) } }); flash(r.resubmitted ? 'Saved and resubmitted for review.' : 'Clinic profile saved.'); reload(); } catch (x) { setErr(x.message); } };
  return (<form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
    {[['name', 'Clinic name'], ['category', 'Category'], ['address', 'Address'], ['city', 'City'], ['state', 'State'], ['pincode', 'PIN code'], ['phone', 'Phone'], ['email', 'Email'], ['website', 'Website'], ['facilities', 'Facilities (comma separated)'], ['lat', 'Latitude'], ['lng', 'Longitude']].map(([k, l]) => <Field key={k} label={l} required={!['website', 'facilities'].includes(k)} value={c[k] ?? ''} onChange={set(k)} />)}
    <label className="block text-sm font-semibold sm:col-span-2">Description<textarea rows={3} required className="input mt-1 font-normal" value={c.description || ''} onChange={set('description')} /></label>
    <label className="block text-sm font-semibold sm:col-span-2">Replace photographs (up to 3, 250 KB each)<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm font-normal" onChange={async (e) => { try { setC({ ...c, photos: await Promise.all([...e.target.files].slice(0, 3).map((f) => readFile(f, 250 * 1024))) }); } catch (x) { setErr(x.message); } }} /></label>
    <div className="flex gap-2 sm:col-span-2">{c.photos.map((p, i) => <img key={i} src={p} alt="" className="h-16 w-16 rounded-xl object-cover" />)}</div>
    {err && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{err}</p>}<button className="btn-primary sm:col-span-2">Save profile</button></form>);
}

export default function ClinicDashboard() {
  const [tab, setTab] = useState('Overview'); const [data, setData] = useState(null); const [doctors, setDoctors] = useState([]); const [specs, setSpecs] = useState([]); const [msg, setMsg] = useState('');
  const flash = (m) => { setMsg(m); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const reload = () => { api('/clinic/dashboard').then(setData).catch((e) => flash(e.message)); api('/clinic/doctors').then(setDoctors); };
  useEffect(() => { reload(); api('/doctors/specialties').then(setSpecs); }, []);
  if (!data) return <div className="mx-auto mt-10 h-48 max-w-5xl animate-pulse rounded-3xl bg-slate-100" />;
  return (<div className="mx-auto max-w-5xl px-4 py-8"><div className="mb-4 flex items-center gap-3"><h1 className="text-2xl font-extrabold">{data.clinic.name}</h1><Badge s={data.clinic.status} /></div>
    <Flash msg={msg} /><Tabs tabs={['Overview', 'Appointments', 'Doctors', 'Availability', 'Clinic profile']} value={tab} onChange={setTab} />
    <div className="mt-5">{tab === 'Overview' && <Overview data={data} />}{tab === 'Appointments' && <Appointments doctors={doctors} flash={flash} />}
      {tab === 'Doctors' && <Doctors doctors={doctors} specs={specs} reload={reload} flash={flash} />}{tab === 'Availability' && <Availability doctors={doctors} flash={flash} />}{tab === 'Clinic profile' && <Profile flash={flash} reload={reload} />}</div></div>);
}
