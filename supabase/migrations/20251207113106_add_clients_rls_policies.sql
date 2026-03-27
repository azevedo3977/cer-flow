/*
  # Add RLS Policies for clients table

  1. Security Changes
    - Add policy for public SELECT access on clients table
    - Add policy for public INSERT access on clients table
    - Add policy for public UPDATE access on clients table
    - Add policy for public DELETE access on clients table
  
  2. Notes
    - These policies allow public access since the application doesn't use authentication
    - In a production environment, these should be restricted to authenticated users
*/

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow public read access to clients" ON clients;
DROP POLICY IF EXISTS "Allow public insert access to clients" ON clients;
DROP POLICY IF EXISTS "Allow public update access to clients" ON clients;
DROP POLICY IF EXISTS "Allow public delete access to clients" ON clients;

-- Create policies for public access
CREATE POLICY "Allow public read access to clients"
  ON clients
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public insert access to clients"
  ON clients
  FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public update access to clients"
  ON clients
  FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow public delete access to clients"
  ON clients
  FOR DELETE
  TO public
  USING (true);
