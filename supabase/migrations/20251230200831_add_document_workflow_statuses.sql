/*
  # Add Document Workflow Statuses

  1. Changes
    - Add CHECK constraints for document statuses
    - Define valid status transitions for each document type
    
  2. Status Workflows
    **Rapports de travail**: brouillon → envoyé → terminé → facturé
    **Devis**: brouillon → envoyé → accepté/refusé → facturé (only if accepté)
    **Factures**: brouillon → envoyée → payée/annulée
    
  3. Security
    - Ensures data integrity with CHECK constraints
    - Prevents invalid status values
*/

-- Add CHECK constraint for rapports_travail statuses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE constraint_name = 'rapports_travail_statut_check'
  ) THEN
    ALTER TABLE rapports_travail 
    ADD CONSTRAINT rapports_travail_statut_check 
    CHECK (statut IN ('brouillon', 'envoyé', 'terminé', 'facturé'));
  END IF;
END $$;

-- Add CHECK constraint for devis statuses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE constraint_name = 'devis_statut_check'
  ) THEN
    ALTER TABLE devis 
    ADD CONSTRAINT devis_statut_check 
    CHECK (statut IN ('brouillon', 'envoyé', 'accepté', 'refusé', 'facturé'));
  END IF;
END $$;

-- Add CHECK constraint for factures statuses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE constraint_name = 'factures_statut_check'
  ) THEN
    ALTER TABLE factures 
    ADD CONSTRAINT factures_statut_check 
    CHECK (statut IN ('brouillon', 'envoyée', 'payée', 'annulée'));
  END IF;
END $$;

-- Add source_type and source_id to factures to track origin
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'factures' AND column_name = 'source_type'
  ) THEN
    ALTER TABLE factures ADD COLUMN source_type text CHECK (source_type IN ('devis', 'rapport', 'manuel'));
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'factures' AND column_name = 'source_id'
  ) THEN
    ALTER TABLE factures ADD COLUMN source_id uuid;
  END IF;
END $$;

-- Update existing records to have valid statuses if they don't
UPDATE rapports_travail SET statut = 'brouillon' 
WHERE statut NOT IN ('brouillon', 'envoyé', 'terminé', 'facturé');

UPDATE devis SET statut = 'brouillon' 
WHERE statut NOT IN ('brouillon', 'envoyé', 'accepté', 'refusé', 'facturé');

UPDATE factures SET statut = 'brouillon' 
WHERE statut NOT IN ('brouillon', 'envoyée', 'payée', 'annulée');