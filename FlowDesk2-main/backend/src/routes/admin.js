import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth, } from '../middleware/auth.js';
import { bad } from '../utils/files.js';

const r = Router();
r.use(requireAuth('admin'));
const id = (req) => Number(req.params.id) || 0;
const like = (s) => `%${(s || '').slice(0, 60)}%`;
const TZ = "(s.starts_at AT TIME ZONE 'Asia/Kolkata')";

r.get('/stats', async (_q, res) => {
  const one = async (sql) => (await pool.query(sql)).rows[0];
  const c = await one("SELECT count(*)::int total, count(*) FILTER (WHERE status='approved')::int approved, count(*) FILTER (WHERE status='pending')::int pending, count(*) FILTER (WHERE status='rejected')::int rejected FROM clinics");
  const doctors = (await one('SELECT count(*)::int n FROM doctors WHERE active')).n;
  const patients = (await one("SELECT count(*)::int n FROM users WHERE role='patient'")).n;
  const a = await one("SELECT count(*)::int total, count(*) FILTER (WHERE status='pending')::int pending, count(*) FILTER (WHERE status='confirmed')::int confirmed, count(*) FILTER (WHERE status='completed')::int completed, count(*) FILTER (WHERE status='cancelled')::int cancelled FROM appointments");
  const activity = (await pool.query("SELECT to_char(created_at::date,'DD Mon') AS day, count(*)::int AS n FROM appointments WHERE created_at > now() - interval '7 days' GROUP BY created_at::date ORDER BY created_at::date")).rows;
  res.json({ ok: true, data: { clinics: c, doctors, patients, appointments: a, activity } });
});

// Clinics + approval workflow
r.get('/clinics', async (req, res) => {
  const p = [like(req.query.q)]; let w = '(c.name ILIKE $1 OR c.city ILIKE $1)';
  if (['pending', 'approved', 'rejected'].includes(req.query.status)) { p.push(req.query.status); w += ` AND c.status=$2`; }
  res.json({ ok: true, data: (await pool.query(`SELECT c.id,c.name,c.city,c.category,c.status,c.rejection_reason,c.is_demo,c.created_at,u.status account_status,u.email owner_email,
    (SELECT count(*)::int FROM doctors d WHERE d.clinic_id=c.id AND d.active) doctors FROM clinics c LEFT JOIN users u ON u.id=c.owner_user_id WHERE ${w} ORDER BY c.created_at DESC LIMIT 200`, p)).rows });
});
r.get('/clinics/:id', async (req, res) => {
  const c = (await pool.query(`SELECT c.*, u.email owner_email, COALESCE((SELECT array_agg(facility) FROM clinic_facilities f WHERE f.clinic_id=c.id),'{}') facilities FROM clinics c LEFT JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1`, [id(req)])).rows[0];
  if (!c) return res.status(404).json({ ok: false, error: 'Clinic not found' });
  c.documents = (await pool.query('SELECT licence_no,file_data FROM clinic_documents WHERE clinic_id=$1', [c.id])).rows;
  res.json({ ok: true, data: c });
});
r.post('/clinics/:id/approve', async (req, res) => {
  const { rows } = await pool.query("UPDATE clinics SET status='approved', rejection_reason=NULL WHERE id=$1 RETURNING owner_user_id", [id(req)]);
  if (!rows[0]) return res.status(404).json({ ok: false, error: 'Clinic not found' });
  if (rows[0].owner_user_id) await pool.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)', [rows[0].owner_user_id, 'Your clinic was approved and is now public.']);
  res.json({ ok: true });
});
r.post('/clinics/:id/reject', async (req, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().min(3).max(500) }).parse(req.body);
    const { rows } = await pool.query("UPDATE clinics SET status='rejected', rejection_reason=$2 WHERE id=$1 RETURNING owner_user_id", [id(req), reason]);
    if (!rows[0]) throw Object.assign(new Error('Clinic not found'), { status: 404 });
    if (rows[0].owner_user_id) await pool.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)', [rows[0].owner_user_id, `Your clinic application was rejected: ${reason}`]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
