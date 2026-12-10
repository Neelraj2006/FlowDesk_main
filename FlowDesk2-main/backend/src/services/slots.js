const SQL = `
INSERT INTO slots(doctor_id,starts_at,ends_at)
SELECT $1, t.ts, t.ts + ($5::int * interval '1 minute')
FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date::timestamp, ((now() AT TIME ZONE 'Asia/Kolkata')::date + $6::int)::timestamp, interval '1 day') AS d(day)
CROSS JOIN LATERAL generate_series(d.day + $3::time, d.day + $4::time - ($5::int * interval '1 minute'), ($5::int * interval '1 minute')) AS g(local_ts)
CROSS JOIN LATERAL (SELECT g.local_ts AT TIME ZONE 'Asia/Kolkata' AS ts) t
WHERE extract(dow FROM d.day) = $2::int AND t.ts > now()
  AND NOT EXISTS (SELECT 1 FROM unavailable_dates u WHERE u.doctor_id = $1 AND u.day = d.day::date)
ON CONFLICT DO NOTHING`;
export async function generateSlots(db, doctorId, days = 14) {
  const rules = (await db.query('SELECT weekday,open_time,close_time,slot_minutes FROM doctor_availability WHERE doctor_id=$1', [doctorId])).rows;
  for (const r of rules) await db.query(SQL, [doctorId, r.weekday, r.open_time, r.close_time, r.slot_minutes, days]);
}
export const clearFutureFreeSlots = (db, doctorId) => db.query(
  'DELETE FROM slots s WHERE s.doctor_id=$1 AND s.starts_at>now() AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id=s.id)', [doctorId]);
