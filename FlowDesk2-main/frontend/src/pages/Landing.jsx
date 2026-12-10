import { useEffect, useState } from 'react'; import { useNavigate, Link } from 'react-router-dom'; import { Search, MapPin, Star, BadgeCheck, CalendarCheck } from 'lucide-react';
import Typewriter from '../components/Typewriter.jsx'; import DoctorCard from '../components/DoctorCard.jsx'; import BookingModal from '../components/BookingModal.jsx'; import { api } from '../api.js';
function Showcase({ doctors }) {
  const [i, setI] = useState(0); const [paused, setPaused] = useState(false);
  useEffect(() => { if (paused || doctors.length < 2) return; const t = setInterval(() => setI((x) => (x + 1) % doctors.length), 4500); return () => clearInterval(t); }, [paused, doctors.length]);
  if (!doctors.length) return null;
  const pick = [0, 1, 2].map((k) => doctors[(i + k) % doctors.length]);
  return (<div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} className="relative mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-3">
    {pick.map((d, k) => (<div key={d.id + '-' + i} className={`glass floaty rounded-3xl p-4 transition-all duration-700 ${k === 1 ? 'md:-translate-y-4' : ''}`} style={{ animationDelay: `${k * 0.8}s` }}>
      <div className="flex items-center gap-3"><img src={d.photo_url} alt="" className="h-12 w-12 rounded-xl bg-sky-100" /><div><p className="flex items-center gap-1 font-bold">{d.full_name}{d.verified && <BadgeCheck size={14} className="text-flow-blue" />}</p><p className="text-xs text-navy/70">{d.specialties[0]}</p></div></div>
      <p className="mt-3 flex items-center gap-3 text-sm"><span className="flex items-center gap-1"><Star size={13} className="fill-amber-400 text-amber-400" />{d.rating}</span><span>{d.experience_years} yrs</span><span>₹{d.fee}</span></p>
      <p className="mt-1 text-xs text-navy/60">{d.clinic_name} · sample data</p></div>))}
  </div>);
}
export default function Landing() {
  const nav = useNavigate(); const [q, setQ] = useState(''); const [loc, setLoc] = useState('');
  const [doctors, setDoctors] = useState([]); const [specs, setSpecs] = useState([]); const [book, setBook] = useState(null);
  useEffect(() => { api('/doctors').then(setDoctors).catch(() => {}); api('/doctors/specialties').then(setSpecs).catch(() => {}); }, []);
  const go = (e) => { e?.preventDefault(); nav(`/search?${new URLSearchParams({ ...(q && { q }), ...(loc && { location: loc }) })}`); };
  const clinics = [...new Map(doctors.map((d) => [d.clinic_id, d])).values()];
  const top = [...doctors].sort((a, b) => b.rating - a.rating).slice(0, 3);
  return (<>
    <section className="sky -mt-[68px] px-4 pb-24 pt-32 text-center">
      <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">Find <Typewriter /></h1>
      <p className="mx-auto mt-4 max-w-xl text-lg text-navy/70">Search doctors by specialty and location, see open times, and book in a minute.</p>
      <form onSubmit={go} className="glass mx-auto mt-8 flex max-w-3xl flex-col gap-2 rounded-3xl p-2 md:flex-row md:rounded-full">
        <div className="flex flex-1 items-center gap-2 px-3"><Search size={18} /><input aria-label="Doctor or specialty" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Doctor name or specialty" className="w-full bg-transparent py-2 outline-none" /></div>
        <div className="flex flex-1 items-center gap-2 px-3 md:border-l md:border-navy/10"><MapPin size={18} /><input aria-label="Location" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="City or area" className="w-full bg-transparent py-2 outline-none" /></div>
        <button className="btn-primary">Search doctors</button></form>
      <div className="mx-auto mt-4 flex max-w-3xl flex-wrap justify-center gap-2">{specs.slice(0, 6).map((s) => <Link key={s.id} to={`/search?specialty=${encodeURIComponent(s.name)}`} className="btn-ghost !py-1.5 text-sm">{s.name}</Link>)}</div>
      <Showcase doctors={doctors} />
    </section>
    <section className="mx-auto max-w-6xl px-4 py-16"><h2 className="text-3xl font-extrabold">Popular specialties</h2>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">{specs.map((s) => <Link key={s.id} to={`/search?specialty=${encodeURIComponent(s.name)}`} className="rounded-2xl bg-slate-50 p-4 font-semibold hover:bg-sky-100">{s.name}</Link>)}</div></section>
    <section className="bg-slate-50 py-16"><div className="mx-auto max-w-6xl px-4"><h2 className="text-3xl font-extrabold">How FlowDesk works</h2>
      <ol className="mt-6 grid gap-4 md:grid-cols-3">{[['Search', 'Pick a specialty or doctor and a location.'], ['Choose a time', 'See real open slots for the next week.'], ['Book', 'Confirm with your name and contact details. No account needed.']].map(([t, d], n) => <li key={t} className="rounded-2xl bg-white p-5"><p className="text-sm font-bold text-flow-blue">Step {n + 1}</p><p className="mt-1 text-lg font-bold">{t}</p><p className="text-navy/70">{d}</p></li>)}</ol></div></section>
    <section className="mx-auto max-w-6xl px-4 py-16"><h2 className="text-3xl font-extrabold">Top-rated doctors</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">{top.map((d) => <DoctorCard key={d.id} d={d} onBook={setBook} />)}</div></section>
    <section className="bg-slate-50 py-16"><div className="mx-auto max-w-6xl px-4"><h2 className="text-3xl font-extrabold">Nearby clinics</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">{clinics.map((c) => <Link key={c.clinic_id} to={`/search?location=${encodeURIComponent(c.city)}`} className="rounded-2xl bg-white p-5 hover:shadow"><p className="font-bold">{c.clinic_name}</p><p className="text-sm text-navy/70">{c.address}, {c.city}</p><p className="mt-1 text-xs text-navy/50">Demo clinic – fictional</p></Link>)}</div></div></section>
    <section className="mx-auto max-w-6xl px-4 py-16"><h2 className="text-3xl font-extrabold">Why choose FlowDesk?</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">{[['Live availability', 'Times you see are times you can book. Two people can never hold the same slot.'], ['Book as a guest', 'No password needed. Create an account later to manage visits.'], ['See where you are going', 'Every clinic is on the map before you book.']].map(([t, d]) => <div key={t} className="rounded-2xl border border-navy/10 p-5"><CalendarCheck className="text-flow-blue" /><p className="mt-2 font-bold">{t}</p><p className="text-navy/70">{d}</p></div>)}</div></section>
    {book && <BookingModal doctor={book} onClose={() => setBook(null)} />}
  </>);
}
