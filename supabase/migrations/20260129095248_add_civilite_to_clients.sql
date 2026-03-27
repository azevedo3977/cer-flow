/*
  # Ajout du champ civilité aux clients

  1. Modifications
    - Ajout de la colonne `civilite` à la table `clients`
    - Valeurs possibles: 'Monsieur', 'Madame', 'Autre'
    - Valeur par défaut: 'Monsieur'
  
  2. Notes
    - Ce champ permet d'adresser les courriers de manière formelle
    - Le champ est optionnel et peut être modifié à tout moment
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'civilite'
  ) THEN
    ALTER TABLE clients ADD COLUMN civilite text DEFAULT 'Monsieur' CHECK (civilite IN ('Monsieur', 'Madame', 'Autre'));
  END IF;
END $$;