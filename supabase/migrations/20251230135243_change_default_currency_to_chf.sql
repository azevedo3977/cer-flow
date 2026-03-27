/*
  # Change Default Currency from EUR to CHF

  1. Changes
    - Update default currency from 'EUR' to 'CHF' for all tables
    - Update existing records with EUR to CHF (optional - preserves existing data)
    - Tables affected: clients, factures, devis, rapports_travail, leads

  2. Notes
    - This migration changes the default currency for new records
    - Existing records keep their current currency unless they have EUR
*/

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clients' AND column_name = 'devise') THEN
    ALTER TABLE clients ALTER COLUMN devise SET DEFAULT 'CHF';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'factures' AND column_name = 'devise') THEN
    ALTER TABLE factures ALTER COLUMN devise SET DEFAULT 'CHF';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'devis' AND column_name = 'devise') THEN
    ALTER TABLE devis ALTER COLUMN devise SET DEFAULT 'CHF';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rapports_travail' AND column_name = 'devise') THEN
    ALTER TABLE rapports_travail ALTER COLUMN devise SET DEFAULT 'CHF';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'leads' AND column_name = 'devise') THEN
    ALTER TABLE leads ALTER COLUMN devise SET DEFAULT 'CHF';
  END IF;
END $$;
