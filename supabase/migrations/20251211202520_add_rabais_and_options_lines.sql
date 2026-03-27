/*
  # Ajout du systeme de rabais et lignes d'options

  1. Modifications sur rapports_travail
    - `rabais_type` (text) - Type de rabais: 'pourcentage' ou 'montant'
    - `rabais_valeur` (numeric) - Valeur du rabais (% ou CHF)
    - `rabais_description` (text) - Description du rabais

  2. Modifications sur factures
    - `rabais_type` (text) - Type de rabais: 'pourcentage' ou 'montant'
    - `rabais_valeur` (numeric) - Valeur du rabais (% ou CHF)
    - `rabais_description` (text) - Description du rabais

  3. Nouvelle table: lignes_options_rapport
    - Table pour stocker les options/alternatives de materiel
    - Liee aux rapports_travail
    - Permet de proposer plusieurs options au client

  4. Nouvelle table: lignes_options_facture
    - Table pour stocker les options sur les factures
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'rabais_type'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN rabais_type text DEFAULT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'rabais_valeur'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN rabais_valeur numeric DEFAULT 0;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'rabais_description'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN rabais_description text DEFAULT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'rabais_type'
  ) THEN
    ALTER TABLE factures ADD COLUMN rabais_type text DEFAULT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'rabais_valeur'
  ) THEN
    ALTER TABLE factures ADD COLUMN rabais_valeur numeric DEFAULT 0;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'rabais_description'
  ) THEN
    ALTER TABLE factures ADD COLUMN rabais_description text DEFAULT NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS lignes_options_rapport (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rapport_id uuid REFERENCES rapports_travail(id) ON DELETE CASCADE NOT NULL,
  titre_option text NOT NULL,
  designation text NOT NULL,
  quantite numeric DEFAULT 1,
  prix_unitaire numeric DEFAULT 0,
  montant numeric DEFAULT 0,
  ordre integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE lignes_options_rapport ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_rapport' AND policyname = 'Authenticated users can read options rapport'
  ) THEN
    CREATE POLICY "Authenticated users can read options rapport"
      ON lignes_options_rapport FOR SELECT TO authenticated
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_rapport' AND policyname = 'Authenticated users can insert options rapport'
  ) THEN
    CREATE POLICY "Authenticated users can insert options rapport"
      ON lignes_options_rapport FOR INSERT TO authenticated
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_rapport' AND policyname = 'Authenticated users can update options rapport'
  ) THEN
    CREATE POLICY "Authenticated users can update options rapport"
      ON lignes_options_rapport FOR UPDATE TO authenticated
      USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_rapport' AND policyname = 'Authenticated users can delete options rapport'
  ) THEN
    CREATE POLICY "Authenticated users can delete options rapport"
      ON lignes_options_rapport FOR DELETE TO authenticated
      USING (true);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS lignes_options_facture (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facture_id uuid REFERENCES factures(id) ON DELETE CASCADE NOT NULL,
  titre_option text NOT NULL,
  designation text NOT NULL,
  quantite numeric DEFAULT 1,
  prix_unitaire numeric DEFAULT 0,
  montant numeric DEFAULT 0,
  ordre integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE lignes_options_facture ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_facture' AND policyname = 'Authenticated users can read options facture'
  ) THEN
    CREATE POLICY "Authenticated users can read options facture"
      ON lignes_options_facture FOR SELECT TO authenticated
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_facture' AND policyname = 'Authenticated users can insert options facture'
  ) THEN
    CREATE POLICY "Authenticated users can insert options facture"
      ON lignes_options_facture FOR INSERT TO authenticated
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_facture' AND policyname = 'Authenticated users can update options facture'
  ) THEN
    CREATE POLICY "Authenticated users can update options facture"
      ON lignes_options_facture FOR UPDATE TO authenticated
      USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'lignes_options_facture' AND policyname = 'Authenticated users can delete options facture'
  ) THEN
    CREATE POLICY "Authenticated users can delete options facture"
      ON lignes_options_facture FOR DELETE TO authenticated
      USING (true);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_lignes_options_rapport_rapport_id ON lignes_options_rapport(rapport_id);
CREATE INDEX IF NOT EXISTS idx_lignes_options_facture_facture_id ON lignes_options_facture(facture_id);
