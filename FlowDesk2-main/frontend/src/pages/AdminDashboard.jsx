import { useEffect, useState } from 'react'; import { api } from '../api.js'; import { Badge, Tabs, Modal, Stat, Flash, Empty, when } from '../components/ui.jsx';
const useList = (path) => { const [rows, setRows] = useState(null); const load = () => api(path).then(setRows).catch(() => setRows([])); useEffect(() => { setRows(null); load(); }, [path]); return [rows, load]; };
const Search = ({ value, onChange }) => <input className="input mb-3 max-w-xs" placeholder="Search…" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Search" />;
const Table = ({ head, rows, empty }) => !rows ? <div className="h-24 animate-pulse rounded-2xl bg-slate-100" /> : !rows.length ? <Empty>{empty}</Empty> :
  <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-navy/60"><tr>{head.map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>;

function Overview() {
  const [s, setS] = useState(null); useEffect(() => { api('/admin/stats').then(setS); }, []); if (!s) return <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />;
  const max = Math.max(1, ...s.activity.map((a) => a.n));
  return (<div className="space-y-4"><div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Stat label="Registered clinics" value={s.clinics.total} /><Stat label="Approved" value={s.clinics.approved} /><Stat label="Pending applications" value={s.clinics.pending} /><Stat label="Rejected" value={s.clinics.rejected} />
    <Stat label="Doctors" value={s.doctors} /><Stat label="Patients" value={s.patients} /><Stat label="Appointments" value={s.appointments.total} /><Stat label="Cancelled" value={s.appointments.cancelled} /></div>
    <div className="rounded-2xl border border-navy/10 p-4"><p className="font-bold">Bookings in the last 7 days</p>{!s.activity.length ? <p className="mt-2 text-sm text-navy/60">No bookings this week.</p> :
      <div className="mt-3 flex h-32 items-end gap-3">{s.activity.map((a) => <div key={a.day} className="flex flex-1 flex-col items-center gap-1"><span className="text-xs">{a.n}</span><div className="w-full rounded-t-lg bg-gradient-to-t from-flow-cyan to-flow-blue" style={{ height: `${(a.n / max) * 100}%` }} /><span className="text-xs text-navy/60">{a.day}</span></div>)}</div>}</div></div>);
}

