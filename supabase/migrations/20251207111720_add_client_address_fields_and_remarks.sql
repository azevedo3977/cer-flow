/*
  # Add detailed address fields and remarks to clients table

  1. Changes to clients table
    - Add `rue` (text) - Street name and number
    - Add `etage` (text) - Floor/level information
    - Add `npa` (text) - Postal code (NPA = Numéro Postal d'Acheminement)
    - Add `ville` (text) - City
    - Add `canton` (text) - Canton (Swiss state)
    - Add `informations_speciales_adresse` (text) - Special address information/instructions
    - Add `remarque` (text) - General remarks about the client
    
  2. Notes
    - All fields are nullable to allow progressive data entry
    - Existing adresse field is kept for backward compatibility
    - informations_speciales_adresse can contain delivery instructions, access codes, etc.
*/

DO $$
BEGIN
  -- Add rue field if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'rue'
  ) THEN
    ALTER TABLE clients ADD COLUMN rue text;
  END IF;

  -- Add etage field if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'etage'
  ) THEN
    ALTER TABLE clients ADD COLUMN etage text;
  END IF;

  -- Add npa field if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'npa'
  ) THEN
    ALTER TABLE clients ADD COLUMN npa text;
  END IF;

  -- Add ville field if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'ville'
  ) THEN
    ALTER TABLE clients ADD COLUMN ville text;
  END IF;

  -- Add canton field if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'canton'
  ) THEN
    ALTER TABLE clients ADD COLUMN canton text;
  END IF;

  -- Add informations_speciales_adresse field if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'informations_speciales_adresse'
  ) THEN
    ALTER TABLE clients ADD COLUMN informations_speciales_adresse text;
  END IF;

  -- Add remarque field if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'remarque'
  ) THEN
    ALTER TABLE clients ADD COLUMN remarque text;
  END IF;
END $$;