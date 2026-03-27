/*
  # Add per-line discount and subscription discount on pieces

  1. Modified Tables
    - `lignes_travail_facture`
      - Added `rabais_ligne` (numeric, default 0) - discount percentage on individual line items (e.g. 10% on materials)
    - `abonnements`
      - Added `rabais_pieces_pourcent` (numeric, default 0) - negotiated discount percentage on pieces/materials for subscribers (10-14%)

  2. Notes
    - Per-line rabais allows discounting specific materials/pieces independently from the global invoice discount
    - The abonnement rabais_pieces_pourcent is automatically applied when creating invoices for subscribed clients
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'lignes_travail_facture' AND column_name = 'rabais_ligne'
  ) THEN
    ALTER TABLE lignes_travail_facture ADD COLUMN rabais_ligne numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'abonnements' AND column_name = 'rabais_pieces_pourcent'
  ) THEN
    ALTER TABLE abonnements ADD COLUMN rabais_pieces_pourcent numeric NOT NULL DEFAULT 0;
  END IF;
END $$;
