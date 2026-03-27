/*
  # Leads and Contact History Management

  1. New Tables
    - `leads`
      - `id` (uuid, primary key)
      - `nom` (text) - Lead name
      - `entreprise` (text) - Company name
      - `email` (text) - Email address
      - `telephone` (text) - Phone number
      - `adresse` (text) - Address
      - `ville` (text) - City
      - `code_postal` (text) - Postal code
      - `pays` (text) - Country
      - `statut` (text) - Status: nouveau, contacte, qualifie, negocie, gagne, perdu
      - `source` (text) - Lead source
      - `notes` (text) - General notes
      - `date_prochain_rappel` (date) - Next follow-up date
      - `potentiel_ca` (numeric) - Potential revenue
      - `devise` (text) - Currency for potential revenue
      - `converti_client_id` (uuid) - Reference to client if converted
      - `created_at` (timestamptz) - Creation timestamp
      - `created_by` (uuid) - User who created the lead
      - `updated_at` (timestamptz) - Last update timestamp
    
    - `historique_contacts`
      - `id` (uuid, primary key)
      - `lead_id` (uuid) - Reference to lead
      - `type_contact` (text) - Contact type: appel, email, visite, reunion
      - `date_contact` (timestamptz) - Contact date
      - `notes` (text) - Contact notes
      - `resultat` (text) - Contact outcome
      - `created_by` (uuid) - User who logged the contact
      - `created_at` (timestamptz) - Creation timestamp

  2. Security
    - Enable RLS on both tables
    - Authenticated users can read all leads
    - Authenticated users can create leads
    - Authenticated users can update leads
    - Authenticated users can delete leads
    - Authenticated users can manage contact history

  3. Indexes
    - Index on lead statut for filtering
    - Index on date_prochain_rappel for reminders
    - Index on lead_id in historique_contacts for fast lookups
*/

-- Create leads table
CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  entreprise text,
  email text,
  telephone text,
  adresse text,
  ville text,
  code_postal text,
  pays text DEFAULT 'France',
  statut text DEFAULT 'nouveau' NOT NULL,
  source text,
  notes text,
  date_prochain_rappel date,
  potentiel_ca numeric(10,2),
  devise text DEFAULT 'EUR',
  converti_client_id uuid REFERENCES clients(id),
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_at timestamptz DEFAULT now()
);

-- Create contact history table
CREATE TABLE IF NOT EXISTS historique_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE NOT NULL,
  type_contact text NOT NULL,
  date_contact timestamptz DEFAULT now(),
  notes text,
  resultat text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE historique_contacts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for leads
CREATE POLICY "Authenticated users can view all leads"
  ON leads FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create leads"
  ON leads FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update leads"
  ON leads FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete leads"
  ON leads FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for historique_contacts
CREATE POLICY "Authenticated users can view all contact history"
  ON historique_contacts FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create contact history"
  ON historique_contacts FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update contact history"
  ON historique_contacts FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete contact history"
  ON historique_contacts FOR DELETE
  TO authenticated
  USING (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_statut ON leads(statut);
CREATE INDEX IF NOT EXISTS idx_leads_date_rappel ON leads(date_prochain_rappel);
CREATE INDEX IF NOT EXISTS idx_historique_lead_id ON historique_contacts(lead_id);
CREATE INDEX IF NOT EXISTS idx_historique_date ON historique_contacts(date_contact);