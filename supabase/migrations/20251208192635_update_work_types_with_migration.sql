/*
  # Update Work Types with Data Migration

  ## Summary
  Updates work types in lignes_travail_rapport table with new standardized values.

  ## Changes
  1. Migrate existing data to new values where applicable
  2. Add check constraint with all allowed work types (old and new)

  ## Work Types (New)
  - Brasure
  - Petit matériel (already exists)
  - Matériel
  - Travaux spécifiques
  - Diagnostic (already exists)
  - Réparation (already exists)
  - Changement
  - Soudure spécifique
  - Charge de gaz
  
  ## Work Types (Kept for compatibility)
  - Installation
  - Soudure
  - Entretien
*/

-- Migrate old values to new values where appropriate
UPDATE lignes_travail_rapport
SET type_travail = 'Soudure spécifique'
WHERE type_travail = 'Soudure';

-- Drop existing constraint if exists
ALTER TABLE lignes_travail_rapport DROP CONSTRAINT IF EXISTS lignes_travail_rapport_type_travail_check;

-- Add check constraint with all valid work types (new and existing)
ALTER TABLE lignes_travail_rapport
ADD CONSTRAINT lignes_travail_rapport_type_travail_check
CHECK (type_travail IN (
  'Brasure',
  'Petit matériel',
  'Matériel',
  'Travaux spécifiques',
  'Diagnostic',
  'Réparation',
  'Changement',
  'Soudure spécifique',
  'Charge de gaz',
  'Installation',
  'Entretien'
));