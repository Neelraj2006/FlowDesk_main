import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { sign, COOKIE, cookieOpts, requireAuth } from '../middleware/auth.js';

const r = Router();
r.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));

r.post('/register', async (req, res, next) => {
  try {
    const b = z.object({ fullName: z.string().min(2), email: z.string().email(), password: z.string().min(8), phone: z.string().optional() }).parse(req.body);
    const hash = await bcrypt.hash(b.password, 12);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const u = (await c.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'patient') RETURNING id,role", [b.email.toLowerCase(), hash])).rows[0];
      await c.query('INSERT INTO patients(user_id,full_name,phone) VALUES($1,$2,$3)', [u.id, b.fullName, b.phone ?? null]);
      await c.query('COMMIT');
      res.cookie(COOKIE, sign(u), cookieOpts).status(201).json({ ok: true, data: { id: u.id, role: u.role } });
    } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
  } catch (e) { next(e); }
});

r.post('/login', async (req, res, next) => {
  try {
    const b = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const u = (await pool.query('SELECT * FROM users WHERE email=$1', [b.email.toLowerCase()])).rows[0];
    if (!u || u.status !== 'active' || !(await bcrypt.compare(b.password, u.password_hash)))
      return res.status(401).json({ ok: false, error: 'Invalid credentials' });
    res.cookie(COOKIE, sign(u), cookieOpts).json({ ok: true, data: { id: u.id, role: u.role } });
  } catch (e) { next(e); }
});

r.post('/logout', (_req, res) => res.clearCookie(COOKIE).json({ ok: true }));
r.get('/me', requireAuth(), async (req, res) => {
  const u = (await pool.query('SELECT id,email,role FROM users WHERE id=$1', [req.user.id])).rows[0];
  res.json({ ok: true, data: u });
});
export default r;
