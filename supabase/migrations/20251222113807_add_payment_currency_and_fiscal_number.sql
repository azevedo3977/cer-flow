/*
  # Add Payment Currency and Fiscal Number Fields

  1. Changes to Tables
    - `factures` table:
      - Add `devise_paiement` (text) - Currency used for payment
      - Add `montant_paye_devise_origine` (numeric) - Amount paid in original currency
      - Add `taux_change_paiement` (numeric) - Exchange rate used for payment
    
    - `clients` table:
      - Add `numero_fiscal` (text) - Standard fiscal/tax number (TVA for domestic clients)
  
  2. Notes
    - These fields allow tracking payments made in different currencies
    - Fiscal number field added for all clients (domestic and international)
    - Default values set to NULL for existing records
*/

-- Add payment currency fields to factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'devise_paiement'
  ) THEN
    ALTER TABLE factures ADD COLUMN devise_paiement text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'montant_paye_devise_origine'
  ) THEN
    ALTER TABLE factures ADD COLUMN montant_paye_devise_origine numeric(10,2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'taux_change_paiement'
  ) THEN
    ALTER TABLE factures ADD COLUMN taux_change_paiement numeric(10,4);
  END IF;
END $$;

-- Add fiscal number to clients
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'numero_fiscal'
  ) THEN
    ALTER TABLE clients ADD COLUMN numero_fiscal text;
  END IF;
END $$;