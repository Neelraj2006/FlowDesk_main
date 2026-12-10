import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';

console.log("DOCTORS ROUTE VERSION 2");
const r = Router();
const SELECT = `
  SELECT d.id, d.full_name, d.qualifications, d.experience_years, d.fee, d.bio, d.photo_url,
         d.rating, d.review_count, d.verified, d.is_demo,
         c.id AS clinic_id, c.name AS clinic_name, c.address, c.city, c.lat, c.lng,
         COALESCE(array_agg(DISTINCT s.name) FILTER (WHERE s.name IS NOT NULL), '{}') AS specialties
  FROM doctors d
  JOIN clinics c ON c.id = d.clinic_id AND c.status = 'approved'
  JOIN users cu ON cu.id = c.owner_user_id AND cu.status = 'active'
  LEFT JOIN doctor_specialties ds ON ds.doctor_id = d.id
  LEFT JOIN specialties s ON s.id = ds.specialty_id
  WHERE d.active`;

r.get('/specialties', async (_q, res) => res.json({ ok: true, data: (await pool.query('SELECT * FROM specialties ORDER BY name')).rows }));

r.get('/', async (req, res, next) => {
  try {
    const q = z.object({
      q: z.string().optional(), specialty: z.string().optional(), location: z.string().optional(),
      minRating: z.coerce.number().optional(), maxFee: z.coerce.number().optional(),
      minExp: z.coerce.number().optional(), verified: z.enum(['true']).optional()
    }).parse(req.query);
    const p = []; let w = '';
    const add = (sql, v) => { p.push(v); w += ` AND ${sql.replaceAll('$?', () => '$' + p.length)}`; };
    if (q.q) add('(d.full_name ILIKE $? OR EXISTS (SELECT 1 FROM doctor_specialties x JOIN specialties y ON y.id=x.specialty_id WHERE x.doctor_id=d.id AND y.name ILIKE $?))', `%${q.q}%`);
    if (q.specialty) add('EXISTS (SELECT 1 FROM doctor_specialties x JOIN specialties y ON y.id=x.specialty_id WHERE x.doctor_id=d.id AND y.name=$?)', q.specialty);
    if (q.location) add('(c.city ILIKE $? OR c.address ILIKE $?)', `%${q.location}%`);
    if (q.minRating) add('d.rating >= $?', q.minRating);
    if (q.maxFee) add('d.fee <= $?', q.maxFee);
    if (q.minExp) add('d.experience_years >= $?', q.minExp);
    if (q.verified) w += ' AND d.verified';
    const rows = (await pool.query(`${SELECT}${w} GROUP BY d.id, c.id ORDER BY d.rating DESC, d.id LIMIT 100`, p)).rows;
    res.json({ ok: true, data: rows });
  } catch (e) { next(e); }
});

r.get('/:id', async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const d = (await pool.query(`${SELECT} AND d.id=$1 GROUP BY d.id, c.id`, [id])).rows[0];
    if (!d) return res.status(404).json({ ok: false, error: 'Doctor not found' });
    const reviews = (await pool.query('SELECT patient_name,rating,comment,is_demo,created_at FROM reviews WHERE doctor_id=$1 ORDER BY created_at DESC LIMIT 20', [id])).rows;
    res.json({ ok: true, data: { ...d, reviews } });
  } catch (e) { next(e); }
});

// Free (unbooked, future) slots for a doctor on a date (YYYY-MM-DD)
r.get('/:id/slots', async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(req.query.date);
    const rows = (await pool.query(
      `SELECT s.id, s.starts_at, s.ends_at FROM slots s
       WHERE s.doctor_id=$1 AND (s.starts_at AT TIME ZONE 'Asia/Kolkata')::date=$2::date AND s.starts_at > now()
         AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id=s.id AND a.status<>'cancelled')
       ORDER BY s.starts_at`, [id, date])).rows;
    res.json({ ok: true, data: rows });
  } catch (e) { next(e); }
});
export default r;
