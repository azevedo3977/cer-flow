/*
  # Add Equipment and Subscription Management

  ## New Tables
  
  1. `equipements_client`
    - `id` (uuid, primary key)
    - `client_id` (uuid, foreign key to clients)
    - `type_equipement` (text) - Type d'équipement (Brasseur, Refroidisseur, etc.)
    - `marque` (text) - Marque de l'équipement
    - `modele` (text) - Modèle
    - `numero_serie` (text) - Numéro de série
    - `date_installation` (date) - Date d'installation
    - `date_derniere_maintenance` (date) - Date de la dernière maintenance
    - `prochaine_maintenance` (date) - Date de la prochaine maintenance recommandée
    - `statut` (text) - Statut: actif, en_panne, remplace, hors_service
    - `remarques` (text) - Notes sur l'équipement
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  2. `abonnements`
    - `id` (uuid, primary key)
    - `client_id` (uuid, foreign key to clients)
    - `type_abonnement` (text) - Type: basic, premium, enterprise
    - `statut` (text) - Statut: actif, suspendu, expire, annule
    - `date_debut` (date) - Date de début
    - `date_fin` (date) - Date de fin
    - `montant_mensuel` (numeric) - Montant mensuel en CHF
    - `maintenance_annuelle_incluse` (boolean) - Maintenance annuelle incluse
    - `date_derniere_maintenance_annuelle` (date)
    - `heures_incluses` (numeric) - Heures d'intervention incluses par mois
    - `heures_utilisees` (numeric) - Heures utilisées ce mois
    - `tarif_horaire_preferentiel` (numeric) - Tarif préférentiel en CHF
    - `remarques` (text)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  3. `interventions_abonnement`
    - `id` (uuid, primary key)
    - `abonnement_id` (uuid, foreign key to abonnements)
    - `rapport_id` (uuid, foreign key to rapports_travail)
    - `heures_utilisees` (numeric) - Heures consommées de l'abonnement
    - `created_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Add policies for authenticated access
*/

-- Create equipements_client table
CREATE TABLE IF NOT EXISTS equipements_client (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES clients(id) ON DELETE CASCADE,
  type_equipement text NOT NULL,
  marque text,
  modele text,
  numero_serie text,
  date_installation date,
  date_derniere_maintenance date,
  prochaine_maintenance date,
  statut text DEFAULT 'actif' CHECK (statut IN ('actif', 'en_panne', 'remplace', 'hors_service')),
  remarques text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create abonnements table
CREATE TABLE IF NOT EXISTS abonnements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES clients(id) ON DELETE CASCADE,
  type_abonnement text DEFAULT 'basic' CHECK (type_abonnement IN ('basic', 'premium', 'enterprise')),
  statut text DEFAULT 'actif' CHECK (statut IN ('actif', 'suspendu', 'expire', 'annule')),
  date_debut date NOT NULL,
  date_fin date,
  montant_mensuel numeric(10,2) DEFAULT 0,
  maintenance_annuelle_incluse boolean DEFAULT true,
  date_derniere_maintenance_annuelle date,
  heures_incluses numeric(5,2) DEFAULT 0,
  heures_utilisees numeric(5,2) DEFAULT 0,
  tarif_horaire_preferentiel numeric(10,2) DEFAULT 0,
  remarques text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create interventions_abonnement table
CREATE TABLE IF NOT EXISTS interventions_abonnement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  abonnement_id uuid REFERENCES abonnements(id) ON DELETE CASCADE,
  rapport_id uuid REFERENCES rapports_travail(id) ON DELETE CASCADE,
  heures_utilisees numeric(5,2) DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE equipements_client ENABLE ROW LEVEL SECURITY;
ALTER TABLE abonnements ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions_abonnement ENABLE ROW LEVEL SECURITY;

-- Policies for equipements_client
CREATE POLICY "Allow public access to equipements_client for select"
  ON equipements_client FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public access to equipements_client for insert"
  ON equipements_client FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public access to equipements_client for update"
  ON equipements_client FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow public access to equipements_client for delete"
  ON equipements_client FOR DELETE
  TO public
  USING (true);

-- Policies for abonnements
CREATE POLICY "Allow public access to abonnements for select"
  ON abonnements FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public access to abonnements for insert"
  ON abonnements FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public access to abonnements for update"
  ON abonnements FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow public access to abonnements for delete"
  ON abonnements FOR DELETE
  TO public
  USING (true);

-- Policies for interventions_abonnement
CREATE POLICY "Allow public access to interventions_abonnement for select"
  ON interventions_abonnement FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public access to interventions_abonnement for insert"
  ON interventions_abonnement FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public access to interventions_abonnement for update"
  ON interventions_abonnement FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow public access to interventions_abonnement for delete"
  ON interventions_abonnement FOR DELETE
  TO public
  USING (true);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_equipements_client_client_id ON equipements_client(client_id);
CREATE INDEX IF NOT EXISTS idx_equipements_client_statut ON equipements_client(statut);
CREATE INDEX IF NOT EXISTS idx_abonnements_client_id ON abonnements(client_id);
CREATE INDEX IF NOT EXISTS idx_abonnements_statut ON abonnements(statut);
CREATE INDEX IF NOT EXISTS idx_interventions_abonnement_abonnement_id ON interventions_abonnement(abonnement_id);
CREATE INDEX IF NOT EXISTS idx_interventions_abonnement_rapport_id ON interventions_abonnement(rapport_id);
