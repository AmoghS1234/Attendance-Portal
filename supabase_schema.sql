-- Supabase Schema for Offline-First Attendance System
-- Execute this in the Supabase SQL Editor

-- 0. Drop existing schema (order matters due to foreign keys)
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS attendance CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS rfid_tags CASCADE;
DROP TABLE IF EXISTS device_registry CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS sub_batches CASCADE;
DROP TABLE IF EXISTS subject_teachers CASCADE;
DROP TABLE IF EXISTS subject_classes CASCADE;
DROP TABLE IF EXISTS subjects CASCADE;
DROP TABLE IF EXISTS classes CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TYPE IF EXISTS user_role CASCADE;
DROP FUNCTION IF EXISTS is_admin CASCADE;
DROP FUNCTION IF EXISTS cleanup_orphaned_auth_user CASCADE;
DROP FUNCTION IF EXISTS get_teacher_users_with_email CASCADE;
DROP FUNCTION IF EXISTS get_student_by_usn CASCADE;
DROP FUNCTION IF EXISTS get_student_attendance CASCADE;
DROP FUNCTION IF EXISTS get_student_recent_activity CASCADE;
DROP FUNCTION IF EXISTS get_student_subject_details CASCADE;

-- 1. Create custom types
CREATE TYPE user_role AS ENUM ('admin', 'teacher');

-- 2. Create tables
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role user_role NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code TEXT NOT NULL DEFAULT 'SUBJ',
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
    teacher_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sub-batches for lab experiments, practicals, and tutorial groups (e.g., A1, A2)
CREATE TABLE sub_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(class_id, name)
);

-- Multi-section course linkage (for combined batch lectures & electives)
CREATE TABLE subject_classes (
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(subject_id, class_id)
);

-- Co-teaching & multiple instructor assignments
CREATE TABLE subject_teachers (
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
    teacher_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
    role TEXT DEFAULT 'co_teacher',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(subject_id, teacher_id)
);

