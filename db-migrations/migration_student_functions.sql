-- Secure server-side functions for student self-service portal
-- These use SECURITY DEFINER so they run with elevated privileges
-- No public RLS policies are needed — data is only accessible through these functions

-- Function 1: Validate student login (returns student info if USN exists)
CREATE OR REPLACE FUNCTION get_student_by_usn(student_usn TEXT)
RETURNS TABLE(usn TEXT, name TEXT, class_id UUID, class_name TEXT)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT s.usn, s.name, s.class_id, c.name as class_name
  FROM students s
  LEFT JOIN classes c ON s.class_id = c.id
  WHERE s.usn = student_usn;
$$;

-- Function 2: Get per-subject attendance stats for a student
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

-- Function 3: Get recent attendance activity for a student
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
