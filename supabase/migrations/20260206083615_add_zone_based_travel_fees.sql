/*
  # Mise en place du système de déplacement par zone

  1. Changements
    - Remplace le système heures_deplacement/tarif_horaire_deplacement par un système de zones basé sur la distance
    - Ajoute le champ `distance_km` pour stocker la distance en kilomètres
    - Ajoute le champ `frais_deplacement` pour stocker le montant calculé automatiquement
    - Supprime les anciens champs `heures_deplacement` et `tarif_horaire_deplacement`

  2. Configuration des zones
    - Zone 1 (0-10 km) : 20 CHF
    - Zone 2 (11-25 km) : 35 CHF
    - Zone 3 (26-50 km) : 50 CHF
    - Au-delà de 50 km : 50 CHF + 2 CHF par km supplémentaire

  3. Fonction de calcul
    - Crée une fonction `calculate_frais_deplacement` qui calcule automatiquement les frais selon la distance
    - Cette fonction peut être appelée depuis l'application

  4. Sécurité
    - Les politiques RLS existantes restent en place
*/

-- Fonction pour calculer les frais de déplacement selon la zone
CREATE OR REPLACE FUNCTION calculate_frais_deplacement(distance numeric)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF distance IS NULL OR distance <= 0 THEN
    RETURN 0;
  ELSIF distance <= 10 THEN
    RETURN 20;
  ELSIF distance <= 25 THEN
    RETURN 35;
  ELSIF distance <= 50 THEN
    RETURN 50;
  ELSE
    -- 50 CHF pour les 50 premiers km + 2 CHF par km supplémentaire
    RETURN 50 + ((distance - 50) * 2);
  END IF;
END;
$$;

-- Modification de la table rapports_travail
DO $$
BEGIN
  -- Ajouter distance_km si elle n'existe pas
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'distance_km'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN distance_km numeric(10, 2) DEFAULT 0;
  END IF;

  -- Ajouter frais_deplacement si elle n'existe pas
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'frais_deplacement'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN frais_deplacement numeric(10, 2) DEFAULT 0;
  END IF;

  -- Supprimer heures_deplacement si elle existe
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'heures_deplacement'
  ) THEN
    ALTER TABLE rapports_travail DROP COLUMN heures_deplacement;
  END IF;

  -- Supprimer tarif_horaire_deplacement si elle existe
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'tarif_horaire_deplacement'
  ) THEN
    ALTER TABLE rapports_travail DROP COLUMN tarif_horaire_deplacement;
  END IF;
END $$;

-- Modification de la table factures
DO $$
BEGIN
  -- Ajouter distance_km si elle n'existe pas
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'distance_km'
  ) THEN
    ALTER TABLE factures ADD COLUMN distance_km numeric(10, 2) DEFAULT 0;
  END IF;

  -- Ajouter frais_deplacement si elle n'existe pas
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'frais_deplacement'
  ) THEN
    ALTER TABLE factures ADD COLUMN frais_deplacement numeric(10, 2) DEFAULT 0;
  END IF;

  -- Supprimer heures_deplacement si elle existe
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'heures_deplacement'
  ) THEN
    ALTER TABLE factures DROP COLUMN heures_deplacement;
  END IF;

  -- Supprimer tarif_horaire_deplacement si elle existe
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'tarif_horaire_deplacement'
  ) THEN
    ALTER TABLE factures DROP COLUMN tarif_horaire_deplacement;
  END IF;
END $$;

-- Créer une table de configuration pour les zones (optionnel, pour faciliter les modifications futures)
CREATE TABLE IF NOT EXISTS zones_deplacement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_name text NOT NULL,
  distance_min numeric(10, 2) NOT NULL,
  distance_max numeric(10, 2),
  tarif_fixe numeric(10, 2),
  tarif_par_km numeric(10, 2),
  ordre integer NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Insérer les zones configurées
INSERT INTO zones_deplacement (zone_name, distance_min, distance_max, tarif_fixe, tarif_par_km, ordre)
VALUES
  ('Zone 1 (0-10 km)', 0, 10, 20, NULL, 1),
  ('Zone 2 (11-25 km)', 11, 25, 35, NULL, 2),
  ('Zone 3 (26-50 km)', 26, 50, 50, NULL, 3),
  ('Au-delà de 50 km', 51, NULL, 50, 2, 4)
ON CONFLICT DO NOTHING;

-- RLS pour zones_deplacement (lecture publique pour tous les utilisateurs authentifiés)
ALTER TABLE zones_deplacement ENABLE ROW LEVEL SECURITY;

-- Créer les policies pour zones_deplacement
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'zones_deplacement' AND policyname = 'Authenticated users can view zones'
  ) THEN
    CREATE POLICY "Authenticated users can view zones"
      ON zones_deplacement
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'zones_deplacement' AND policyname = 'Only admins can modify zones'
  ) THEN
    CREATE POLICY "Only admins can modify zones"
      ON zones_deplacement
      FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM auth.users
          WHERE auth.uid() = id
          AND raw_app_meta_data->>'role' = 'admin'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM auth.users
          WHERE auth.uid() = id
          AND raw_app_meta_data->>'role' = 'admin'
        )
      );
  END IF;
END $$;
