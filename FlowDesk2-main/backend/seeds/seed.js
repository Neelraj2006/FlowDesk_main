// Idempotent demo seed. `--reset` removes demo data first. Every demo record is fictional and flagged is_demo.
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';
import { generateSlots } from '../src/services/slots.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !DEMO_PASSWORD) { console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD and DEMO_PASSWORD (see .env.example)'); process.exit(1); }

if (process.argv.includes('--reset')) {
  await pool.query('DELETE FROM appointments WHERE is_demo OR doctor_id IN (SELECT d.id FROM doctors d JOIN clinics c ON c.id=d.clinic_id WHERE c.is_demo)');
  await pool.query('DELETE FROM clinics WHERE is_demo');
  await pool.query("DELETE FROM users WHERE email LIKE '%@demo.flowdesk.test'");
  console.log('demo data cleared');
}
const specs = ['General Medicine','Dentistry','Cardiology','Neurology','Oncology','Orthopedics','Dermatology','Pediatrics','Gynecology','Ophthalmology','Psychiatry','ENT','Urology','Gastroenterology','Physiotherapy'];
for (const s of specs) await pool.query('INSERT INTO specialties(name) VALUES($1) ON CONFLICT DO NOTHING', [s]);

const user = async (email, pw, role) => (await pool.query(
  `INSERT INTO users(email,password_hash,role) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id`,
  [email, await bcrypt.hash(pw, 12), role])).rows[0].id;

await user(ADMIN_EMAIL.toLowerCase(), ADMIN_PASSWORD, 'admin');
const pid = await user('patient@demo.flowdesk.test', DEMO_PASSWORD, 'patient');
await pool.query("INSERT INTO patients(user_id,full_name,phone) VALUES($1,'Demo Patient (sample)','9000000000') ON CONFLICT DO NOTHING", [pid]);

