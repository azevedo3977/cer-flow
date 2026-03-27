/*
  # Suppression des interventions et ajout du client direct aux rapports

  1. Modifications de la table rapports_travail
    - Suppression de la colonne `intervention_id` 
    - Ajout de la colonne `client_id` (uuid, foreign key vers clients)
    - Ajout de `numero_rapport` (text) : Numéro unique du rapport/devis
    - Ajout de `email_envoye` (boolean) : Indicateur d'envoi email
    - Ajout de `date_envoi_email` (timestamptz) : Date d'envoi de l'email
    - Ajout de `email_client` (text) : Email du client
    - Ajout de `email_backoffice` (text) : Email du backoffice

  2. Notes importantes
    - Les rapports deviennent des documents autonomes (rapport/devis)
    - L'envoi automatique d'email sera géré par une edge function
*/

-- Supprimer la contrainte de clé étrangère sur intervention_id
ALTER TABLE rapports_travail DROP CONSTRAINT IF EXISTS rapports_travail_intervention_id_fkey;

-- Supprimer la colonne intervention_id
ALTER TABLE rapports_travail DROP COLUMN IF EXISTS intervention_id;

-- Ajouter les nouvelles colonnes
ALTER TABLE rapports_travail ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES clients(id) ON DELETE SET NULL;
ALTER TABLE rapports_travail ADD COLUMN IF NOT EXISTS numero_rapport text;
ALTER TABLE rapports_travail ADD COLUMN IF NOT EXISTS email_envoye boolean DEFAULT false;
ALTER TABLE rapports_travail ADD COLUMN IF NOT EXISTS date_envoi_email timestamptz;
ALTER TABLE rapports_travail ADD COLUMN IF NOT EXISTS email_client text;
ALTER TABLE rapports_travail ADD COLUMN IF NOT EXISTS email_backoffice text DEFAULT 'backoffice@entreprise.ch';

-- Créer un index sur client_id pour améliorer les performances
CREATE INDEX IF NOT EXISTS idx_rapports_travail_client_id ON rapports_travail(client_id);

-- Créer un index sur numero_rapport
CREATE INDEX IF NOT EXISTS idx_rapports_travail_numero ON rapports_travail(numero_rapport);

-- Fonction pour générer automatiquement un numéro de rapport
CREATE OR REPLACE FUNCTION generate_numero_rapport()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.numero_rapport IS NULL THEN
    NEW.numero_rapport := 'RPT-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEXTVAL('rapports_travail_seq')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Créer une séquence pour les numéros de rapport
CREATE SEQUENCE IF NOT EXISTS rapports_travail_seq START 1;

-- Créer le trigger pour la génération automatique du numéro
DROP TRIGGER IF EXISTS trigger_generate_numero_rapport ON rapports_travail;
CREATE TRIGGER trigger_generate_numero_rapport
  BEFORE INSERT ON rapports_travail
  FOR EACH ROW
  EXECUTE FUNCTION generate_numero_rapport();
