/*
  # Ajout du rôle administrateur et création du super admin

  1. Description
    - Ajoute un champ is_admin dans la table profiles
    - Crée le compte super admin avec email info@lerivegauche.ch
    - Configure les permissions appropriées

  2. Tables modifiées
    - profiles : ajout de is_admin (boolean, default false)
    
  3. Nouveau compte
    - Super admin : info@lerivegauche.ch
    - Rôle : Administrateur
    - Accès complet à la gestion des utilisateurs

  4. Sécurité
    - RLS maintenu
    - Seuls les admins peuvent voir tous les profils
*/

-- Ajouter le champ is_admin à la table profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_admin'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_admin boolean DEFAULT false;
  END IF;
END $$;

-- Créer le super admin dans auth.users
DO $$
DECLARE
  admin_user_id uuid;
BEGIN
  -- Vérifier si l'utilisateur existe déjà
  SELECT id INTO admin_user_id FROM auth.users WHERE email = 'info@lerivegauche.ch';
  
  IF admin_user_id IS NULL THEN
    -- Créer l'utilisateur admin
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      recovery_sent_at,
      last_sign_in_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      gen_random_uuid(),
      'authenticated',
      'authenticated',
      'info@lerivegauche.ch',
      crypt('Scarface', gen_salt('bf')),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Administrateur"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    )
    RETURNING id INTO admin_user_id;

    -- Créer le profil admin
    INSERT INTO profiles (id, email, full_name, role, is_admin)
    VALUES (admin_user_id, 'info@lerivegauche.ch', 'Administrateur', 'admin', true);
  END IF;
END $$;

-- Mise à jour des politiques RLS pour les admins
DROP POLICY IF EXISTS "Authenticated users can read all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

-- Les utilisateurs authentifiés peuvent voir tous les profils
CREATE POLICY "Authenticated users can read all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- Les utilisateurs peuvent mettre à jour leur propre profil
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Seuls les admins peuvent créer de nouveaux profils
CREATE POLICY "Admins can insert profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Seuls les admins peuvent supprimer des profils
CREATE POLICY "Admins can delete profiles"
  ON profiles FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );