-- Supabase Schema for Offline-First Attendance System
-- Execute this in the Supabase SQL Editor

-- 0. Drop existing schema (order matters due to foreign keys)
DROP TABLE IF EXISTS attendance CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS rfid_tags CASCADE;
DROP TABLE IF EXISTS device_registry CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS subjects CASCADE;
DROP TABLE IF EXISTS classes CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TYPE IF EXISTS user_role CASCADE;
DROP FUNCTION IF EXISTS is_admin CASCADE;
DROP FUNCTION IF EXISTS get_student_by_usn CASCADE;
DROP FUNCTION IF EXISTS get_student_attendance CASCADE;
DROP FUNCTION IF EXISTS get_student_recent_activity CASCADE;

-- 1. Create custom types
CREATE TYPE user_role AS ENUM ('admin', 'teacher');

-- 2. Create tables
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role user_role NOT NULL,
    offline_pin TEXT,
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

CREATE TABLE students (
    usn TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE device_registry (
    usn TEXT PRIMARY KEY REFERENCES students(usn) ON DELETE CASCADE,
    mac_address TEXT NOT NULL,
    registered_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE rfid_tags (
    tag_id TEXT PRIMARY KEY,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
    label TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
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

-- 3. Functions & Triggers

-- Admin check helper
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin');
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
RETURNS TABLE(usn TEXT, name TEXT, class_id UUID, class_name TEXT)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT s.usn, s.name, s.class_id, c.name as class_name
  FROM students s
  LEFT JOIN classes c ON s.class_id = c.id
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
  JOIN classes c ON sub.class_id = c.id
  JOIN students st ON st.class_id = c.id
  LEFT JOIN sessions sess ON sess.subject_id = sub.id AND sess.is_active = false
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
  JOIN classes c ON sub.class_id = c.id
  JOIN students st ON st.class_id = c.id
  WHERE st.usn = student_usn AND sess.is_active = false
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
  WHERE sess.subject_id = subject_uuid AND sess.is_active = false
  ORDER BY sess.started_at DESC;
$$;

-- 4. Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE rfid_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins full access" ON users FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON classes FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON subjects FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON students FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON device_registry FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON rfid_tags FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON sessions FOR ALL USING (is_admin());
CREATE POLICY "Admins full access" ON attendance FOR ALL USING (is_admin());

-- Teachers: scoped read/write access
CREATE POLICY "Teachers view own profile" ON users FOR SELECT USING (id = auth.uid());
CREATE POLICY "Teachers view all classes" ON classes FOR SELECT USING (true);
CREATE POLICY "Teachers view own subjects" ON subjects FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "Teachers view own students" ON students FOR SELECT USING (
  class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers view own devices" ON device_registry FOR SELECT USING (
  usn IN (SELECT usn FROM students WHERE class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers delete own devices" ON device_registry FOR DELETE USING (
  usn IN (SELECT usn FROM students WHERE class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid()))
);

CREATE POLICY "Teachers view own rfid tags" ON rfid_tags FOR SELECT USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);
CREATE POLICY "Teachers insert own rfid tags" ON rfid_tags FOR INSERT WITH CHECK (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);
CREATE POLICY "Teachers update own rfid tags" ON rfid_tags FOR UPDATE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);
CREATE POLICY "Teachers delete own rfid tags" ON rfid_tags FOR DELETE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers view own sessions" ON sessions FOR SELECT USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers view own attendance" ON attendance FOR SELECT USING (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers update own attendance" ON attendance FOR UPDATE USING (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers insert own attendance" ON attendance FOR INSERT WITH CHECK (
  session_id IN (SELECT id FROM sessions WHERE subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid()))
);
