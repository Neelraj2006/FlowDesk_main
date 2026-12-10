import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';

const r = Router();
const LIST = `SELECT a.id,a.doctor_id,a.status,a.patient_name,s.starts_at,s.ends_at,d.full_name AS doctor,c.name AS clinic
  FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.id=a.doctor_id JOIN clinics c ON c.id=d.clinic_id`;

// Guest or logged-in booking. Conflict-safe via row lock + partial unique index.
r.post('/', async (req, res, next) => {
  const c = await pool.connect();
  try {
    const b = z.object({ slotId: z.number().int(), patientName: z.string().min(2), phone: z.string().min(7), email: z.string().email() }).parse(req.body);
    await c.query('BEGIN');
    const slot = (await c.query('SELECT id, doctor_id, starts_at FROM slots WHERE id=$1 FOR UPDATE', [b.slotId])).rows[0];
    if (!slot || new Date(slot.starts_at) <= new Date()) { await c.query('ROLLBACK'); return res.status(400).json({ ok: false, error: 'Slot unavailable' }); }
    const a = (await c.query(
      `INSERT INTO appointments(slot_id,doctor_id,patient_user_id,patient_name,phone,email) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,status`,
      [slot.id, slot.doctor_id, req.user?.role === 'patient' ? req.user.id : null, b.patientName, b.phone, b.email])).rows[0];
    await c.query('COMMIT');
    res.status(201).json({ ok: true, data: a });
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    if (e.code === '23505') return res.status(409).json({ ok: false, error: 'This slot was just booked. Please pick another.' });
    next(e);
  } finally { c.release(); }
});

r.get('/mine', requireAuth('patient'), async (req, res) =>
  res.json({ ok: true, data: (await pool.query(`${LIST} WHERE a.patient_user_id=$1 ORDER BY s.starts_at DESC`, [req.user.id])).rows }));

r.post('/:id/cancel', requireAuth('patient'), async (req, res) => {
  const { rowCount } = await pool.query(
    "UPDATE appointments SET status='cancelled' WHERE id=$1 AND patient_user_id=$2 AND status IN ('pending','confirmed')", [req.params.id, req.user.id]);
  if (!rowCount) return res.status(404).json({ ok: false, error: 'Appointment not found or not cancellable' });
  res.json({ ok: true });
});

r.post('/:id/reschedule', requireAuth('patient'), async (req, res, next) => {
  const c = await pool.connect();
  try {
    const { slotId } = z.object({ slotId: z.number().int() }).parse(req.body);
    await c.query('BEGIN');
    const a = (await c.query("SELECT id,doctor_id FROM appointments WHERE id=$1 AND patient_user_id=$2 AND status IN ('pending','confirmed') FOR UPDATE", [req.params.id, req.user.id])).rows[0];
    const s = (await c.query('SELECT id FROM slots WHERE id=$1 AND doctor_id=$2 AND starts_at>now() FOR UPDATE', [slotId, a?.doctor_id])).rows[0];
    if (!a || !s) { await c.query('ROLLBACK'); return res.status(400).json({ ok: false, error: 'Cannot reschedule to that slot' }); }
    await c.query("UPDATE appointments SET slot_id=$1, status='pending' WHERE id=$2", [s.id, a.id]);
    await c.query('COMMIT'); res.json({ ok: true });
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    if (e.code === '23505') return res.status(409).json({ ok: false, error: 'Slot already taken' });
    next(e);
  } finally { c.release(); }
});
export default r;
