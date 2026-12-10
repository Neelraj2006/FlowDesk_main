import { useState } from 'react'; import { useNavigate } from 'react-router-dom'; import { api } from '../api.js'; import { useAuth } from '../auth.jsx'; import { Field, readFile } from '../components/ui.jsx';
export default function RegisterClinic() {
  const nav = useNavigate(); const { refresh } = useAuth();
  const [c, setC] = useState({ name: '', category: 'Multispeciality', address: '', city: '', state: '', pincode: '', phone: '', email: '', website: '', description: '', facilities: '', lat: '', lng: '' });
  const [o, setO] = useState({ name: '', email: '', password: '' }); const [lic, setLic] = useState(''); const [photos, setPhotos] = useState([]); const [docFile, setDocFile] = useState(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setC((x) => ({ ...x, lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5) })), () => setErr('Location permission denied. Enter coordinates manually.'));
  const pick = async (e, max, many) => { try { const fs = [...e.target.files].slice(0, 3); const v = await Promise.all(fs.map((f) => readFile(f, max))); many ? setPhotos(v) : setDocFile(v[0]); setErr(''); } catch (x) { setErr(x.message); } };
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr('');
    try { await api('/clinics/register', { method: 'POST', body: { clinic: { ...c, facilities: c.facilities.split(',').map((x) => x.trim()).filter(Boolean), photos, lat: Number(c.lat), lng: Number(c.lng) }, owner: o, verification: { licenceNo: lic, document: docFile || undefined } } });
      await refresh(); nav('/clinic'); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return (<form onSubmit={submit} className="mx-auto max-w-3xl space-y-6 px-4 py-10">
    <div><h1 className="text-3xl font-extrabold">Register your clinic</h1><p className="text-navy/70">You can log in right away. Your clinic becomes public after an administrator approves it.</p></div>
    <section className="space-y-3"><h2 className="text-lg font-bold">Clinic details</h2><div className="grid gap-3 sm:grid-cols-2">
      <Field label="Clinic name" required value={c.name} onChange={set('name')} /><Field label="Healthcare category" required value={c.category} onChange={set('category')} />
      <Field label="Address" required value={c.address} onChange={set('address')} /><Field label="City" required value={c.city} onChange={set('city')} />
      <Field label="State" required value={c.state} onChange={set('state')} /><Field label="PIN code" required pattern="\d{6}" title="6 digits" value={c.pincode} onChange={set('pincode')} />
      <Field label="Contact number" required value={c.phone} onChange={set('phone')} /><Field label="Clinic email" type="email" required value={c.email} onChange={set('email')} />
      <Field label="Website (optional)" value={c.website} onChange={set('website')} /><Field label="Facilities (comma separated)" value={c.facilities} onChange={set('facilities')} /></div>
      <label className="block text-sm font-semibold">Description<textarea required minLength={10} rows={3} className="input mt-1 font-normal" value={c.description} onChange={set('description')} /></label>
      <div className="grid gap-3 sm:grid-cols-3"><Field label="Latitude" required type="number" step="any" value={c.lat} onChange={set('lat')} /><Field label="Longitude" required type="number" step="any" value={c.lng} onChange={set('lng')} />
        <button type="button" className="btn-ghost self-end" onClick={locate}>Use my location</button></div>
      <label className="block text-sm font-semibold">Clinic photographs (up to 3, JPG/PNG/WebP, 250 KB each)<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm font-normal" onChange={(e) => pick(e, 250 * 1024, true)} /></label></section>
    <section className="space-y-3"><h2 className="text-lg font-bold">Owner account</h2><div className="grid gap-3 sm:grid-cols-3">
      <Field label="Your name" required value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} /><Field label="Login email" type="email" required value={o.email} onChange={(e) => setO({ ...o, email: e.target.value })} />
      <Field label="Password (8+ characters)" type="password" minLength={8} required value={o.password} onChange={(e) => setO({ ...o, password: e.target.value })} /></div></section>
    <section className="space-y-3"><h2 className="text-lg font-bold">Verification</h2><Field label="Registration or licence number" required value={lic} onChange={(e) => setLic(e.target.value)} />
      <label className="block text-sm font-semibold">Supporting document (PDF/image, 600 KB max)<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="mt-1 block text-sm font-normal" onChange={(e) => pick(e, 600 * 1024, false)} /></label></section>
    {err && <p role="alert" className="text-sm text-red-600">{err}</p>}<button className="btn-primary w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit application'}</button></form>);
}