CREATE TABLE students (
    usn TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
    sub_batch_id UUID REFERENCES sub_batches(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE device_registry (
    usn TEXT PRIMARY KEY REFERENCES students(usn) ON DELETE CASCADE,
    mac_address TEXT UNIQUE NOT NULL,
    registered_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE rfid_tags (
    tag_id TEXT PRIMARY KEY,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
    sub_batch_id UUID REFERENCES sub_batches(id) ON DELETE SET NULL,
    label TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
    sub_batch_id UUID REFERENCES sub_batches(id) ON DELETE SET NULL,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES sessions(id) ON DELETE CASCADE NOT NULL,
    usn TEXT REFERENCES students(usn) ON DELETE CASCADE NOT NULL,
    mac_address TEXT,
    ip_address TEXT,
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(session_id, usn)
);

-- Immutable audit log for institutional accountability & dispute resolution
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance Indexes for High-Traffic Queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
CREATE INDEX IF NOT EXISTS idx_students_sub_batch ON students(sub_batch_id);
CREATE INDEX IF NOT EXISTS idx_subjects_class ON subjects(class_id);
CREATE INDEX IF NOT EXISTS idx_subjects_teacher ON subjects(teacher_id);
CREATE INDEX IF NOT EXISTS idx_sub_batches_class ON sub_batches(class_id);
CREATE INDEX IF NOT EXISTS idx_rfid_tags_subject ON rfid_tags(subject_id);
CREATE INDEX IF NOT EXISTS idx_sessions_subject ON sessions(subject_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_attendance_session ON attendance(session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_usn ON attendance(usn);
CREATE INDEX IF NOT EXISTS idx_device_registry_mac ON device_registry(mac_address);

-- 3. Functions & Triggers

-- Admin check helper
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Auth user cleanup helper for failed registrations
CREATE OR REPLACE FUNCTION cleanup_orphaned_auth_user(target_uid UUID)
RETURNS VOID AS $$
BEGIN
  IF is_admin() THEN
    DELETE FROM auth.users WHERE id = target_uid AND NOT EXISTS (SELECT 1 FROM public.users WHERE id = target_uid);
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Teacher listing with email (for admin dashboard)
CREATE OR REPLACE FUNCTION get_teacher_users_with_email()
RETURNS TABLE (
  id UUID,
  name TEXT,
  username TEXT,
  role user_role,
  created_at TIMESTAMPTZ,
  email VARCHAR
) AS $$
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT u.id, u.name, u.username, u.role, u.created_at, au.email::VARCHAR
  FROM public.users u
  JOIN auth.users au ON u.id = au.id
  WHERE u.role = 'teacher'
  ORDER BY u.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Auth user deletion trigger
CREATE OR REPLACE FUNCTION delete_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM auth.users WHERE id = OLD.id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_public_user_delete
  AFTER DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION delete_auth_user();

-- Student RPC Functions
CREATE OR REPLACE FUNCTION get_student_by_usn(student_usn TEXT)
RETURNS TABLE(usn TEXT, name TEXT, class_id UUID, class_name TEXT, sub_batch_id UUID, sub_batch_name TEXT)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT s.usn, s.name, s.class_id, c.name as class_name, s.sub_batch_id, sb.name as sub_batch_name
  FROM students s
  LEFT JOIN classes c ON s.class_id = c.id
  LEFT JOIN sub_batches sb ON s.sub_batch_id = sb.id
  WHERE s.usn = student_usn;
$$;

CREATE OR REPLACE FUNCTION get_student_attendance(student_usn TEXT)
RETURNS TABLE(
  subject_id UUID, subject_name TEXT, subject_code TEXT,
  total_sessions BIGINT, sessions_present BIGINT
)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT 
    sub.id as subject_id,
    sub.name as subject_name,
    sub.code as subject_code,
    COUNT(DISTINCT sess.id) as total_sessions,
    COUNT(DISTINCT a.session_id) as sessions_present
  FROM subjects sub
  JOIN students st ON (
    st.class_id = sub.class_id 
    OR st.class_id IN (SELECT sc.class_id FROM subject_classes sc WHERE sc.subject_id = sub.id)
  )
  LEFT JOIN sessions sess ON sess.subject_id = sub.id 
    AND sess.is_active = false
    AND (sess.sub_batch_id IS NULL OR sess.sub_batch_id = st.sub_batch_id)
  LEFT JOIN attendance a ON a.session_id = sess.id AND a.usn = student_usn
  WHERE st.usn = student_usn
  GROUP BY sub.id, sub.name, sub.code;
$$;

CREATE OR REPLACE FUNCTION get_student_recent_activity(student_usn TEXT, max_results INT DEFAULT 15)
RETURNS TABLE(
  session_id UUID, subject_name TEXT, subject_code TEXT,
  session_date TIMESTAMPTZ, was_present BOOLEAN
)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT 
    sess.id as session_id,
    sub.name as subject_name,
    sub.code as subject_code,
    sess.started_at as session_date,
    EXISTS(SELECT 1 FROM attendance a WHERE a.session_id = sess.id AND a.usn = student_usn) as was_present
  FROM sessions sess
  JOIN subjects sub ON sess.subject_id = sub.id
  JOIN students st ON (
    st.class_id = sub.class_id 
    OR st.class_id IN (SELECT sc.class_id FROM subject_classes sc WHERE sc.subject_id = sub.id)
  )
  WHERE st.usn = student_usn 
    AND sess.is_active = false
    AND (sess.sub_batch_id IS NULL OR sess.sub_batch_id = st.sub_batch_id)
  ORDER BY sess.started_at DESC
  LIMIT max_results;
$$;

CREATE OR REPLACE FUNCTION get_student_subject_details(student_usn TEXT, subject_uuid UUID)
RETURNS TABLE(
  session_id UUID,
  session_date TIMESTAMPTZ,
  was_present BOOLEAN
)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT 
    sess.id as session_id,
    sess.started_at as session_date,
    EXISTS(SELECT 1 FROM attendance a WHERE a.session_id = sess.id AND a.usn = student_usn) as was_present
  FROM sessions sess
  JOIN students st ON st.usn = student_usn
  WHERE sess.subject_id = subject_uuid 
    AND sess.is_active = false
    AND (sess.sub_batch_id IS NULL OR sess.sub_batch_id = st.sub_batch_id)
  ORDER BY sess.started_at DESC;
$$;

-- Sub-batch class consistency trigger
CREATE OR REPLACE FUNCTION validate_sub_batch_class()
RETURNS TRIGGER AS $$
DECLARE
  batch_class_id UUID;
  subj_class_id UUID;
BEGIN
  IF NEW.sub_batch_id IS NOT NULL THEN
    SELECT class_id INTO batch_class_id FROM sub_batches WHERE id = NEW.sub_batch_id;
    SELECT class_id INTO subj_class_id FROM subjects WHERE id = NEW.subject_id;
    
    IF batch_class_id IS DISTINCT FROM subj_class_id AND NOT EXISTS (
      SELECT 1 FROM subject_classes WHERE subject_id = NEW.subject_id AND class_id = batch_class_id
    ) THEN
      RAISE EXCEPTION 'Selected sub-batch does not belong to the class assigned to this subject';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_validate_rfid_sub_batch
  BEFORE INSERT OR UPDATE ON rfid_tags
  FOR EACH ROW EXECUTE FUNCTION validate_sub_batch_class();

CREATE OR REPLACE TRIGGER trg_validate_session_sub_batch
  BEFORE INSERT OR UPDATE ON sessions
  FOR EACH ROW EXECUTE FUNCTION validate_sub_batch_class();

-- 4. Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE sub_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE subject_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE subject_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE rfid_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins full access" ON users FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON classes FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON sub_batches FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON subjects FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON subject_classes FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON subject_teachers FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON students FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON device_registry FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON rfid_tags FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON sessions FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON attendance FOR ALL USING (is_admin());

-- Teachers: scoped read/write access (supporting primary & co-teachers)
CREATE POLICY "Teachers view own profile" ON users FOR SELECT USING (id = auth.uid());
CREATE POLICY "Teachers view all classes" ON classes FOR SELECT USING (true);
CREATE POLICY "Teachers view own subjects" ON subjects FOR SELECT USING (
  teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers view own sub_batches" ON sub_batches FOR SELECT USING (
  class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
  OR class_id IN (SELECT sc.class_id FROM subject_classes sc JOIN subjects s ON sc.subject_id = s.id WHERE s.teacher_id = auth.uid() OR s.id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);

CREATE POLICY "Teachers view own subject_classes" ON subject_classes FOR SELECT USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers insert own subject_classes" ON subject_classes FOR INSERT WITH CHECK (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);
CREATE POLICY "Teachers delete own subject_classes" ON subject_classes FOR DELETE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers view own subject_teachers" ON subject_teachers FOR SELECT USING (
  teacher_id = auth.uid() OR subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers view own students" ON students FOR SELECT USING (
  class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
  OR class_id IN (SELECT sc.class_id FROM subject_classes sc JOIN subjects s ON sc.subject_id = s.id WHERE s.teacher_id = auth.uid() OR s.id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);

CREATE POLICY "Teachers view own devices" ON device_registry FOR SELECT USING (
  usn IN (
    SELECT usn FROM students 
    WHERE class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
    OR class_id IN (SELECT sc.class_id FROM subject_classes sc JOIN subjects s ON sc.subject_id = s.id WHERE s.teacher_id = auth.uid() OR s.id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
  )
);
CREATE POLICY "Teachers delete own devices" ON device_registry FOR DELETE USING (
  usn IN (
    SELECT usn FROM students 
    WHERE class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
    OR class_id IN (SELECT sc.class_id FROM subject_classes sc JOIN subjects s ON sc.subject_id = s.id WHERE s.teacher_id = auth.uid() OR s.id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
  )
);

CREATE POLICY "Teachers view own rfid tags" ON rfid_tags FOR SELECT USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers insert own rfid tags" ON rfid_tags FOR INSERT WITH CHECK (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers update own rfid tags" ON rfid_tags FOR UPDATE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers delete own rfid tags" ON rfid_tags FOR DELETE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);

CREATE POLICY "Teachers view own sessions" ON sessions FOR SELECT USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers insert own sessions" ON sessions FOR INSERT WITH CHECK (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers update own sessions" ON sessions FOR UPDATE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers delete own sessions" ON sessions FOR DELETE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid()))
);

CREATE POLICY "Teachers view own attendance" ON attendance FOR SELECT USING (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid())))
);
CREATE POLICY "Teachers update own attendance" ON attendance FOR UPDATE USING (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid())))
);
CREATE POLICY "Teachers insert own attendance" ON attendance FOR INSERT WITH CHECK (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid())))
);
CREATE POLICY "Teachers delete own attendance" ON attendance FOR DELETE USING (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid() OR id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = auth.uid())))
);

-- Audit log policies (immutable append-only)
CREATE POLICY "Admins read all audit logs" ON audit_logs
  FOR SELECT USING (is_admin());

CREATE POLICY "Teachers view own audit logs" ON audit_logs
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Staff insert audit logs" ON audit_logs
  FOR INSERT WITH CHECK (
    auth.role() = 'authenticated' AND (
      is_admin() OR user_id = auth.uid()
    )
  );
