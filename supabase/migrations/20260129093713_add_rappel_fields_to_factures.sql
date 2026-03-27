/*
  # Add Reminder Fields to Invoices

  ## Changes
    1. Add reminder tracking fields to factures table:
      - `date_premier_rappel` - Date when the first reminder was sent
      - `date_deuxieme_rappel` - Date when the second reminder was sent
      - `nombre_rappels` - Total number of reminders sent (0-2)
      - `frais_rappel` - Additional late fees added due to reminders

  ## Purpose
    Enable automated tracking of payment reminders sent to clients.
    - First reminder: Polite reminder that payment is overdue
    - Second reminder: Firmer reminder with warning of additional fees
    - Track late fees accumulated after final reminder period
*/

DO $$
BEGIN
  -- Add date_premier_rappel if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'date_premier_rappel'
  ) THEN
    ALTER TABLE factures ADD COLUMN date_premier_rappel timestamptz DEFAULT NULL;
  END IF;

  -- Add date_deuxieme_rappel if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'date_deuxieme_rappel'
  ) THEN
    ALTER TABLE factures ADD COLUMN date_deuxieme_rappel timestamptz DEFAULT NULL;
  END IF;

  -- Add nombre_rappels if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'nombre_rappels'
  ) THEN
    ALTER TABLE factures ADD COLUMN nombre_rappels integer DEFAULT 0;
  END IF;

  -- Add frais_rappel if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'frais_rappel'
  ) THEN
    ALTER TABLE factures ADD COLUMN frais_rappel numeric(10,2) DEFAULT 0;
  END IF;
END $$;
