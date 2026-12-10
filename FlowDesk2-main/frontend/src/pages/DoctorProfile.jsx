import { useEffect, useState } from 'react'; import { useParams } from 'react-router-dom'; import { Star, BadgeCheck } from 'lucide-react';
import MapView from '../components/MapView.jsx'; import BookingModal from '../components/BookingModal.jsx'; import { api } from '../api.js';
export default function DoctorProfile() {
  const { id } = useParams(); const [d, setD] = useState(null); const [err, setErr] = useState(''); const [book, setBook] = useState(false);
  useEffect(() => { api(`/doctors/${id}`).then(setD).catch((e) => setErr(e.message)); }, [id]);
  if (err) return <p className="p-10 text-center text-red-600">{err}</p>;
  if (!d) return <div className="mx-auto mt-10 h-64 max-w-4xl animate-pulse rounded-3xl bg-slate-100" />;
  return (<div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
    <div className="flex flex-col gap-5 sm:flex-row"><img src={d.photo_url} alt={`Sample avatar for ${d.full_name}`} className="h-32 w-32 rounded-3xl bg-sky-100" />
      <div className="flex-1"><h1 className="flex items-center gap-2 text-3xl font-extrabold">{d.full_name}{d.verified && <BadgeCheck className="text-flow-blue" />}</h1>
        <p className="text-navy/70">{d.specialties.join(', ')} · {d.qualifications}</p>
        <p className="mt-2 flex flex-wrap gap-4 text-sm"><span className="flex items-center gap-1"><Star size={14} className="fill-amber-400 text-amber-400" />{d.rating} ({d.review_count} reviews)</span><span>{d.experience_years} years experience</span><span>Fee ₹{d.fee}</span></p>
        <p className="mt-2">{d.bio}</p>{d.is_demo && <p className="mt-1 text-xs text-navy/50">Demonstration profile. This is not a real doctor.</p>}
        <button className="btn-primary mt-4" onClick={() => setBook(true)}>Book appointment</button></div></div>
    <section><h2 className="text-xl font-bold">{d.clinic_name}</h2><p className="text-navy/70">{d.address}, {d.city}</p>
      <div className="mt-3 h-64 overflow-hidden rounded-2xl border border-navy/10"><MapView doctors={[d]} selectedId={d.id} /></div></section>
    <section><h2 className="text-xl font-bold">Patient reviews</h2>
      {d.reviews.length === 0 ? <p className="mt-2 text-navy/60">No reviews yet.</p> : d.reviews.map((r, i) => <div key={i} className="mt-3 rounded-2xl bg-slate-50 p-4"><p className="font-semibold">{r.patient_name} · {r.rating}/5</p><p>{r.comment}</p>{r.is_demo && <p className="text-xs text-navy/50">Demo review</p>}</div>)}</section>
    {book && <BookingModal doctor={d} onClose={() => setBook(false)} />}
  </div>);
}
