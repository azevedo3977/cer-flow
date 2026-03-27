/*
  # Enhance Subscriptions with Auto-Billing Features
  
  1. New Fields on abonnements
    - `mois_gratuits` (integer) - Number of free months offered (deducted from billing)
    - `mois_gratuits_restants` (integer) - Remaining free months
    - `prochaine_facture_date` (date) - Date of next automatic invoice generation
    - `derniere_facture_date` (date) - Date of last generated invoice
    - `facturation_automatique` (boolean) - Enable/disable automatic billing
  
  2. Important Notes
    - When `mois_gratuits_restants` > 0, no invoice is generated that month
    - `prochaine_facture_date` is automatically updated after each billing cycle
    - Subscriptions with `statut='actif'` and `facturation_automatique=true` are processed monthly
    - The interventions_abonnement table tracks hours used per intervention
*/

-- Add new fields to abonnements table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'abonnements' AND column_name = 'mois_gratuits'
  ) THEN
    ALTER TABLE abonnements ADD COLUMN mois_gratuits integer DEFAULT 0;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'abonnements' AND column_name = 'mois_gratuits_restants'
  ) THEN
    ALTER TABLE abonnements ADD COLUMN mois_gratuits_restants integer DEFAULT 0;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'abonnements' AND column_name = 'prochaine_facture_date'
  ) THEN
    ALTER TABLE abonnements ADD COLUMN prochaine_facture_date date DEFAULT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'abonnements' AND column_name = 'derniere_facture_date'
  ) THEN
    ALTER TABLE abonnements ADD COLUMN derniere_facture_date date DEFAULT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'abonnements' AND column_name = 'facturation_automatique'
  ) THEN
    ALTER TABLE abonnements ADD COLUMN facturation_automatique boolean DEFAULT true;
  END IF;
END $$;

-- Initialize prochaine_facture_date for existing active subscriptions
UPDATE abonnements 
SET prochaine_facture_date = date_debut + INTERVAL '1 month'
WHERE statut = 'actif' 
  AND prochaine_facture_date IS NULL
  AND date_debut IS NOT NULL;

-- Set mois_gratuits_restants to mois_gratuits for existing records
UPDATE abonnements 
SET mois_gratuits_restants = mois_gratuits
WHERE mois_gratuits_restants = 0 AND mois_gratuits > 0;
