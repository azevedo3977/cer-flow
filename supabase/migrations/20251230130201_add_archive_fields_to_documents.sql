/*
  # Add Archive Fields to Documents

  1. Changes
    - Add `archive` boolean column to `devis` table
    - Add `archive` boolean column to `factures` table  
    - Add `archive` boolean column to `rapports_travail` table
    - Add `date_archivage` timestamp column to all three tables
    - Default value for `archive` is false
    - Create indexes for faster archive filtering

  2. Purpose
    - Enable archiving of paid invoices, accepted/refused quotes, and completed reports
    - Keep active views clean while preserving historical data
    - Support automatic archiving of paid invoices
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'devis' AND column_name = 'archive'
  ) THEN
    ALTER TABLE devis ADD COLUMN archive boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'devis' AND column_name = 'date_archivage'
  ) THEN
    ALTER TABLE devis ADD COLUMN date_archivage timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'archive'
  ) THEN
    ALTER TABLE factures ADD COLUMN archive boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'date_archivage'
  ) THEN
    ALTER TABLE factures ADD COLUMN date_archivage timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'archive'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN archive boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'date_archivage'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN date_archivage timestamptz;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_devis_archive ON devis(archive);
CREATE INDEX IF NOT EXISTS idx_factures_archive ON factures(archive);
CREATE INDEX IF NOT EXISTS idx_rapports_travail_archive ON rapports_travail(archive);