r.post('/clinics/:id/account', async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['active', 'suspended']) }).parse(req.body);
    await pool.query('UPDATE users SET status=$2 WHERE id=(SELECT owner_user_id FROM clinics WHERE id=$1)', [id(req), status]); res.json({ ok: true });
  } catch (e) { next(e); }
});

// Doctors
r.get('/doctors', async (req, res) => res.json({ ok: true, data: (await pool.query(`SELECT d.id,d.full_name,d.verified,d.fee,d.is_demo,c.name clinic,
  COALESCE(array_agg(s.name) FILTER (WHERE s.name IS NOT NULL),'{}') specialties FROM doctors d JOIN clinics c ON c.id=d.clinic_id LEFT JOIN doctor_specialties ds ON ds.doctor_id=d.id LEFT JOIN specialties s ON s.id=ds.specialty_id
  WHERE d.active AND (d.full_name ILIKE $1 OR c.name ILIKE $1) GROUP BY d.id,c.name ORDER BY d.full_name LIMIT 200`, [like(req.query.q)])).rows }));
r.post('/doctors/:id/verify', async (req, res) => { await pool.query('UPDATE doctors SET verified=$2 WHERE id=$1', [id(req), !!req.body.verified]); res.json({ ok: true }); });
r.delete('/doctors/:id', async (req, res) => {
  await pool.query("UPDATE appointments a SET status='cancelled' FROM slots s WHERE s.id=a.slot_id AND a.doctor_id=$1 AND s.starts_at>now() AND a.status IN ('pending','confirmed')", [id(req)]);
  await pool.query('UPDATE doctors SET active=false WHERE id=$1', [id(req)]); res.json({ ok: true });
});

// Patients
r.get('/patients', async (req, res) => res.json({ ok: true, data: (await pool.query(`SELECT u.id,u.email,u.status,u.created_at,p.full_name,p.phone FROM users u JOIN patients p ON p.user_id=u.id
  WHERE u.role='patient' AND (u.email ILIKE $1 OR p.full_name ILIKE $1) ORDER BY u.created_at DESC LIMIT 200`, [like(req.query.q)])).rows }));
r.patch('/patients/:id', async (req, res, next) => {
  try { const { status } = z.object({ status: z.enum(['active', 'suspended']) }).parse(req.body); await pool.query("UPDATE users SET status=$2 WHERE id=$1 AND role='patient'", [id(req), status]); res.json({ ok: true }); } catch (e) { next(e); }
});

// Appointments
r.get('/appointments', async (req, res) => {
  const p = []; let w = '';
  for (const [k, col] of [['clinicId', 'c.id'], ['doctorId', 'd.id']]) if (req.query[k]) { p.push(Number(req.query[k])); w += ` AND ${col}=$${p.length}`; }
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '')) { p.push(req.query.date); w += ` AND ${TZ}::date=$${p.length}::date`; }
  res.json({ ok: true, data: (await pool.query(`SELECT a.id,a.status,a.patient_name,s.starts_at,d.full_name doctor,c.name clinic FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.id=a.doctor_id JOIN clinics c ON c.id=d.clinic_id
    WHERE true${w} ORDER BY s.starts_at DESC LIMIT 200`, p)).rows });
});

// Specialties
const name = z.object({ name: z.string().min(2).max(60) });
r.post('/specialties', async (req, res, next) => { try { const b = name.parse(req.body); res.status(201).json({ ok: true, data: (await pool.query('INSERT INTO specialties(name) VALUES($1) RETURNING *', [b.name])).rows[0] }); } catch (e) { next(e); } });
r.put('/specialties/:id', async (req, res, next) => { try { const b = name.parse(req.body); await pool.query('UPDATE specialties SET name=$2 WHERE id=$1', [id(req), b.name]); res.json({ ok: true }); } catch (e) { next(e); } });
r.delete('/specialties/:id', async (req, res) => { await pool.query('DELETE FROM specialties WHERE id=$1', [id(req)]); res.json({ ok: true }); });
export default r;
