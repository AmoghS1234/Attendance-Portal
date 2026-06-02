-- Add ON DELETE CASCADE to foreign keys to allow deleting parent records

-- 1. Drop existing constraints
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_subject_id_fkey;
ALTER TABLE rfid_tags DROP CONSTRAINT IF EXISTS rfid_tags_subject_id_fkey;
ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_session_id_fkey;
ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_usn_fkey;
ALTER TABLE subjects DROP CONSTRAINT IF EXISTS subjects_class_id_fkey;
ALTER TABLE device_registry DROP CONSTRAINT IF EXISTS device_registry_usn_fkey;

-- 2. Re-add them with ON DELETE CASCADE
ALTER TABLE sessions ADD CONSTRAINT sessions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE;
ALTER TABLE rfid_tags ADD CONSTRAINT rfid_tags_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE;
ALTER TABLE attendance ADD CONSTRAINT attendance_session_id_fkey FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE;
ALTER TABLE attendance ADD CONSTRAINT attendance_usn_fkey FOREIGN KEY (usn) REFERENCES students(usn) ON DELETE CASCADE;
ALTER TABLE subjects ADD CONSTRAINT subjects_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE;
ALTER TABLE device_registry ADD CONSTRAINT device_registry_usn_fkey FOREIGN KEY (usn) REFERENCES students(usn) ON DELETE CASCADE;
