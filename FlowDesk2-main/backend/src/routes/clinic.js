import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { sign, COOKIE, cookieOpts, requireAuth } from '../middleware/auth.js';
import { photo, doc, bad } from '../utils/files.js';
import { generateSlots, clearFutureFreeSlots } from '../services/slots.js';

// ---------- Public: register clinic + public clinic profile ----------
export const pub = Router();
const clinicSchema = z.object({
  name: z.string().min(2).max(120), category: z.string().min(2).max(80), address: z.string().min(3).max(200), city: z.string().min(2).max(60),
  state: z.string().min(2).max(60), pincode: z.string().regex(/^\d{6}$/, 'PIN code must be 6 digits'), phone: z.string().min(7).max(20), email: z.string().email(),
  website: z.string().max(200).optional().or(z.literal('')), description: z.string().min(10).max(1000), facilities: z.array(z.string().max(60)).max(20).default([]),
  photos: z.array(z.string()).max(3).default([]), lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180)
});
pub.post('/register', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }), async (req, res, next) => {
  const c = await pool.connect();
  try {
    const b = z.object({ clinic: clinicSchema, owner: z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8) }),
      verification: z.object({ licenceNo: z.string().min(3).max(60), document: z.string().optional() }) }).parse(req.body);
    const photos = b.clinic.photos.map(photo); const document = doc(b.verification.document);
    const hash = await bcrypt.hash(b.owner.password, 12);
    await c.query('BEGIN');
    const u = (await c.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'clinic') RETURNING id,role", [b.owner.email.toLowerCase(), hash])).rows[0];
    const k = b.clinic;
    const cl = (await c.query(`INSERT INTO clinics(owner_user_id,name,category,address,city,state,pincode,phone,email,website,description,lat,lng,photos,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'pending') RETURNING id`, [u.id, k.name, k.category, k.address, k.city, k.state, k.pincode, k.phone, k.email, k.website || null, k.description, k.lat, k.lng, photos])).rows[0];
    for (const f of k.facilities) await c.query('INSERT INTO clinic_facilities VALUES($1,$2) ON CONFLICT DO NOTHING', [cl.id, f]);
    await c.query('INSERT INTO clinic_documents(clinic_id,licence_no,file_data) VALUES($1,$2,$3)', [cl.id, b.verification.licenceNo, document]);
    await c.query('COMMIT');
    res.cookie(COOKIE, sign(u), cookieOpts).status(201).json({ ok: true, data: { id: u.id, role: 'clinic' } });
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); if (e.code === '23505') e = bad('That email or clinic name is already registered'); next(e); } finally { c.release(); }
});
pub.get('/:id', async (req, res) => {
  const row = (await pool.query(`SELECT id,name,category,address,city,state,phone,email,website,description,lat,lng,photos,
    COALESCE((SELECT array_agg(facility) FROM clinic_facilities f WHERE f.clinic_id=clinics.id),'{}') facilities FROM clinics WHERE id=$1 AND status='approved'`, [Number(req.params.id) || 0])).rows[0];
  row ? res.json({ ok: true, data: row }) : res.status(404).json({ ok: false, error: 'Clinic not found' });
});

// ---------- Clinic-only ----------
const r = Router();
r.use(requireAuth('clinic'));
r.use(async (req, res, next) => {
  req.clinic = (await pool.query('SELECT * FROM clinics WHERE owner_user_id=$1', [req.user.id])).rows[0];
  req.clinic ? next() : res.status(404).json({ ok: false, error: 'No clinic for this account' });
});
const ownDoctor = async (req) => { const d = (await pool.query('SELECT * FROM doctors WHERE id=$1 AND clinic_id=$2 AND active', [Number(req.params.id) || 0, req.clinic.id])).rows[0]; if (!d) throw Object.assign(new Error('Doctor not found'), { status: 404 }); return d; };
const TZ = "(s.starts_at AT TIME ZONE 'Asia/Kolkata')";

r.get('/dashboard', async (req, res) => {
  const s = (await pool.query(`SELECT count(*)::int total,
    count(*) FILTER (WHERE ${TZ}::date=(now() AT TIME ZONE 'Asia/Kolkata')::date AND a.status<>'cancelled')::int today,
    count(*) FILTER (WHERE s.starts_at>now() AND a.status IN ('pending','confirmed'))::int upcoming,
    count(*) FILTER (WHERE a.status='completed')::int completed, count(*) FILTER (WHERE a.status='cancelled')::int cancelled,
    COALESCE(sum(d.fee) FILTER (WHERE a.status='completed'),0)::int revenue
    FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.id=a.doctor_id WHERE d.clinic_id=$1`, [req.clinic.id])).rows[0];
  const doctors = (await pool.query('SELECT count(*)::int n FROM doctors WHERE clinic_id=$1 AND active', [req.clinic.id])).rows[0].n;
  const { id, name, status, rejection_reason } = req.clinic;
  res.json({ ok: true, data: { clinic: { id, name, status, rejection_reason }, stats: { ...s, doctors } } });
});

