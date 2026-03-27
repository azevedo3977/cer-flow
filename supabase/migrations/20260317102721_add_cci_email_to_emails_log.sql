/*
  # Add CCI email tracking to emails_log

  1. Modified Tables
    - `emails_log`
      - `cci_email` (text, nullable) - BCC recipient address for copy tracking

  2. Notes
    - Allows tracking of CCI/BCC copies sent alongside main emails
    - Column is nullable since CCI is optional
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'emails_log' AND column_name = 'cci_email'
  ) THEN
    ALTER TABLE emails_log ADD COLUMN cci_email text;
  END IF;
END $$;
