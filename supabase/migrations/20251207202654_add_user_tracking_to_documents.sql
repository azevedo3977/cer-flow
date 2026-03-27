/*
  # Ajout du suivi des modifications utilisateur

  1. Description
    - Ajoute des champs pour suivre qui crée et modifie les factures et rapports
    - Crée une table de profils utilisateurs pour stocker les noms
    - Ajoute des colonnes created_by, updated_by et timestamp de modification

  2. Tables modifiées
    - factures : ajout de created_by, updated_by, created_at, updated_at
    - rapports_travail : ajout de created_by, updated_by, created_at, updated_at
    
  3. Nouvelle table
    - profiles : id (uuid), email (text), full_name (text), role (text)

  4. Sécurité
    - RLS activé sur profiles
    - Politiques pour utilisateurs authentifiés
*/

-- Créer la table des profils utilisateurs
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role text DEFAULT 'technicien',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Ajouter les colonnes de suivi aux factures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE factures ADD COLUMN created_by uuid REFERENCES auth.users(id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'updated_by'
  ) THEN
    ALTER TABLE factures ADD COLUMN updated_by uuid REFERENCES auth.users(id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'created_at'
  ) THEN
    ALTER TABLE factures ADD COLUMN created_at timestamptz DEFAULT now();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'factures' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE factures ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Ajouter les colonnes de suivi aux rapports de travail
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN created_by uuid REFERENCES auth.users(id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'updated_by'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN updated_by uuid REFERENCES auth.users(id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'created_at'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN created_at timestamptz DEFAULT now();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rapports_travail' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE rapports_travail ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Fonction pour mettre à jour automatiquement updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour factures
DROP TRIGGER IF EXISTS update_factures_updated_at ON factures;
CREATE TRIGGER update_factures_updated_at
  BEFORE UPDATE ON factures
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger pour rapports_travail
DROP TRIGGER IF EXISTS update_rapports_updated_at ON rapports_travail;
CREATE TRIGGER update_rapports_updated_at
  BEFORE UPDATE ON rapports_travail
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();