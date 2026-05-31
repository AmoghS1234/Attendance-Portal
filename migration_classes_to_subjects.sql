-- 0. Drop dependent policies first so we can modify the tables
DROP POLICY IF EXISTS "Teachers view own classes" ON classes;
DROP POLICY IF EXISTS "Teachers view own students" ON students;
DROP POLICY IF EXISTS "Teachers view own devices" ON device_registry;
DROP POLICY IF EXISTS "Teachers view own rfid tags" ON rfid_tags;
DROP POLICY IF EXISTS "Teachers view own sessions" ON sessions;
DROP POLICY IF EXISTS "Teachers view own attendance" ON attendance;
DROP POLICY IF EXISTS "Teachers update own attendance" ON attendance;
DROP POLICY IF EXISTS "Teachers insert own attendance" ON attendance;

-- 1. Create subjects table
CREATE TABLE subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    class_id UUID REFERENCES classes(id) NOT NULL,
    teacher_id UUID REFERENCES users(id) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Modify classes table
ALTER TABLE classes DROP CONSTRAINT IF EXISTS classes_teacher_id_fkey;
ALTER TABLE classes DROP COLUMN teacher_id;

-- 3. Modify rfid_tags table
-- Note: We must clear old tags because we cannot migrate them without subjects existing
DELETE FROM rfid_tags;
ALTER TABLE rfid_tags DROP CONSTRAINT IF EXISTS rfid_tags_teacher_id_fkey;
ALTER TABLE rfid_tags DROP CONSTRAINT IF EXISTS rfid_tags_class_id_fkey;
ALTER TABLE rfid_tags DROP COLUMN teacher_id;
ALTER TABLE rfid_tags DROP COLUMN class_id;
ALTER TABLE rfid_tags ADD COLUMN subject_id UUID REFERENCES subjects(id) NOT NULL;

-- 4. Modify sessions table
-- Note: We must clear existing sessions and attendance to apply this architectural change safely
DELETE FROM attendance;
DELETE FROM sessions;
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_class_id_fkey;
ALTER TABLE sessions DROP COLUMN class_id;
ALTER TABLE sessions ADD COLUMN subject_id UUID REFERENCES subjects(id) NOT NULL;

-- 5. RLS Policies
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access" ON subjects FOR ALL USING (is_admin());
CREATE POLICY "Teachers view own subjects" ON subjects FOR SELECT USING (teacher_id = auth.uid());

-- Teachers should view all classes (metadata)
CREATE POLICY "Teachers view all classes" ON classes FOR SELECT USING (true);

-- Update student viewing
CREATE POLICY "Teachers view own students" ON students FOR SELECT USING (
  class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid())
);

-- Update device viewing
CREATE POLICY "Teachers view own devices" ON device_registry FOR SELECT USING (
  usn IN (SELECT usn FROM students WHERE class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid()))
);

-- Update rfid viewing
CREATE POLICY "Teachers view own rfid tags" ON rfid_tags FOR SELECT USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

-- Update session viewing
CREATE POLICY "Teachers view own sessions" ON sessions FOR SELECT USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

-- Update attendance policies
CREATE POLICY "Teachers view own attendance" ON attendance FOR SELECT USING (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers update own attendance" ON attendance FOR UPDATE USING (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers insert own attendance" ON attendance FOR INSERT WITH CHECK (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid()))
);
