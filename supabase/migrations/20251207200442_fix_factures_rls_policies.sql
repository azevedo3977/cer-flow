/*
  # Correction des policies RLS pour la table factures

  1. Description
    - Supprime les anciennes policies restrictives
    - Crée de nouvelles policies plus permissives pour les utilisateurs authentifiés
    - Permet toutes les opérations CRUD pour les utilisateurs authentifiés

  2. Sécurité
    - Policies pour SELECT, INSERT, UPDATE, DELETE
    - Accès complet pour les utilisateurs authentifiés
*/

-- Supprimer les anciennes policies
DROP POLICY IF EXISTS "Allow authenticated users to read factures" ON factures;
DROP POLICY IF EXISTS "Allow authenticated users to insert factures" ON factures;
DROP POLICY IF EXISTS "Allow authenticated users to update factures" ON factures;
DROP POLICY IF EXISTS "Allow authenticated users to delete factures" ON factures;

-- Créer les nouvelles policies
CREATE POLICY "Authenticated users can read all factures"
  ON factures FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert factures"
  ON factures FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update factures"
  ON factures FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete factures"
  ON factures FOR DELETE
  TO authenticated
  USING (true);

-- Supprimer les anciennes policies pour lignes_travail_facture
DROP POLICY IF EXISTS "Allow authenticated users to read lignes_travail_facture" ON lignes_travail_facture;
DROP POLICY IF EXISTS "Allow authenticated users to insert lignes_travail_facture" ON lignes_travail_facture;
DROP POLICY IF EXISTS "Allow authenticated users to update lignes_travail_facture" ON lignes_travail_facture;
DROP POLICY IF EXISTS "Allow authenticated users to delete lignes_travail_facture" ON lignes_travail_facture;

-- Créer les nouvelles policies pour lignes_travail_facture
CREATE POLICY "Authenticated users can read all lignes_travail_facture"
  ON lignes_travail_facture FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert lignes_travail_facture"
  ON lignes_travail_facture FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update lignes_travail_facture"
  ON lignes_travail_facture FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete lignes_travail_facture"
  ON lignes_travail_facture FOR DELETE
  TO authenticated
  USING (true);