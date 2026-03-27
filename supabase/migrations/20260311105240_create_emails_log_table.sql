/*
  # Create emails_log table for tracking sent emails

  1. New Tables
    - `emails_log`
      - `id` (uuid, primary key)
      - `document_type` (text) - type of document: facture, devis, rapport, rappel_1, rappel_2
      - `document_id` (uuid) - reference to the source document
      - `document_numero` (text) - document number for quick reference
      - `destinataire_email` (text) - recipient email address
      - `destinataire_nom` (text) - recipient name
      - `expediteur_email` (text) - sender email, defaults to info@certecservice.ch
      - `sujet` (text) - email subject
      - `statut` (text) - status: envoye, echec, en_cours
      - `erreur` (text, nullable) - error message if sending failed
      - `created_at` (timestamptz) - when the email was sent
      - `created_by` (uuid) - reference to auth.users who triggered the send

  2. Security
    - Enable RLS on `emails_log` table
    - Add policy for authenticated users to read all email logs
    - Add policy for authenticated users to insert email logs

  3. Indexes
    - Index on document_id for quick lookups
    - Index on created_at for chronological queries
*/

CREATE TABLE IF NOT EXISTS emails_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type text NOT NULL,
  document_id uuid NOT NULL,
  document_numero text NOT NULL DEFAULT '',
  destinataire_email text NOT NULL,
  destinataire_nom text NOT NULL DEFAULT '',
  expediteur_email text NOT NULL DEFAULT 'info@certecservice.ch',
  sujet text NOT NULL DEFAULT '',
  statut text NOT NULL DEFAULT 'en_cours',
  erreur text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

ALTER TABLE emails_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read email logs"
  ON emails_log
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can insert email logs"
  ON emails_log
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Authenticated users can update own email logs"
  ON emails_log
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

CREATE INDEX IF NOT EXISTS idx_emails_log_document_id ON emails_log(document_id);
CREATE INDEX IF NOT EXISTS idx_emails_log_created_at ON emails_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emails_log_created_by ON emails_log(created_by);
