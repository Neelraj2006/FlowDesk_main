import { useEffect, useState } from 'react'; import { useSearchParams } from 'react-router-dom'; import { LocateFixed } from 'lucide-react';
import DoctorCard from '../components/DoctorCard.jsx'; import MapView from '../components/MapView.jsx'; import BookingModal from '../components/BookingModal.jsx'; import { api } from '../api.js';
export default function Search() {
  const [sp, setSp] = useSearchParams(); const [list, setList] = useState(null); const [specs, setSpecs] = useState([]); const [err, setErr] = useState('');
  const [sel, setSel] = useState(null); const [book, setBook] = useState(null); const [locate, setLocate] = useState(0);
  useEffect(() => { api('/doctors/specialties').then(setSpecs).catch(() => {}); }, []);
  useEffect(() => { setList(null); setErr(''); api('/doctors?' + sp.toString()).then(setList).catch((e) => setErr(e.message)); }, [sp.toString()]);
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n); };
  return (<div className="mx-auto grid max-w-7xl gap-4 px-4 py-6 lg:grid-cols-[1fr_minmax(0,1fr)]">
    <div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <input className="input" placeholder="Doctor or specialty" defaultValue={sp.get('q') || ''} onBlur={(e) => set('q', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set('q', e.target.value)} />
        <input className="input" placeholder="City or area" defaultValue={sp.get('location') || ''} onBlur={(e) => set('location', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set('location', e.target.value)} />
        <select className="input" value={sp.get('specialty') || ''} onChange={(e) => set('specialty', e.target.value)}><option value="">All specialties</option>{specs.map((s) => <option key={s.id}>{s.name}</option>)}</select>
        <select className="input" value={sp.get('minRating') || ''} onChange={(e) => set('minRating', e.target.value)}><option value="">Any rating</option><option value="4">4+ stars</option><option value="4.5">4.5+ stars</option></select>
        <select className="input" value={sp.get('maxFee') || ''} onChange={(e) => set('maxFee', e.target.value)}><option value="">Any fee</option><option value="500">Up to ₹500</option><option value="800">Up to ₹800</option></select>
        <select className="input" value={sp.get('minExp') || ''} onChange={(e) => set('minExp', e.target.value)}><option value="">Any experience</option><option value="5">5+ years</option><option value="10">10+ years</option></select>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={sp.get('verified') === 'true'} onChange={(e) => set('verified', e.target.checked ? 'true' : '')} />Verified doctors only</label>
      <div className="mt-4 space-y-3">
        {err && <p role="alert" className="text-red-600">{err}</p>}
        {list === null && !err && [1, 2, 3].map((n) => <div key={n} className="h-32 animate-pulse rounded-2xl bg-slate-100" />)}
        {list?.length === 0 && <p className="rounded-2xl bg-slate-50 p-6 text-center">No doctors match these filters. Try removing one.</p>}
        {list?.map((d) => <DoctorCard key={d.id} d={d} active={sel === d.id} onSelect={(x) => setSel(x.id)} onBook={setBook} />)}
      </div>
    </div>
    <div className="relative h-[420px] overflow-hidden rounded-3xl border border-navy/10 lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)]">
      <MapView doctors={list || []} selectedId={sel} onSelect={(x) => setSel(x.id)} locate={locate} />
      <button className="btn-ghost absolute right-3 top-3 z-[500] !py-1.5 text-sm" onClick={() => setLocate((n) => n + 1)}><LocateFixed size={16} />Use my location</button>
    </div>
    {book && <BookingModal doctor={book} onClose={() => setBook(null)} />}
  </div>);
}
