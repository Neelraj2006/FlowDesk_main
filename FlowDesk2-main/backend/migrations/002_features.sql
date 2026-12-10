ALTER TABLE clinics ADD COLUMN IF NOT EXISTS photos TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE clinic_documents ADD COLUMN IF NOT EXISTS file_data TEXT;
CREATE TABLE IF NOT EXISTS unavailable_dates (
  doctor_id INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  day DATE NOT NULL, PRIMARY KEY (doctor_id, day)
);
CREATE INDEX IF NOT EXISTS idx_clinics_status ON clinics(status);
