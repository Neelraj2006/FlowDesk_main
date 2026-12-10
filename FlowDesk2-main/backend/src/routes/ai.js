import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { generate, SAFETY, redact } from '../services/ai.js';

const r = Router();
r.use(rateLimit({ windowMs: 60 * 1000, limit: 15 }));
const DISCLAIMER = 'AI responses are informational only and are not medical advice. Please consult a qualified healthcare professional.';
const KEYWORDS = [[/head|migraine|dizz|numb/, ['Neurology', 'General Medicine']], [/tooth|teeth|gum|dental/, ['Dentistry']], [/heart|chest|palpit|blood pressure/, ['Cardiology']],
  [/skin|rash|acne|hair|itch/, ['Dermatology']], [/child|baby|infant|kid/, ['Pediatrics']], [/bone|joint|knee|back|fracture/, ['Orthopedics', 'Physiotherapy']], [/eye|vision|sight/, ['Ophthalmology']],
  [/ear|nose|throat|sinus/, ['ENT']], [/stomach|digest|acid|liver/, ['Gastroenterology']], [/pregnan|period|menstr/, ['Gynecology']], [/anxi|depress|stress|sleep|mood/, ['Psychiatry']],
  [/urin|kidney|prostate/, ['Urology']], [/cancer|tumou?r|lump/, ['Oncology']]];
const URGENT = /chest pain|can't breathe|cannot breathe|unconscious|severe bleeding|suicid/i;
const emergency = (m) => URGENT.test(m) ? ' If this may be an emergency, contact your local emergency services right now.' : '';

r.post('/discover', async (req, res, next) => {
  try {
    const { message } = z.object({ message: z.string().min(3).max(500) }).parse(req.body);
    const all = (await pool.query('SELECT name FROM specialties ORDER BY name')).rows.map((x) => x.name);
    const text = await generate(`${SAFETY} Suggest which medical specialties from this list could be relevant: ${all.join(', ')}. Reply ONLY with JSON: {"specialties":["..."],"reply":"..."}`, redact(message));
    let out = null;
    try { const j = JSON.parse(text.replace(/```json|```/g, '').trim()); out = { specialties: (j.specialties || []).filter((s) => all.includes(s)).slice(0, 3), reply: String(j.reply || '') }; } catch { /* fall through */ }
    if (!out?.specialties.length) {
      const hit = KEYWORDS.find(([re]) => re.test(message.toLowerCase()))?.[1] || ['General Medicine'];
      out = { specialties: hit.filter((s) => all.includes(s)), reply: `Based on what you described, these specialties may be worth exploring: ${hit.join(', ')}. A general physician can also help decide who to see.${emergency(message)}`, fallback: true };
    }
    res.json({ ok: true, data: { ...out, disclaimer: DISCLAIMER } });
  } catch (e) { next(e); }
});

// Appointment assistant + patient query assistant (answers only from clinic-supplied data)
r.post('/assistant', async (req, res, next) => {
  try {
    const b = z.object({ message: z.string().min(2).max(500), clinicId: z.number().int().optional() }).parse(req.body);
    let ctx = 'No clinic selected.'; let clinic = null;
    if (b.clinicId) {
      clinic = (await pool.query(`SELECT c.id,c.name,c.address,c.city,c.phone,c.email,c.description,
        COALESCE((SELECT array_agg(facility) FROM clinic_facilities f WHERE f.clinic_id=c.id),'{}') AS facilities,
        COALESCE((SELECT array_agg(DISTINCT s.name) FROM doctors d JOIN doctor_specialties ds ON ds.doctor_id=d.id JOIN specialties s ON s.id=ds.specialty_id WHERE d.clinic_id=c.id AND d.active),'{}') AS specialties
        FROM clinics c WHERE c.id=$1 AND c.status='approved'`, [b.clinicId])).rows[0];
      if (clinic) ctx = `Clinic: ${clinic.name}. Address: ${clinic.address}, ${clinic.city}. Phone: ${clinic.phone}. Email: ${clinic.email}. About: ${clinic.description}. Facilities: ${clinic.facilities.join(', ') || 'not listed'}. Specialties: ${clinic.specialties.join(', ') || 'not listed'}.`;
    }
    const steps = 'Booking steps: search a doctor, open their profile, choose Book appointment, pick a date and time, enter name, phone and email, confirm. You can book as a guest or log in to manage visits.';
    const text = await generate(`${SAFETY} Answer only using this information; if it is missing, say you do not have it and suggest contacting the clinic. ${ctx} ${steps}`, redact(b.message));
    const reply = text || (clinic ? `${clinic.name} is at ${clinic.address}, ${clinic.city}. Phone: ${clinic.phone}. Specialties: ${clinic.specialties.join(', ') || 'not listed'}. ${steps}` : steps);
    res.json({ ok: true, data: { reply, fallback: !text, disclaimer: DISCLAIMER } });
  } catch (e) { next(e); }
});

// Clinic workflow assistant: stats come from the clinic's own data; no patient names/contacts are sent to the AI.
r.post('/clinic-summary', requireAuth('clinic'), async (req, res, next) => {
  try {
    const c = (await pool.query('SELECT id,name FROM clinics WHERE owner_user_id=$1', [req.user.id])).rows[0];
    if (!c) return res.status(404).json({ ok: false, error: 'Clinic not found' });
    const tz = "(s.starts_at AT TIME ZONE 'Asia/Kolkata')";
    const base = `FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.id=a.doctor_id WHERE d.clinic_id=$1`;
    const today = (await pool.query(`SELECT d.full_name AS doctor, to_char(${tz},'HH24:MI') AS time, a.status ${base} AND ${tz}::date=(now() AT TIME ZONE 'Asia/Kolkata')::date AND a.status<>'cancelled' ORDER BY s.starts_at`, [c.id])).rows;
    const byStatus = (await pool.query(`SELECT a.status, count(*)::int n ${base} GROUP BY a.status`, [c.id])).rows;
    const busiest = (await pool.query(`SELECT to_char(${tz},'HH24') AS hr, count(*)::int AS n ${base} AND a.status<>'cancelled' GROUP BY 1 ORDER BY n DESC LIMIT 3`, [c.id])).rows;
    const stats = { todayCount: today.length, today, byStatus, busiestHours: busiest };
    const text = await generate(`${SAFETY} You summarise clinic operations for clinic staff. Use ONLY the JSON data given; never invent numbers.`, JSON.stringify(stats));
    const fb = `Today: ${today.length} appointment(s)${today.length ? ' – ' + today.map((t) => `${t.time} ${t.doctor}`).join('; ') : ''}. Overall: ${byStatus.map((s) => `${s.n} ${s.status}`).join(', ') || 'no appointments yet'}. Busiest hours: ${busiest.map((b) => `${b.hr}:00 (${b.n})`).join(', ') || 'n/a'}.`;
    res.json({ ok: true, data: { summary: text || fb, fallback: !text, stats } });
  } catch (e) { next(e); }
});
export default r;
