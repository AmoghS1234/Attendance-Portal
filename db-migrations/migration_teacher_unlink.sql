CREATE POLICY "Teachers delete own devices" ON device_registry FOR DELETE USING (
  usn IN (SELECT usn FROM students WHERE class_id IN (SELECT class_id FROM subjects WHERE teacher_id = auth.uid()))
);
