/*
  # Ajout des heures de déplacement et facturation horaire

  1. Modifications
    - Ajouter `heures_deplacement` (numeric) : heures de déplacement du technicien
    - Ajouter `tarif_horaire_travail` (numeric) : tarif horaire pour le travail (par défaut 90 CHF)
    - Ajouter `tarif_horaire_deplacement` (numeric) : tarif horaire pour le déplacement (par défaut 60 CHF)
    - Ajouter `montant_total` (numeric) : montant total calculé automatiquement
  
  2. Notes
    - Les tarifs horaires peuvent être modifiés par le technicien
    - Le montant total sera calculé automatiquement dans l'application
    - Les valeurs par défaut sont basées sur les tarifs standards
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rapports_travail' AND column_name = 'heures_deplacement'
  ) THEN
    ALTER TABLE rapports_travail 
    ADD COLUMN heures_deplacement numeric DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rapports_travail' AND column_name = 'tarif_horaire_travail'
  ) THEN
    ALTER TABLE rapports_travail 
    ADD COLUMN tarif_horaire_travail numeric DEFAULT 90;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rapports_travail' AND column_name = 'tarif_horaire_deplacement'
  ) THEN
    ALTER TABLE rapports_travail 
    ADD COLUMN tarif_horaire_deplacement numeric DEFAULT 60;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rapports_travail' AND column_name = 'montant_total'
  ) THEN
    ALTER TABLE rapports_travail 
    ADD COLUMN montant_total numeric DEFAULT 0;
  END IF;
END $$;
