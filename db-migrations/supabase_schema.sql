-- Supabase Schema for Offline-First Attendance System
-- Execute this in the Supabase SQL Editor

-- 0. Drop existing schema (order matters due to foreign keys)
DROP TABLE IF EXISTS attendance CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS rfid_tags CASCADE;
DROP TABLE IF EXISTS device_registry CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS classes CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TYPE IF EXISTS user_role CASCADE;

-- 1. Create custom types
CREATE TYPE user_role AS ENUM ('admin', 'teacher');

-- 2. Create tables
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id),
    username TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role user_role NOT NULL,
    offline_pin TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    teacher_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE students (
    usn TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    class_id UUID REFERENCES classes(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE device_registry (
    usn TEXT PRIMARY KEY REFERENCES students(usn),
    mac_address TEXT NOT NULL,
    registered_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE rfid_tags (
    tag_id TEXT PRIMARY KEY,                          -- Raw RFID tag UID
    teacher_id UUID REFERENCES users(id) NOT NULL,
    class_id UUID REFERENCES classes(id) NOT NULL,
    label TEXT NOT NULL,                              -- e.g. "Dr. Jane — OS Lab"
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id UUID REFERENCES classes(id) NOT NULL,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES sessions(id) NOT NULL,
    usn TEXT REFERENCES students(usn) NOT NULL,
    mac_address TEXT,
    ip_address TEXT,
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(session_id, usn)
);

-- 3. Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE rfid_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins full access" ON users FOR ALL USING (
  EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admins full access" ON classes FOR ALL USING (
  EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admins full access" ON students FOR ALL USING (
  EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admins full access" ON device_registry FOR ALL USING (
  EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admins full access" ON rfid_tags FOR ALL USING (
  EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admins full access" ON sessions FOR ALL USING (
  EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admins full access" ON attendance FOR ALL USING (
  EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
);

-- Teachers: scoped read access
CREATE POLICY "Teachers view own profile" ON users FOR SELECT USING (id = auth.uid());
CREATE POLICY "Teachers view own classes" ON classes FOR SELECT USING (teacher_id = auth.uid());
CREATE POLICY "Teachers view own students" ON students FOR SELECT USING (
  class_id IN (SELECT id FROM classes WHERE teacher_id = auth.uid())
);
CREATE POLICY "Teachers view own devices" ON device_registry FOR SELECT USING (
  usn IN (SELECT usn FROM students WHERE class_id IN (SELECT id FROM classes WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers view own rfid tags" ON rfid_tags FOR SELECT USING (teacher_id = auth.uid());
CREATE POLICY "Teachers view own sessions" ON sessions FOR SELECT USING (
  class_id IN (SELECT id FROM classes WHERE teacher_id = auth.uid())
);
CREATE POLICY "Teachers view own attendance" ON attendance FOR SELECT USING (
  session_id IN (SELECT id FROM sessions WHERE class_id IN (SELECT id FROM classes WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers update own attendance" ON attendance FOR UPDATE USING (
  session_id IN (SELECT id FROM sessions WHERE class_id IN (SELECT id FROM classes WHERE teacher_id = auth.uid()))
);
CREATE POLICY "Teachers insert own attendance" ON attendance FOR INSERT WITH CHECK (
  session_id IN (SELECT id FROM sessions WHERE class_id IN (SELECT id FROM classes WHERE teacher_id = auth.uid()))
);
