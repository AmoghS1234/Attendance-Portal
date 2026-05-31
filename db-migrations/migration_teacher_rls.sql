-- Allow teachers to insert, update, and delete RFID tags for subjects they own

CREATE POLICY "Teachers insert own rfid tags" ON rfid_tags FOR INSERT WITH CHECK (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers update own rfid tags" ON rfid_tags FOR UPDATE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);

CREATE POLICY "Teachers delete own rfid tags" ON rfid_tags FOR DELETE USING (
  subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
);