r.get('/profile', async (req, res) => {
  const f = (await pool.query('SELECT facility FROM clinic_facilities WHERE clinic_id=$1', [req.clinic.id])).rows.map((x) => x.facility);
  res.json({ ok: true, data: { ...req.clinic, facilities: f } });
});
r.put('/profile', async (req, res, next) => {
  try {
    const k = clinicSchema.parse(req.body); const photos = k.photos.map(photo);
    await pool.query(`UPDATE clinics SET name=$2,category=$3,address=$4,city=$5,state=$6,pincode=$7,phone=$8,email=$9,website=$10,description=$11,lat=$12,lng=$13,photos=$14,
      status=CASE WHEN status='rejected' THEN 'pending' ELSE status END, rejection_reason=CASE WHEN status='rejected' THEN NULL ELSE rejection_reason END WHERE id=$1`,
      [req.clinic.id, k.name, k.category, k.address, k.city, k.state, k.pincode, k.phone, k.email, k.website || null, k.description, k.lat, k.lng, photos]);
    await pool.query('DELETE FROM clinic_facilities WHERE clinic_id=$1', [req.clinic.id]);
    for (const f of k.facilities) await pool.query('INSERT INTO clinic_facilities VALUES($1,$2) ON CONFLICT DO NOTHING', [req.clinic.id, f]);
    res.json({ ok: true, resubmitted: req.clinic.status === 'rejected' });
  } catch (e) { next(e); }
});

// Doctors
const docSchema = z.object({ fullName: z.string().min(2).max(100), qualifications: z.string().max(200).default(''), experienceYears: z.coerce.number().int().min(0).max(70), fee: z.coerce.number().int().min(0).max(100000),
  bio: z.string().max(1000).default(''), photoUrl: z.string().optional(), specialties: z.array(z.string()).min(1).max(4) });
const setSpecs = async (db, id, names) => { await db.query('DELETE FROM doctor_specialties WHERE doctor_id=$1', [id]); await db.query('INSERT INTO doctor_specialties SELECT $1,id FROM specialties WHERE name=ANY($2) ON CONFLICT DO NOTHING', [id, names]); };
r.get('/doctors', async (req, res) => res.json({ ok: true, data: (await pool.query(`SELECT d.*, COALESCE(array_agg(s.name) FILTER (WHERE s.name IS NOT NULL),'{}') specialties
  FROM doctors d LEFT JOIN doctor_specialties ds ON ds.doctor_id=d.id LEFT JOIN specialties s ON s.id=ds.specialty_id WHERE d.clinic_id=$1 AND d.active GROUP BY d.id ORDER BY d.full_name`, [req.clinic.id])).rows }));
