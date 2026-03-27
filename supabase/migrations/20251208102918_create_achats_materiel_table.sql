/*
  # Create material purchases tracking table

  ## Summary
  This migration creates a comprehensive system for tracking material purchases and linking them to client invoices.

  ## 1. New Tables
    - `achats_materiel`
      - `id` (uuid, primary key) - Unique identifier
      - `facture_id` (uuid, nullable) - Link to associated client invoice
      - `client_id` (uuid, nullable) - Link to client for whom material was purchased
      - `date_achat` (date) - Purchase date
      - `fournisseur` (text) - Supplier name
      - `designation` (text) - Material description
      - `reference` (text, nullable) - Product reference/SKU
      - `quantite` (numeric) - Quantity purchased
      - `prix_unitaire` (numeric) - Unit price
      - `montant_total` (numeric) - Total amount
      - `numero_facture_fournisseur` (text, nullable) - Supplier invoice number
      - `categorie` (text) - Material category
      - `notes` (text, nullable) - Additional notes
      - `created_by` (uuid, nullable) - User who created the record
      - `updated_by` (uuid, nullable) - User who last updated the record
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  ## 2. Security
    - Enable RLS on `achats_materiel` table
    - Add policies for authenticated users to manage their material purchases

  ## 3. Important Notes
    - Material purchases can be linked to specific client invoices for cost tracking
    - Supports tracking purchases across different suppliers
    - Maintains audit trail with created_by and updated_by fields
*/

-- Create achats_materiel table
CREATE TABLE IF NOT EXISTS achats_materiel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facture_id uuid REFERENCES factures(id) ON DELETE SET NULL,
  client_id uuid REFERENCES clients(id) ON DELETE SET NULL,
  date_achat date NOT NULL DEFAULT CURRENT_DATE,
  fournisseur text NOT NULL,
  designation text NOT NULL,
  reference text,
  quantite numeric NOT NULL DEFAULT 1,
  prix_unitaire numeric NOT NULL DEFAULT 0,
  montant_total numeric NOT NULL DEFAULT 0,
  numero_facture_fournisseur text,
  categorie text NOT NULL DEFAULT 'Autre',
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE achats_materiel ENABLE ROW LEVEL SECURITY;

-- Create policies for achats_materiel
CREATE POLICY "Authenticated users can view material purchases"
  ON achats_materiel FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert material purchases"
  ON achats_materiel FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update material purchases"
  ON achats_materiel FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete material purchases"
  ON achats_materiel FOR DELETE
  TO authenticated
  USING (true);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_achats_materiel_facture_id ON achats_materiel(facture_id);
CREATE INDEX IF NOT EXISTS idx_achats_materiel_client_id ON achats_materiel(client_id);
CREATE INDEX IF NOT EXISTS idx_achats_materiel_date_achat ON achats_materiel(date_achat);
CREATE INDEX IF NOT EXISTS idx_achats_materiel_created_by ON achats_materiel(created_by);