-- Add code column to subjects table
ALTER TABLE subjects ADD COLUMN code TEXT NOT NULL DEFAULT 'SUBJ';
-- Remove the default now that existing rows are populated
ALTER TABLE subjects ALTER COLUMN code DROP DEFAULT;