function Clinics({ flash, only }) {
  const [q, setQ] = useState(''); const [rows, load] = useList(`/admin/clinics?q=${encodeURIComponent(q)}${only ? '&status=' + only : ''}`); const [view, setView] = useState(null); const [reason, setReason] = useState('');
  const open = async (id) => { setReason(''); setView(await api(`/admin/clinics/${id}`)); };
  const act = async (path, body, ok) => { try { await api(path, { method: 'POST', body }); flash(ok); setView(null); load(); } catch (e) { flash(e.message); } };
  return (<div><Search value={q} onChange={setQ} /><Table head={['Clinic', 'City', 'Doctors', 'Status', 'Account', '']} empty={only ? 'No applications waiting.' : 'No clinics found.'} rows={rows?.map((c) => (
    <tr key={c.id} className="border-t border-navy/10"><td className="p-2 font-semibold">{c.name}{c.is_demo && <span className="ml-1 text-xs text-navy/50">demo</span>}</td><td>{c.city}</td><td>{c.doctors}</td><td><Badge s={c.status} /></td><td><Badge s={c.account_status || 'active'} /></td>
      <td className="space-x-1 whitespace-nowrap"><button className="btn-ghost !px-3 !py-1" onClick={() => open(c.id)}>Review</button>
        <button className="btn-ghost !px-3 !py-1" onClick={() => act(`/admin/clinics/${c.id}/account`, { status: c.account_status === 'suspended' ? 'active' : 'suspended' }, 'Account updated.')}>{c.account_status === 'suspended' ? 'Reactivate' : 'Suspend'}</button></td></tr>))} />
    {view && <Modal title={view.name} onClose={() => setView(null)}><div className="space-y-2 text-sm"><p><b>Status:</b> <Badge s={view.status} /></p>{view.rejection_reason && <p><b>Last rejection:</b> {view.rejection_reason}</p>}
      <p>{view.category} · {view.address}, {view.city}, {view.state} {view.pincode}</p><p>{view.phone} · {view.email} · Owner login: {view.owner_email}</p><p>{view.description}</p><p><b>Facilities:</b> {view.facilities.join(', ') || '–'}</p><p><b>Coordinates:</b> {view.lat}, {view.lng}</p>
      <div className="flex gap-2">{(view.photos || []).map((p, i) => <img key={i} src={p} alt="" className="h-16 w-16 rounded-xl object-cover" />)}</div>
      {view.documents.map((d, i) => <p key={i}><b>Licence:</b> {d.licence_no} {d.file_data ? <a className="font-semibold text-flow-blue" href={d.file_data} download={`licence-${view.id}`}>Download document</a> : '(no document uploaded)'}</p>)}
      {view.status !== 'approved' && <button className="btn-primary w-full" onClick={() => act(`/admin/clinics/${view.id}/approve`, undefined, 'Clinic approved and now public.')}>Approve</button>}
      {view.status !== 'rejected' && <div className="space-y-2 border-t border-navy/10 pt-3"><textarea className="input" rows={2} placeholder="Reason for rejection (shown to the clinic)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button className="btn-ghost w-full" disabled={reason.trim().length < 3} onClick={() => act(`/admin/clinics/${view.id}/reject`, { reason }, 'Clinic rejected.')}>Reject with reason</button></div>}</div></Modal>}</div>);
}

function Doctors({ flash }) {
  const [q, setQ] = useState(''); const [rows, load] = useList(`/admin/doctors?q=${encodeURIComponent(q)}`);
  const verify = async (d) => { await api(`/admin/doctors/${d.id}/verify`, { method: 'POST', body: { verified: !d.verified } }); load(); };
  const del = async (d) => { if (!confirm(`Remove ${d.full_name} from the platform?`)) return; await api(`/admin/doctors/${d.id}`, { method: 'DELETE' }); flash('Doctor removed.'); load(); };
  return (<div><Search value={q} onChange={setQ} /><Table head={['Doctor', 'Clinic', 'Specialties', 'Verified', '']} empty="No doctors found." rows={rows?.map((d) => (<tr key={d.id} className="border-t border-navy/10"><td className="p-2 font-semibold">{d.full_name}</td><td>{d.clinic}</td><td>{d.specialties.join(', ')}</td><td>{d.verified ? 'Yes' : 'No'}</td>
    <td className="space-x-1 whitespace-nowrap"><button className="btn-ghost !px-3 !py-1" onClick={() => verify(d)}>{d.verified ? 'Unverify' : 'Verify'}</button><button className="btn-ghost !px-3 !py-1" onClick={() => del(d)}>Remove</button></td></tr>))} /></div>);
}
function Patients({ flash }) {
  const [q, setQ] = useState(''); const [rows, load] = useList(`/admin/patients?q=${encodeURIComponent(q)}`);
  const toggle = async (p) => { await api(`/admin/patients/${p.id}`, { method: 'PATCH', body: { status: p.status === 'active' ? 'suspended' : 'active' } }); flash('Account updated.'); load(); };
  return (<div><Search value={q} onChange={setQ} /><Table head={['Name', 'Email', 'Joined', 'Status', '']} empty="No patients found." rows={rows?.map((p) => (<tr key={p.id} className="border-t border-navy/10"><td className="p-2 font-semibold">{p.full_name}</td><td>{p.email}</td><td>{when(p.created_at)}</td><td><Badge s={p.status} /></td>
    <td><button className="btn-ghost !px-3 !py-1" onClick={() => toggle(p)}>{p.status === 'active' ? 'Suspend' : 'Reactivate'}</button></td></tr>))} /></div>);
}
function Appts() {
  const [d, setD] = useState(''); const [c, setC] = useState(''); const [clinics] = useList('/admin/clinics'); const [rows] = useList(`/admin/appointments?${new URLSearchParams({ ...(d && { date: d }), ...(c && { clinicId: c }) })}`);
  return (<div><div className="mb-3 flex flex-wrap gap-2"><select className="input w-auto" value={c} onChange={(e) => setC(e.target.value)}><option value="">All clinics</option>{clinics?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><input type="date" className="input w-auto" value={d} onChange={(e) => setD(e.target.value)} aria-label="Date" /></div>
    <Table head={['When', 'Clinic', 'Doctor', 'Patient', 'Status']} empty="No appointments match." rows={rows?.map((a) => <tr key={a.id} className="border-t border-navy/10"><td className="p-2">{when(a.starts_at)}</td><td>{a.clinic}</td><td>{a.doctor}</td><td>{a.patient_name}</td><td><Badge s={a.status} /></td></tr>)} /></div>);
}
function Specialties({ flash }) {
  const [rows, load] = useList('/doctors/specialties'); const [n, setN] = useState('');
  const add = async (e) => { e.preventDefault(); try { await api('/admin/specialties', { method: 'POST', body: { name: n } }); setN(''); flash('Specialty added.'); load(); } catch (x) { flash(x.message); } };
  const rename = async (s) => { const name = prompt('New name', s.name); if (name && name !== s.name) { try { await api(`/admin/specialties/${s.id}`, { method: 'PUT', body: { name } }); load(); } catch (x) { flash(x.message); } } };
  const del = async (s) => { if (confirm(`Delete ${s.name}? Doctors lose this tag.`)) { await api(`/admin/specialties/${s.id}`, { method: 'DELETE' }); load(); } };
  return (<div><form onSubmit={add} className="mb-3 flex gap-2"><input required className="input max-w-xs" placeholder="New specialty" value={n} onChange={(e) => setN(e.target.value)} /><button className="btn-primary">Add</button></form>
    <div className="flex flex-wrap gap-2">{rows?.map((s) => <span key={s.id} className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-sm">{s.name}<button onClick={() => rename(s)} className="text-flow-blue">Edit</button><button onClick={() => del(s)} className="text-red-600">Delete</button></span>)}</div></div>);
}

export default function AdminDashboard() {
  const [tab, setTab] = useState('Overview'); const [msg, setMsg] = useState(''); const flash = (m) => { setMsg(m); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (<div className="mx-auto max-w-6xl px-4 py-8"><h1 className="mb-4 text-2xl font-extrabold">Platform admin</h1><Flash msg={msg} />
    <Tabs tabs={['Overview', 'Applications', 'Clinics', 'Doctors', 'Patients', 'Appointments', 'Specialties']} value={tab} onChange={setTab} />
    <div className="mt-5">{tab === 'Overview' && <Overview />}{tab === 'Applications' && <Clinics flash={flash} only="pending" />}{tab === 'Clinics' && <Clinics flash={flash} />}{tab === 'Doctors' && <Doctors flash={flash} />}
      {tab === 'Patients' && <Patients flash={flash} />}{tab === 'Appointments' && <Appts />}{tab === 'Specialties' && <Specialties flash={flash} />}</div></div>);
}
