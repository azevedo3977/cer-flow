/*
  # Refonte complète de la table factures

  1. Description
    - Refonte de la table factures pour correspondre à la structure des rapports et devis
    - Permet de gérer les lignes de travail, heures de travail, import depuis rapports/devis/abonnements
    - Ajout de tous les champs nécessaires pour les factures professionnelles

  2. Modifications
    - Supprime et recrée la table factures avec la nouvelle structure
    - Crée la table lignes_travail_facture pour les détails des factures
    - Supprime les anciennes références aux tables interventions et devis qui n'existent plus
    - Ajoute les champs pour heures de travail, tarifs, signatures, etc.
    - Ajoute les références aux rapports, devis (rapports_travail avec type='devis'), et abonnements

  3. Tables modifiées
    - `factures` : structure complète avec tous les champs nécessaires
    - `lignes_travail_facture` : détails des lignes de travail dans les factures

  4. Sécurité
    - Enable RLS sur toutes les nouvelles tables
    - Policies restrictives pour l'accès authentifié uniquement
*/

-- Supprimer l'ancienne table factures si elle existe
DROP TABLE IF EXISTS factures CASCADE;

-- Créer la nouvelle table factures avec structure complète
CREATE TABLE IF NOT EXISTS factures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_facture text UNIQUE NOT NULL,
  
  -- Références
  client_id uuid REFERENCES clients(id) ON DELETE CASCADE,
  rapport_id uuid REFERENCES rapports_travail(id) ON DELETE SET NULL,
  abonnement_id uuid REFERENCES abonnements(id) ON DELETE SET NULL,
  
  -- Dates
  date_emission date NOT NULL,
  date_echeance date NOT NULL,
  date_paiement date,
  
  -- Statut
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'envoyee', 'payee', 'en_retard', 'partiellement_payee', 'annulee')),
  
  -- Heures et tarifs
  heures_travail numeric(10, 2) DEFAULT 0,
  heures_deplacement numeric(10, 2) DEFAULT 0,
  tarif_horaire_travail numeric(10, 2) DEFAULT 0,
  tarif_horaire_deplacement numeric(10, 2) DEFAULT 0,
  
  -- Montants
  montant_ht numeric(10, 2) NOT NULL DEFAULT 0,
  tva numeric(5, 2) NOT NULL DEFAULT 8.1,
  montant_ttc numeric(10, 2) NOT NULL DEFAULT 0,
  montant_total numeric(10, 2) NOT NULL DEFAULT 0,
  montant_paye numeric(10, 2) DEFAULT 0,
  
  -- Description
  description_travaux text,
  notes text,
  conditions_paiement text,
  
  -- Signatures
  signature_client text,
  nom_client_signe text,
  signature_entreprise text,
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Créer la table lignes_travail_facture
CREATE TABLE IF NOT EXISTS lignes_travail_facture (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facture_id uuid NOT NULL REFERENCES factures(id) ON DELETE CASCADE,
  type_travail text NOT NULL,
  designation text NOT NULL,
  quantite numeric(10, 2) NOT NULL DEFAULT 1,
  prix_unitaire numeric(10, 2) NOT NULL,
  montant numeric(10, 2) NOT NULL,
  ordre integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE factures ENABLE ROW LEVEL SECURITY;
ALTER TABLE lignes_travail_facture ENABLE ROW LEVEL SECURITY;

-- Policies pour factures
CREATE POLICY "Allow authenticated users to read factures"
  ON factures FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert factures"
  ON factures FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update factures"
  ON factures FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete factures"
  ON factures FOR DELETE
  TO authenticated
  USING (true);

-- Policies pour lignes_travail_facture
CREATE POLICY "Allow authenticated users to read lignes_travail_facture"
  ON lignes_travail_facture FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert lignes_travail_facture"
  ON lignes_travail_facture FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update lignes_travail_facture"
  ON lignes_travail_facture FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete lignes_travail_facture"
  ON lignes_travail_facture FOR DELETE
  TO authenticated
  USING (true);

-- Indexes pour performance
CREATE INDEX IF NOT EXISTS idx_factures_client_id ON factures(client_id);
CREATE INDEX IF NOT EXISTS idx_factures_rapport_id ON factures(rapport_id);
CREATE INDEX IF NOT EXISTS idx_factures_abonnement_id ON factures(abonnement_id);
CREATE INDEX IF NOT EXISTS idx_factures_date_emission ON factures(date_emission);
CREATE INDEX IF NOT EXISTS idx_factures_statut ON factures(statut);
CREATE INDEX IF NOT EXISTS idx_lignes_travail_facture_facture_id ON lignes_travail_facture(facture_id);