r.post('/doctors', async (req, res, next) => {
  try {
    const b = docSchema.parse(req.body); const p = photo(b.photoUrl) || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(b.fullName)}`;
    const id = (await pool.query('INSERT INTO doctors(clinic_id,full_name,qualifications,experience_years,fee,bio,photo_url) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id', [req.clinic.id, b.fullName, b.qualifications, b.experienceYears, b.fee, b.bio, p])).rows[0].id;
    await setSpecs(pool, id, b.specialties); res.status(201).json({ ok: true, data: { id } });
  } catch (e) { if (e.code === '23505') e = bad('A doctor with that name already exists'); next(e); }
});
r.put('/doctors/:id', async (req, res, next) => {
  try {
    const d = await ownDoctor(req); const b = docSchema.parse(req.body); const p = photo(b.photoUrl) || d.photo_url;
    await pool.query('UPDATE doctors SET full_name=$2,qualifications=$3,experience_years=$4,fee=$5,bio=$6,photo_url=$7 WHERE id=$1', [d.id, b.fullName, b.qualifications, b.experienceYears, b.fee, b.bio, p]);
    await setSpecs(pool, d.id, b.specialties); res.json({ ok: true });
  } catch (e) { next(e); }
});
r.delete('/doctors/:id', async (req, res, next) => {
  try {
    const d = await ownDoctor(req);
    await pool.query("UPDATE appointments a SET status='cancelled' FROM slots s WHERE s.id=a.slot_id AND a.doctor_id=$1 AND s.starts_at>now() AND a.status IN ('pending','confirmed')", [d.id]);
    await pool.query('UPDATE doctors SET active=false WHERE id=$1', [d.id]); res.json({ ok: true });
  } catch (e) { next(e); }
});

// Availability
r.get('/doctors/:id/availability', async (req, res, next) => {
  try {
    const d = await ownDoctor(req);
    const rules = (await pool.query('SELECT weekday,to_char(open_time,\'HH24:MI\') AS open,to_char(close_time,\'HH24:MI\') AS close,slot_minutes AS minutes FROM doctor_availability WHERE doctor_id=$1 ORDER BY weekday', [d.id])).rows;
    const off = (await pool.query("SELECT to_char(day,'YYYY-MM-DD') AS day FROM unavailable_dates WHERE doctor_id=$1 AND day>=current_date ORDER BY day", [d.id])).rows.map((x) => x.day);
    res.json({ ok: true, data: { rules, unavailable: off } });
  } catch (e) { next(e); }
});
r.put('/doctors/:id/availability', async (req, res, next) => {
  const c = await pool.connect();
  try {
    const d = await ownDoctor(req);
    const { rules } = z.object({ rules: z.array(z.object({ weekday: z.number().int().min(0).max(6), open: z.string().regex(/^\d\d:\d\d$/), close: z.string().regex(/^\d\d:\d\d$/), minutes: z.number().int().min(10).max(120) })).max(7) }).parse(req.body);
    if (rules.some((x) => x.open >= x.close)) throw bad('Closing time must be after opening time');
    await c.query('BEGIN');
    await c.query('DELETE FROM doctor_availability WHERE doctor_id=$1', [d.id]);
    for (const x of rules) await c.query('INSERT INTO doctor_availability(doctor_id,weekday,open_time,close_time,slot_minutes) VALUES($1,$2,$3,$4,$5)', [d.id, x.weekday, x.open, x.close, x.minutes]);
    await clearFutureFreeSlots(c, d.id); await generateSlots(c, d.id);
    await c.query('COMMIT'); res.json({ ok: true });
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); next(e); } finally { c.release(); }
});
r.post('/doctors/:id/unavailable', async (req, res, next) => {
  try {
    const d = await ownDoctor(req); const { date } = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(req.body);
    await pool.query('INSERT INTO unavailable_dates VALUES($1,$2) ON CONFLICT DO NOTHING', [d.id, date]);
    await pool.query(`DELETE FROM slots s WHERE s.doctor_id=$1 AND ${TZ}::date=$2::date AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id=s.id)`, [d.id, date]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
r.delete('/doctors/:id/unavailable/:date', async (req, res, next) => {
  try { const d = await ownDoctor(req); await pool.query('DELETE FROM unavailable_dates WHERE doctor_id=$1 AND day=$2', [d.id, req.params.date]); await generateSlots(pool, d.id); res.json({ ok: true }); } catch (e) { next(e); }
});

// Appointments
r.get('/appointments', async (req, res) => {
  const p = [req.clinic.id]; let w = '';
  if (req.query.doctorId) { p.push(Number(req.query.doctorId)); w += ` AND d.id=$${p.length}`; }
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '')) { p.push(req.query.date); w += ` AND ${TZ}::date=$${p.length}::date`; }
  res.json({ ok: true, data: (await pool.query(`SELECT a.id,a.status,a.patient_name,a.phone,a.email,a.doctor_id,d.full_name doctor,s.starts_at FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.id=a.doctor_id
    WHERE d.clinic_id=$1${w} ORDER BY s.starts_at DESC LIMIT 200`, p)).rows });
});
const ownAppt = async (req) => { const a = (await pool.query('SELECT a.* FROM appointments a JOIN doctors d ON d.id=a.doctor_id WHERE a.id=$1 AND d.clinic_id=$2', [Number(req.params.id) || 0, req.clinic.id])).rows[0]; if (!a) throw Object.assign(new Error('Appointment not found'), { status: 404 }); return a; };
r.patch('/appointments/:id', async (req, res, next) => {
  try {
    const a = await ownAppt(req); const { status } = z.object({ status: z.enum(['confirmed', 'completed', 'cancelled']) }).parse(req.body);
    const ok = { pending: ['confirmed', 'cancelled'], confirmed: ['completed', 'cancelled'] }[a.status]?.includes(status);
    if (!ok) throw bad(`Cannot change a ${a.status} appointment to ${status}`);
    await pool.query('UPDATE appointments SET status=$2 WHERE id=$1', [a.id, status]);
    if (a.patient_user_id) await pool.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)', [a.patient_user_id, `Your appointment #${a.id} is now ${status}.`]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
r.post('/appointments/:id/reschedule', async (req, res, next) => {
  try {
    const a = await ownAppt(req); const { slotId } = z.object({ slotId: z.number().int() }).parse(req.body);
    if (!['pending', 'confirmed'].includes(a.status)) throw bad('Only active appointments can be rescheduled');
    const s = (await pool.query('SELECT id FROM slots WHERE id=$1 AND doctor_id=$2 AND starts_at>now()', [slotId, a.doctor_id])).rows[0]; if (!s) throw bad('Slot unavailable');
    await pool.query('UPDATE appointments SET slot_id=$2 WHERE id=$1', [a.id, s.id]); res.json({ ok: true });
  } catch (e) { if (e.code === '23505') e = bad('Slot already taken'); next(e); }
});
export default r;
