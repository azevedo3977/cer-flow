/*
  # Create machines inventory and maintenance tracking system

  1. New Tables
    - `machines_client`
      - `id` (uuid, primary key)
      - `client_id` (uuid, foreign key to clients)
      - `type_machine` (text) - Type of machine (e.g., "Pompe à chaleur", "Chaudière")
      - `marque` (text) - Brand
      - `modele` (text) - Model
      - `numero_serie` (text) - Serial number
      - `annee_fabrication` (integer) - Year of manufacture
      - `date_installation` (date) - Installation date
      - `emplacement` (text) - Location within client's premises
      - `remarques` (text) - Additional notes about the machine
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `maintenances_machine`
      - `id` (uuid, primary key)
      - `machine_id` (uuid, foreign key to machines_client)
      - `type_maintenance` (text) - Type: "Préventive", "Corrective", "Urgente"
      - `statut` (text) - Status: "Planifiée", "En cours", "Terminée", "Annulée"
      - `date_prevue` (date) - Planned date
      - `date_realisee` (date) - Actual completion date
      - `technicien` (text) - Technician name
      - `description_travaux` (text) - Work description
      - `pieces_remplacees` (text) - Replaced parts
      - `cout_total` (decimal) - Total cost
      - `prochaine_maintenance` (date) - Next scheduled maintenance
      - `remarques` (text) - Additional notes
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Add policies for authenticated users

  3. Indexes
    - Add index on client_id for machines_client
    - Add index on machine_id for maintenances_machine
*/

-- Create machines_client table
CREATE TABLE IF NOT EXISTS machines_client (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES clients(id) ON DELETE CASCADE,
  type_machine text NOT NULL,
  marque text DEFAULT '',
  modele text DEFAULT '',
  numero_serie text DEFAULT '',
  annee_fabrication integer,
  date_installation date,
  emplacement text DEFAULT '',
  remarques text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create maintenances_machine table
CREATE TABLE IF NOT EXISTS maintenances_machine (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id uuid REFERENCES machines_client(id) ON DELETE CASCADE,
  type_maintenance text DEFAULT 'Préventive',
  statut text DEFAULT 'Planifiée',
  date_prevue date,
  date_realisee date,
  technicien text DEFAULT '',
  description_travaux text DEFAULT '',
  pieces_remplacees text DEFAULT '',
  cout_total decimal(10,2) DEFAULT 0,
  prochaine_maintenance date,
  remarques text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE machines_client ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenances_machine ENABLE ROW LEVEL SECURITY;

-- Create policies for machines_client
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'machines_client' AND policyname = 'Users can view all machines'
  ) THEN
    CREATE POLICY "Users can view all machines"
      ON machines_client FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'machines_client' AND policyname = 'Users can insert machines'
  ) THEN
    CREATE POLICY "Users can insert machines"
      ON machines_client FOR INSERT
      TO authenticated
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'machines_client' AND policyname = 'Users can update machines'
  ) THEN
    CREATE POLICY "Users can update machines"
      ON machines_client FOR UPDATE
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'machines_client' AND policyname = 'Users can delete machines'
  ) THEN
    CREATE POLICY "Users can delete machines"
      ON machines_client FOR DELETE
      TO authenticated
      USING (true);
  END IF;
END $$;

-- Create policies for maintenances_machine
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'maintenances_machine' AND policyname = 'Users can view all maintenances'
  ) THEN
    CREATE POLICY "Users can view all maintenances"
      ON maintenances_machine FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'maintenances_machine' AND policyname = 'Users can insert maintenances'
  ) THEN
    CREATE POLICY "Users can insert maintenances"
      ON maintenances_machine FOR INSERT
      TO authenticated
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'maintenances_machine' AND policyname = 'Users can update maintenances'
  ) THEN
    CREATE POLICY "Users can update maintenances"
      ON maintenances_machine FOR UPDATE
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'maintenances_machine' AND policyname = 'Users can delete maintenances'
  ) THEN
    CREATE POLICY "Users can delete maintenances"
      ON maintenances_machine FOR DELETE
      TO authenticated
      USING (true);
  END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_machines_client_client_id ON machines_client(client_id);
CREATE INDEX IF NOT EXISTS idx_maintenances_machine_machine_id ON maintenances_machine(machine_id);
CREATE INDEX IF NOT EXISTS idx_maintenances_machine_date_prevue ON maintenances_machine(date_prevue);
CREATE INDEX IF NOT EXISTS idx_maintenances_machine_statut ON maintenances_machine(statut);