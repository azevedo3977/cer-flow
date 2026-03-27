/*
  # Ajout des lignes de travail aux rapports

  1. Nouvelle table
    - `lignes_travail_rapport`
      - `id` (uuid, primary key)
      - `rapport_id` (uuid, foreign key vers rapports_travail)
      - `type_travail` (text) : Type de travail (brasseur, petit matériel, réparation, soudure, etc.)
      - `designation` (text) : Description détaillée
      - `quantite` (numeric) : Quantité
      - `prix_unitaire` (numeric) : Prix unitaire
      - `montant` (numeric) : Montant total (quantité × prix unitaire)
      - `ordre` (integer) : Ordre d'affichage
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `lignes_travail_rapport` table
    - Add policies for authenticated users
*/

CREATE TABLE IF NOT EXISTS lignes_travail_rapport (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rapport_id uuid REFERENCES rapports_travail(id) ON DELETE CASCADE,
  type_travail text NOT NULL,
  designation text NOT NULL,
  quantite numeric DEFAULT 1,
  prix_unitaire numeric NOT NULL,
  montant numeric NOT NULL,
  ordre integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE lignes_travail_rapport ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for authenticated users"
  ON lignes_travail_rapport
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
