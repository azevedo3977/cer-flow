/*
  # Fix Status Values - Convert to Accented Versions

  1. Changes
    - Remove CHECK constraints temporarily
    - Convert old status values (without accents) to new ones (with accents)
    - Re-add CHECK constraints with correct values
    
  2. Status Conversions
    **Rapports de travail**:
      - envoye → envoyé
      - termine → terminé
      - accepte → accepté
      - refuse → refusé
      - expire → refusé
    
    **Factures**:
      - envoyee → envoyée
      - payee → payée
      - annulee → annulée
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
    WHERE constraint_name = 'devis_statut_check'
  ) THEN
    ALTER TABLE devis DROP CONSTRAINT devis_statut_check;
  END IF;
  
  IF EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE constraint_name = 'factures_statut_check'
  ) THEN
    ALTER TABLE factures DROP CONSTRAINT factures_statut_check;
  END IF;
END $$;

-- Convert rapports_travail statuses
UPDATE rapports_travail SET statut = 'envoyé' WHERE statut = 'envoye';
UPDATE rapports_travail SET statut = 'terminé' WHERE statut = 'termine';
UPDATE rapports_travail SET statut = 'accepté' WHERE statut = 'accepte';
UPDATE rapports_travail SET statut = 'refusé' WHERE statut = 'refuse' OR statut = 'expire';

-- Convert factures statuses
UPDATE factures SET statut = 'envoyée' WHERE statut = 'envoyee';
UPDATE factures SET statut = 'payée' WHERE statut = 'payee';
UPDATE factures SET statut = 'annulée' WHERE statut = 'annulee';

-- Re-add CHECK constraints with correct values
ALTER TABLE rapports_travail 
ADD CONSTRAINT rapports_travail_statut_check 
CHECK (statut IN ('brouillon', 'envoyé', 'terminé', 'accepté', 'refusé', 'facturé'));

ALTER TABLE factures 
ADD CONSTRAINT factures_statut_check 
CHECK (statut IN ('brouillon', 'envoyée', 'payée', 'annulée'));