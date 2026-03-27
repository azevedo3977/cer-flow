/*
  # Add public access policies to rapports_travail and lignes_travail_rapport

  1. Security Changes
    - Drop existing authenticated-only policies
    - Add public access policies for rapports_travail table
    - Add public access policies for lignes_travail_rapport table
  
  2. Notes
    - These policies allow public access since the application doesn't use authentication
    - In a production environment, these should be restricted to authenticated users
*/

-- Drop existing policies on rapports_travail
DROP POLICY IF EXISTS "Allow all for authenticated users" ON rapports_travail;
DROP POLICY IF EXISTS "Allow all for rapports_travail" ON rapports_travail;

-- Create public access policies for rapports_travail
CREATE POLICY "Allow public read access to rapports_travail"
  ON rapports_travail
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public insert access to rapports_travail"
  ON rapports_travail
  FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public update access to rapports_travail"
  ON rapports_travail
  FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow public delete access to rapports_travail"
  ON rapports_travail
  FOR DELETE
  TO public
  USING (true);

-- Drop existing policies on lignes_travail_rapport if any
DROP POLICY IF EXISTS "Allow all for authenticated users" ON lignes_travail_rapport;
DROP POLICY IF EXISTS "Allow all for lignes_travail_rapport" ON lignes_travail_rapport;

-- Create public access policies for lignes_travail_rapport
CREATE POLICY "Allow public read access to lignes_travail_rapport"
  ON lignes_travail_rapport
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public insert access to lignes_travail_rapport"
  ON lignes_travail_rapport
  FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public update access to lignes_travail_rapport"
  ON lignes_travail_rapport
  FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow public delete access to lignes_travail_rapport"
  ON lignes_travail_rapport
  FOR DELETE
  TO public
  USING (true);
