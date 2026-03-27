/*
  # Update factures table schema

  1. Changes
    - Add date_emission column (alternative to date_facture)
    - Add tva column (alternative to taux_tva)
    - Add montant_paye column to track amount paid
    - Add rapport_id to link to rapports instead of intervention_id

  2. Notes
    - This migration adapts the schema to work with the Factures component
    - We keep existing columns for compatibility
*/

DO $$
BEGIN
  -- Add date_emission column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'date_emission'
  ) THEN
    ALTER TABLE factures ADD COLUMN date_emission date DEFAULT CURRENT_DATE;
    -- Copy existing data from date_facture to date_emission
    UPDATE factures SET date_emission = date_facture WHERE date_emission IS NULL;
  END IF;

  -- Add tva column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'tva'
  ) THEN
    ALTER TABLE factures ADD COLUMN tva numeric DEFAULT 8.1;
    -- Copy existing data from taux_tva to tva
    UPDATE factures SET tva = taux_tva WHERE tva IS NULL;
  END IF;

  -- Add montant_paye column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'montant_paye'
  ) THEN
    ALTER TABLE factures ADD COLUMN montant_paye numeric DEFAULT 0;
  END IF;

  -- Add rapport_id column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'rapport_id'
  ) THEN
    ALTER TABLE factures ADD COLUMN rapport_id uuid REFERENCES rapports_travail(id) ON DELETE SET NULL;
  END IF;
END $$;
