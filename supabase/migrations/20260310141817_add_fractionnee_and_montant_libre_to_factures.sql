/*
  # Add split invoice tracking fields

  1. Modified Tables
    - `factures`
      - `est_fractionnee` (boolean, default false) - marks parent invoices that have been split into installments
      - `montant_acompte_libre` (numeric, nullable) - allows free-form CHF amount for installments instead of percentage only

  2. Important Notes
    - `est_fractionnee` is set to true automatically when a first installment is created on a parent invoice
    - This flag is used to exclude parent invoices from financial totals (to avoid double-counting)
    - The parent invoice remains visible in the Kanban as a reference but is grayed out
    - `montant_acompte_libre` stores the exact CHF amount when user chooses free amount mode
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'est_fractionnee'
  ) THEN
    ALTER TABLE factures ADD COLUMN est_fractionnee boolean DEFAULT false;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'montant_acompte_libre'
  ) THEN
    ALTER TABLE factures ADD COLUMN montant_acompte_libre numeric;
  END IF;
END $$;

UPDATE factures
SET est_fractionnee = true
WHERE id IN (
  SELECT DISTINCT facture_parent_id
  FROM factures
  WHERE facture_parent_id IS NOT NULL
    AND (est_acompte = true OR est_facture_solde = true)
)
AND (est_fractionnee IS NULL OR est_fractionnee = false);