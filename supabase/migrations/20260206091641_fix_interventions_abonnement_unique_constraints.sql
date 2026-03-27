/*
  # Ajout de contraintes uniques sur interventions_abonnement

  1. Changements
    - Ajoute une contrainte UNIQUE sur `rapport_id` pour permettre les upserts depuis les rapports
    - Ajoute une contrainte UNIQUE sur `facture_id` pour permettre les upserts depuis les factures

  2. Contexte
    - Les upserts avec `onConflict: 'rapport_id'` et `onConflict: 'facture_id'` echouaient
      car aucune contrainte unique n'existait sur ces colonnes
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'interventions_abonnement_rapport_id_unique'
  ) THEN
    ALTER TABLE interventions_abonnement
      ADD CONSTRAINT interventions_abonnement_rapport_id_unique UNIQUE (rapport_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'interventions_abonnement_facture_id_unique'
  ) THEN
    ALTER TABLE interventions_abonnement
      ADD CONSTRAINT interventions_abonnement_facture_id_unique UNIQUE (facture_id);
  END IF;
END $$;
