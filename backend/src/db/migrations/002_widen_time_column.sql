-- Migration 002: Allow date + time strings in TIME column (e.g. YYYY-MM-DD HH:MM)

ALTER TABLE records DROP CONSTRAINT IF EXISTS records_time_check;
ALTER TABLE records ALTER COLUMN time TYPE VARCHAR(30);
ALTER TABLE records ADD CONSTRAINT records_time_check CHECK (
  time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  OR time ~ '^\d{4}-\d{2}-\d{2}[T ]([01][0-9]|2[0-3]):[0-5][0-9]$'
  OR time ~ '^\d{2}[-/]\d{2}[-/]\d{4}[T ]([01][0-9]|2[0-3]):[0-5][0-9]$'
);
