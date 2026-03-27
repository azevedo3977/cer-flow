/*
  # Multi-Currency and International Clients Support

  1. Changes to Tables
    - `clients` table:
      - Add `devise` (text) - Currency code (EUR, USD, CHF, etc.)
      - Add `pays` (text) - Country name
      - Add `numero_tva_etranger` (text) - Foreign VAT number for international clients
      - Set default values for existing records
    
    - `factures` table:
      - Add `devise` (text) - Invoice currency
      - Add `taux_change` (numeric) - Exchange rate if applicable
    
    - `devis` table:
      - Add `devise` (text) - Quote currency
      - Add `taux_change` (numeric) - Exchange rate if applicable
    
    - `rapports_travail` table:
      - Add `devise` (text) - Report currency
  
  2. Security
    - No RLS changes needed - existing policies remain valid
  
  3. Notes
    - Default currency set to 'EUR' for existing records
    - Default country set to 'France' for existing records
    - Nullable foreign VAT number for domestic clients
*/

-- Add currency and international fields to clients
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'devise'
  ) THEN
    ALTER TABLE clients ADD COLUMN devise text DEFAULT 'EUR' NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'pays'
  ) THEN
    ALTER TABLE clients ADD COLUMN pays text DEFAULT 'France' NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'numero_tva_etranger'
  ) THEN
    ALTER TABLE clients ADD COLUMN numero_tva_etranger text;
  END IF;
END $$;

-- Add currency fields to factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'devise'
  ) THEN
    ALTER TABLE factures ADD COLUMN devise text DEFAULT 'EUR' NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'taux_change'
  ) THEN
    ALTER TABLE factures ADD COLUMN taux_change numeric(10,4) DEFAULT 1.0;
  END IF;
END $$;

-- Add currency fields to devis
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'devis' AND column_name = 'devise'
  ) THEN
    ALTER TABLE devis ADD COLUMN devise text DEFAULT 'EUR' NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'devis' AND column_name = 'taux_change'
  ) THEN
    ALTER TABLE devis ADD COLUMN taux_change numeric(10,4) DEFAULT 1.0;
  END IF;
END $$;

-- Add currency field to rapports_travail
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'devise'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN devise text DEFAULT 'EUR' NOT NULL;
  END IF;
END $$;