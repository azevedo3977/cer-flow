/*
  # Revert Status Values - Remove Accents

  1. Changes
    - Remove CHECK constraints temporarily
    - Convert status values back to non-accented versions
    - Re-add CHECK constraints with correct values
    
  2. Status Conversions
    **Rapports de travail**:
      - envoyé → envoye
      - terminé → termine
      - accepté → accepte
      - refusé → refuse
      - facturé → facture
    
    **Factures**:
      - envoyée → envoyee
      - payée → payee
      - annulée → annulee
*/

-- Remove existing CHECK constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE constraint_name = 'rapports_travail_statut_check'
  ) THEN
    ALTER TABLE rapports_travail DROP CONSTRAINT rapports_travail_statut_check;
  END IF;
  
  IF EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE constraint_name = 'factures_statut_check'
  ) THEN
    ALTER TABLE factures DROP CONSTRAINT factures_statut_check;
  END IF;
END $$;

-- Convert rapports_travail statuses back to non-accented
UPDATE rapports_travail SET statut = 'envoye' WHERE statut = 'envoyé';
UPDATE rapports_travail SET statut = 'termine' WHERE statut = 'terminé';
UPDATE rapports_travail SET statut = 'accepte' WHERE statut = 'accepté';
UPDATE rapports_travail SET statut = 'refuse' WHERE statut = 'refusé';
UPDATE rapports_travail SET statut = 'facture' WHERE statut = 'facturé';

-- Convert factures statuses back to non-accented
UPDATE factures SET statut = 'envoyee' WHERE statut = 'envoyée';
UPDATE factures SET statut = 'payee' WHERE statut = 'payée';
UPDATE factures SET statut = 'annulee' WHERE statut = 'annulée';

-- Re-add CHECK constraints with non-accented values
ALTER TABLE rapports_travail 
ADD CONSTRAINT rapports_travail_statut_check 
CHECK (statut IN ('brouillon', 'envoye', 'termine', 'accepte', 'refuse', 'facture'));

ALTER TABLE factures 
ADD CONSTRAINT factures_statut_check 
CHECK (statut IN ('brouillon', 'envoyee', 'payee', 'annulee', 'en_retard', 'partiellement_payee'));