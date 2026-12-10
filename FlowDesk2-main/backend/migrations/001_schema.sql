CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('patient','clinic','admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS patients (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL, phone TEXT
);
CREATE TABLE IF NOT EXISTS specialties (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS clinics (
  id SERIAL PRIMARY KEY,
  owner_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL UNIQUE, category TEXT, address TEXT, city TEXT, state TEXT, pincode TEXT,
  phone TEXT, email TEXT, website TEXT, description TEXT,
  lat DOUBLE PRECISION, lng DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  rejection_reason TEXT, is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS clinic_facilities (
  clinic_id INT REFERENCES clinics(id) ON DELETE CASCADE, facility TEXT NOT NULL,
  PRIMARY KEY (clinic_id, facility)
);
CREATE TABLE IF NOT EXISTS clinic_documents (
  id SERIAL PRIMARY KEY, clinic_id INT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  licence_no TEXT, file_path TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS doctors (
  id SERIAL PRIMARY KEY,
  clinic_id INT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL, qualifications TEXT, experience_years INT DEFAULT 0,
  fee INT DEFAULT 0, bio TEXT, photo_url TEXT,
  rating NUMERIC(2,1) DEFAULT 0, review_count INT DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT false, is_demo BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (clinic_id, full_name)
);
CREATE TABLE IF NOT EXISTS doctor_specialties (
  doctor_id INT REFERENCES doctors(id) ON DELETE CASCADE,
  specialty_id INT REFERENCES specialties(id) ON DELETE CASCADE,
  PRIMARY KEY (doctor_id, specialty_id)
);
CREATE TABLE IF NOT EXISTS doctor_availability (
  id SERIAL PRIMARY KEY, doctor_id INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  open_time TIME NOT NULL, close_time TIME NOT NULL, slot_minutes INT NOT NULL DEFAULT 30
);
CREATE TABLE IF NOT EXISTS slots (
  id SERIAL PRIMARY KEY, doctor_id INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL,
  UNIQUE (doctor_id, starts_at)
);
CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  slot_id INT NOT NULL REFERENCES slots(id),
  doctor_id INT NOT NULL REFERENCES doctors(id),
  patient_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  patient_name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled')),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Core double-booking guard: one live appointment per slot.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_live_appt_per_slot ON appointments(slot_id) WHERE status <> 'cancelled';
CREATE INDEX IF NOT EXISTS idx_appt_patient ON appointments(patient_user_id);
CREATE INDEX IF NOT EXISTS idx_slots_doctor_time ON slots(doctor_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_doctors_clinic ON doctors(clinic_id);
CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY, doctor_id INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  patient_name TEXT, rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5), comment TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL, read BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
