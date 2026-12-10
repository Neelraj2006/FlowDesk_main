import 'express-async-errors';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { ZodError } from 'zod';
import { optionalAuth } from './middleware/auth.js';
import auth from './routes/auth.js';
import doctors from './routes/doctors.js';
import appointments from './routes/appointments.js';
import clinicRoutes, { pub as clinicPublic } from './routes/clinic.js';
import admin from './routes/admin.js';
import ai from './routes/ai.js';
import { pool } from './config/db.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin: true,
  credentials: true
}));

app.get('/api/debug-tables', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema='public'
    ORDER BY table_name
  `);
  res.json(rows);
});

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(optionalAuth);
app.get('/api/health', (_q, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api/doctors', doctors);
app.use('/api/appointments', appointments);
app.use('/api/clinics', clinicPublic);
app.use('/api/clinic', clinicRoutes);
app.use('/api/admin', admin);
app.use('/api/ai', ai);
app.use('/api', (_q, res) => res.status(404).json({ ok: false, error: 'Not found' }));
app.use((e, _req, res, _next) => {
  if (e instanceof ZodError) return res.status(400).json({ ok: false, error: e.issues[0]?.message || 'Validation failed', details: e.issues });
  if (e.status) return res.status(e.status).json({ ok: false, error: e.message });
  if (e.code === '23505') return res.status(409).json({ ok: false, error: 'Already exists' });
  if (e.type === 'entity.too.large') return res.status(413).json({ ok: false, error: 'Upload too large' });
  console.error(e); res.status(500).json({ ok: false, error: 'Server error' });
});
export default app;
