/*
  # Add Subscription Imputation and Billing Mode Features

  1. New Fields on abonnements table
    - `mode_facturation` (text) - Billing frequency: mensuel, trimestriel, semestriel, annuel
    
  2. New Fields on rapports_travail table
    - `abonnement_id` (uuid) - Links to subscription for hour imputation
    - `heures_imputees` (numeric) - Hours imputed to subscription
    - `impute_abonnement` (boolean) - Whether hours are imputed to subscription
    
  3. Updates to interventions_abonnement table
    - `description` (text) - Description for the consumption entry
    - `document_numero` (text) - Document reference number
    - `document_type` (text) - Type of document (rapport, devis, facture)

  4. Security
    - Existing RLS policies apply
*/

-- Add mode_facturation to abonnements
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'abonnements' AND column_name = 'mode_facturation'
  ) THEN
    ALTER TABLE abonnements ADD COLUMN mode_facturation text DEFAULT 'mensuel' CHECK (mode_facturation IN ('mensuel', 'trimestriel', 'semestriel', 'annuel'));
  END IF;
END $$;

-- Add abonnement_id to rapports_travail
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'abonnement_id'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN abonnement_id uuid REFERENCES abonnements(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add heures_imputees to rapports_travail
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'heures_imputees'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN heures_imputees numeric(5,2) DEFAULT 0;
  END IF;
END $$;

-- Add impute_abonnement to rapports_travail
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'impute_abonnement'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN impute_abonnement boolean DEFAULT false;
  END IF;
END $$;

-- Add description to interventions_abonnement
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'interventions_abonnement' AND column_name = 'description'
  ) THEN
    ALTER TABLE interventions_abonnement ADD COLUMN description text;
  END IF;
END $$;

-- Add document_numero to interventions_abonnement
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'interventions_abonnement' AND column_name = 'document_numero'
  ) THEN
    ALTER TABLE interventions_abonnement ADD COLUMN document_numero text;
  END IF;
END $$;

-- Add document_type to interventions_abonnement
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'interventions_abonnement' AND column_name = 'document_type'
  ) THEN
    ALTER TABLE interventions_abonnement ADD COLUMN document_type text;
  END IF;
END $$;

-- Add facture_id to interventions_abonnement for linking factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'interventions_abonnement' AND column_name = 'facture_id'
  ) THEN
    ALTER TABLE interventions_abonnement ADD COLUMN facture_id uuid REFERENCES factures(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add abonnement_id to factures for subscription billing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'abonnement_id'
  ) THEN
    ALTER TABLE factures ADD COLUMN abonnement_id uuid REFERENCES abonnements(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add heures_imputees to factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'heures_imputees'
  ) THEN
    ALTER TABLE factures ADD COLUMN heures_imputees numeric(5,2) DEFAULT 0;
  END IF;
END $$;

-- Add impute_abonnement to factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'impute_abonnement'
  ) THEN
    ALTER TABLE factures ADD COLUMN impute_abonnement boolean DEFAULT false;
  END IF;
END $$;

-- Add is_subscription_invoice flag to factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'is_subscription_invoice'
  ) THEN
    ALTER TABLE factures ADD COLUMN is_subscription_invoice boolean DEFAULT false;
  END IF;
END $$;

-- Add subscription_period_start to factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'subscription_period_start'
  ) THEN
    ALTER TABLE factures ADD COLUMN subscription_period_start date;
  END IF;
END $$;

-- Add subscription_period_end to factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'subscription_period_end'
  ) THEN
    ALTER TABLE factures ADD COLUMN subscription_period_end date;
  END IF;
END $$;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_rapports_travail_abonnement_id ON rapports_travail(abonnement_id);
CREATE INDEX IF NOT EXISTS idx_factures_abonnement_id ON factures(abonnement_id);
CREATE INDEX IF NOT EXISTS idx_interventions_abonnement_facture_id ON interventions_abonnement(facture_id);
