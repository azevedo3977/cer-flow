/*
  # Add missing foreign key indexes and drop unused indexes

  1. New Indexes
    - `achats_materiel`: indexes on `created_by`, `updated_by`
    - `commandes_pieces`: index on `technicien_id`
    - `devis`: indexes on `client_id`, `intervention_id`
    - `factures`: indexes on `created_by`, `updated_by`
    - `interventions`: indexes on `client_id`, `equipement_id`, `technicien_id`
    - `interventions_abonnement`: index on `abonnement_id`
    - `lignes_commande_pieces`: indexes on `commande_id`, `piece_id`
    - `lignes_travail_rapport`: index on `rapport_id`
    - `maintenances_machine`: index on `machine_id`
    - `rapports_travail`: indexes on `created_by`, `technicien_id`, `updated_by`

  2. Dropped Indexes (unused)
    - `idx_historique_contacts_created_by`
    - `idx_leads_converti_client_id`
    - `idx_leads_created_by`

  3. Notes
    - All new indexes use IF NOT EXISTS to be idempotent
    - Unused indexes are dropped to reduce write overhead
*/

-- achats_materiel
CREATE INDEX IF NOT EXISTS idx_achats_materiel_created_by ON achats_materiel(created_by);
CREATE INDEX IF NOT EXISTS idx_achats_materiel_updated_by ON achats_materiel(updated_by);

-- commandes_pieces
CREATE INDEX IF NOT EXISTS idx_commandes_pieces_technicien_id ON commandes_pieces(technicien_id);

-- devis
CREATE INDEX IF NOT EXISTS idx_devis_client_id ON devis(client_id);
CREATE INDEX IF NOT EXISTS idx_devis_intervention_id ON devis(intervention_id);

-- factures
CREATE INDEX IF NOT EXISTS idx_factures_created_by ON factures(created_by);
CREATE INDEX IF NOT EXISTS idx_factures_updated_by ON factures(updated_by);

-- interventions
CREATE INDEX IF NOT EXISTS idx_interventions_client_id ON interventions(client_id);
CREATE INDEX IF NOT EXISTS idx_interventions_equipement_id ON interventions(equipement_id);
CREATE INDEX IF NOT EXISTS idx_interventions_technicien_id ON interventions(technicien_id);

-- interventions_abonnement
CREATE INDEX IF NOT EXISTS idx_interventions_abonnement_abonnement_id ON interventions_abonnement(abonnement_id);

-- lignes_commande_pieces
CREATE INDEX IF NOT EXISTS idx_lignes_commande_pieces_commande_id ON lignes_commande_pieces(commande_id);
CREATE INDEX IF NOT EXISTS idx_lignes_commande_pieces_piece_id ON lignes_commande_pieces(piece_id);

-- lignes_travail_rapport
CREATE INDEX IF NOT EXISTS idx_lignes_travail_rapport_rapport_id ON lignes_travail_rapport(rapport_id);

-- maintenances_machine
CREATE INDEX IF NOT EXISTS idx_maintenances_machine_machine_id ON maintenances_machine(machine_id);

-- rapports_travail
CREATE INDEX IF NOT EXISTS idx_rapports_travail_created_by ON rapports_travail(created_by);
CREATE INDEX IF NOT EXISTS idx_rapports_travail_technicien_id ON rapports_travail(technicien_id);
CREATE INDEX IF NOT EXISTS idx_rapports_travail_updated_by ON rapports_travail(updated_by);

-- Drop unused indexes
DROP INDEX IF EXISTS idx_historique_contacts_created_by;
DROP INDEX IF EXISTS idx_leads_converti_client_id;
DROP INDEX IF EXISTS idx_leads_created_by;
