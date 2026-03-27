/*
  # Create invoice history/audit table

  1. New Tables
    - `historique_factures`
      - `id` (uuid, primary key) - unique identifier
      - `facture_id` (uuid, references factures) - the parent invoice this action relates to
      - `action` (text) - type of action: 'creation_acompte', 'creation_solde', 'defaire_fractionnement'
      - `details` (jsonb) - contextual data (child invoice numbers, amounts, percentages, etc.)
      - `created_at` (timestamptz) - when the action occurred
      - `created_by` (uuid, references auth.users) - who performed the action

  2. Security
    - Enable RLS on `historique_factures` table
    - Add policy for authenticated users to read history entries
    - Add policy for authenticated users to insert history entries

  3. Important Notes
    - This table serves as an audit log for invoice splitting (fractionnement) and unsplitting operations
    - The `details` JSONB column stores snapshots of child invoices before deletion
    - Data is insert-only by design (no update/delete policies for audit integrity)
*/

CREATE TABLE IF NOT EXISTS historique_factures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facture_id uuid NOT NULL REFERENCES factures(id) ON DELETE CASCADE,
  action text NOT NULL,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

ALTER TABLE historique_factures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read invoice history"
  ON historique_factures
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can insert invoice history"
  ON historique_factures
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE INDEX IF NOT EXISTS idx_historique_factures_facture_id ON historique_factures(facture_id);
CREATE INDEX IF NOT EXISTS idx_historique_factures_created_at ON historique_factures(created_at DESC);
