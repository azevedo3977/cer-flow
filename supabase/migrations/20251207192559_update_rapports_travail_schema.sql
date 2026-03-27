/*
  # Update rapports_travail table schema

  1. Changes
    - Add missing columns for the unified rapports/devis component
    - Add heures_travail column
    - Add description_travaux column
    - Add problemes_rencontres column
    - Add recommandations column
    - Add nom_client_signe column
    - Add updated_at column
    - Make travaux_effectues nullable and use description_travaux instead

  2. Notes
    - This migration adapts the schema to work with the new RapportsDevis component
*/

DO $$
BEGIN
  -- Add heures_travail column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'heures_travail'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN heures_travail numeric DEFAULT 0;
  END IF;

  -- Add description_travaux column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'description_travaux'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN description_travaux text;
  END IF;

  -- Add problemes_rencontres column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'problemes_rencontres'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN problemes_rencontres text;
  END IF;

  -- Add recommandations column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'recommandations'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN recommandations text;
  END IF;

  -- Add nom_client_signe column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'nom_client_signe'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN nom_client_signe text;
  END IF;

  -- Add updated_at column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;

  -- Make travaux_effectues nullable
  ALTER TABLE rapports_travail ALTER COLUMN travaux_effectues DROP NOT NULL;
END $$;

-- Copy data from travaux_effectues to description_travaux for existing records
UPDATE rapports_travail 
SET description_travaux = travaux_effectues 
WHERE description_travaux IS NULL AND travaux_effectues IS NOT NULL;
