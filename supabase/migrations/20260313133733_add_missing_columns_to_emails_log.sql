/*
  # Add missing columns to emails_log

  1. Modified Tables
    - `emails_log`
      - Add `pdf_filename` (text) - name of attached PDF file
      - Add `jours_retard` (integer) - days overdue for reminders
      - Add `frais_rappel` (numeric) - reminder fees amount
      - Add `nouveau_total` (numeric) - new total including fees

  2. Indexes
    - Add composite index on (document_type, document_id) if not exists
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'emails_log' AND column_name = 'pdf_filename'
  ) THEN
    ALTER TABLE emails_log ADD COLUMN pdf_filename text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'emails_log' AND column_name = 'jours_retard'
  ) THEN
    ALTER TABLE emails_log ADD COLUMN jours_retard integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'emails_log' AND column_name = 'frais_rappel'
  ) THEN
    ALTER TABLE emails_log ADD COLUMN frais_rappel numeric;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'emails_log' AND column_name = 'nouveau_total'
  ) THEN
    ALTER TABLE emails_log ADD COLUMN nouveau_total numeric;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_emails_log_document
  ON emails_log (document_type, document_id);