const clinics = [
  ['Demo Sunrise Multispeciality Clinic','Ahmedabad',23.0300,72.5600],['Demo Lakeview Health Centre','Ahmedabad',23.0500,72.5300],
  ['Demo Riverfront Care Hospital','Gandhinagar',23.2200,72.6400],['Demo Saffron Wellness Clinic','Surat',21.1700,72.8300],['Demo Banyan Family Clinic','Vadodara',22.3100,73.1800]
];
const names = [
  ['Aarav Mehta','MBBS, MD','General Medicine'],['Isha Kapoor','BDS, MDS','Dentistry'],['Rohan Iyer','MBBS, DM','Cardiology'],['Neha Joshi','MBBS, DM','Neurology'],
  ['Vikram Rao','MBBS, MCh','Oncology'],['Kabir Shah','MBBS, MS','Orthopedics'],['Ananya Desai','MBBS, MD','Dermatology'],['Pooja Nair','MBBS, DCH','Pediatrics'],
  ['Meera Patel','MBBS, MS','Gynecology'],['Arjun Verma','MBBS, MS','Ophthalmology'],['Sara Khan','MBBS, MD','Psychiatry'],['Dev Malhotra','MBBS, MS','ENT'],
  ['Nikhil Bose','MBBS, MCh','Urology'],['Tara Menon','MBBS, DM','Gastroenterology'],['Kiran Reddy','BPT, MPT','Physiotherapy'],['Zoya Ali','MBBS, MD','General Medicine']
];
const facilities = ['Parking', 'Pharmacy', 'Wheelchair access', 'Lab collection'];
const doctorIds = []; let i = 0;
for (const [ci, [name, city, lat, lng]] of clinics.entries()) {
  const uid = await user(`clinic${ci + 1}@demo.flowdesk.test`, DEMO_PASSWORD, 'clinic');
  const cid = (await pool.query(
    `INSERT INTO clinics(owner_user_id,name,category,address,city,state,pincode,phone,email,description,lat,lng,status,is_demo)
     VALUES($1,$2,'Multispeciality',$3,$4,'Gujarat','380001','0000000000',$5,'Fictional demonstration clinic. Not a real provider.',$6,$7,'approved',true)
     ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [uid, name, `${ci + 10} Sample Road`, city, `clinic${ci + 1}@demo.flowdesk.test`, lat, lng])).rows[0].id;
  for (const f of facilities.slice(0, 2 + (ci % 3))) await pool.query('INSERT INTO clinic_facilities VALUES($1,$2) ON CONFLICT DO NOTHING', [cid, f]);
  for (let k = 0; k < 4 && i < names.length; k++, i++) {
    const [dn, q, sp] = names[i];
    const did = (await pool.query(
      `INSERT INTO doctors(clinic_id,full_name,qualifications,experience_years,fee,bio,photo_url,rating,review_count,verified,is_demo)
       VALUES($1,$2,$3,$4,$5,'Fictional demo profile for FlowDesk. Not a real doctor.',$6,$7,3,$8,true)
       ON CONFLICT(clinic_id,full_name) DO UPDATE SET full_name=EXCLUDED.full_name RETURNING id`,
      [cid, 'Dr. ' + dn, q, 5 + (i * 3) % 20, 400 + (i * 100) % 800, `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(dn)}`, (4 + (i % 10) / 10).toFixed(1), i % 4 !== 3])).rows[0].id;
    doctorIds.push(did);
    await pool.query('INSERT INTO doctor_specialties SELECT $1,id FROM specialties WHERE name=$2 ON CONFLICT DO NOTHING', [did, sp]);
    await pool.query("INSERT INTO reviews(doctor_id,patient_name,rating,comment,is_demo) SELECT $1,'Sample Patient',5,'Demo review: friendly and clear explanations.',true WHERE NOT EXISTS (SELECT 1 FROM reviews WHERE doctor_id=$1)", [did]);
    if (!(await pool.query('SELECT 1 FROM doctor_availability WHERE doctor_id=$1', [did])).rowCount)
      for (let wd = 1; wd <= 6; wd++) await pool.query("INSERT INTO doctor_availability(doctor_id,weekday,open_time,close_time,slot_minutes) VALUES($1,$2,'09:00','13:00',30)", [did, wd]);
    await generateSlots(pool, did);
  }
}
// One pending application so the admin approval flow has something to review.
const pu = await user('clinic-pending@demo.flowdesk.test', DEMO_PASSWORD, 'clinic');
const pc = (await pool.query(`INSERT INTO clinics(owner_user_id,name,category,address,city,state,pincode,phone,email,description,lat,lng,status,is_demo)
  VALUES($1,'Demo Pending Eye Care Clinic','Ophthalmology','99 Sample Lane','Rajkot','Gujarat','360001','0000000000','clinic-pending@demo.flowdesk.test','Fictional pending application for demonstration.',22.30,70.80,'pending',true)
  ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [pu])).rows[0].id;
await pool.query("INSERT INTO clinic_documents(clinic_id,licence_no) SELECT $1,'DEMO-LIC-0001' WHERE NOT EXISTS (SELECT 1 FROM clinic_documents WHERE clinic_id=$1)", [pc]);

// Sample appointments (demo-flagged) on the earliest free slots of the first doctors.
const statuses = ['pending', 'confirmed', 'cancelled'];
for (const [n, did] of doctorIds.slice(0, 3).entries()) {
  const s = (await pool.query('SELECT id FROM slots WHERE doctor_id=$1 AND starts_at>now() ORDER BY starts_at LIMIT 1 OFFSET $2', [did, n])).rows[0];
  if (s) await pool.query(`INSERT INTO appointments(slot_id,doctor_id,patient_user_id,patient_name,phone,email,status,is_demo) VALUES($1,$2,$3,'Demo Patient (sample)','9000000000','patient@demo.flowdesk.test',$4,true) ON CONFLICT DO NOTHING`, [s.id, did, pid, statuses[n]]);
}
console.log('seed complete');
await pool.end();
