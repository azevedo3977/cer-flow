/*
  # Add type and statut fields to rapports_travail table

  1. Changes
    - Add `type` column to differentiate between "rapport" and "devis"
    - Add `statut` column to track document status (brouillon, envoye, accepte, etc.)
    - Add default values for existing records

  2. Notes
    - All existing records will be marked as type "rapport" by default
    - All existing records will have statut "brouillon" by default
*/

DO $$
BEGIN
  -- Add type column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'type'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN type text DEFAULT 'rapport' NOT NULL;
    ALTER TABLE rapports_travail ADD CONSTRAINT rapports_travail_type_check 
      CHECK (type IN ('rapport', 'devis'));
  END IF;

  -- Add statut column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'statut'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN statut text DEFAULT 'brouillon' NOT NULL;
    ALTER TABLE rapports_travail ADD CONSTRAINT rapports_travail_statut_check 
      CHECK (statut IN ('brouillon', 'envoye', 'accepte', 'refuse', 'expire', 'termine'));
  END IF;
END $$;
