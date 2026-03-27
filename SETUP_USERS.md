# Configuration des utilisateurs

## Création des comptes utilisateurs

Pour créer les comptes des trois techniciens, vous devez créer les utilisateurs dans Supabase Authentication et ensuite créer leurs profils.

### Option 1: Via Supabase Dashboard (Recommandé)

1. Allez sur https://supabase.com/dashboard
2. Sélectionnez votre projet
3. Allez dans **Authentication** > **Users**
4. Cliquez sur **Add user** pour chaque technicien

#### David
- Email: `david@certec-service.ch`
- Password: (choisir un mot de passe sécurisé)
- Confirm email: ✓ (coché)

#### Elena
- Email: `elena@certec-service.ch`
- Password: (choisir un mot de passe sécurisé)
- Confirm email: ✓ (coché)

#### João
- Email: `joao@certec-service.ch`
- Password: (choisir un mot de passe sécurisé)
- Confirm email: ✓ (coché)

### Création des profils

Après avoir créé les utilisateurs, vous devez créer leurs profils dans la table `profiles`. Exécutez ces commandes SQL dans l'éditeur SQL de Supabase :

```sql
-- Récupérer les IDs des utilisateurs créés
SELECT id, email FROM auth.users;

-- Insérer les profils (remplacer les IDs par ceux récupérés ci-dessus)
INSERT INTO profiles (id, email, full_name, role) VALUES
  ('USER_ID_DAVID', 'david@certec-service.ch', 'David', 'technicien'),
  ('USER_ID_ELENA', 'elena@certec-service.ch', 'Elena', 'technicien'),
  ('USER_ID_JOAO', 'joao@certec-service.ch', 'João', 'technicien');
```

### Option 2: Via SQL (Avancé)

Vous pouvez aussi créer les utilisateurs via SQL en utilisant la fonction `auth.create_user()` de Supabase:

```sql
-- Note: Cette méthode nécessite les privilèges appropriés

-- Créer David
DO $$
DECLARE
  user_id uuid;
BEGIN
  -- Créer l'utilisateur dans auth.users
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    'david@certec-service.ch',
    crypt('VOTRE_MOT_DE_PASSE', gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false
  )
  RETURNING id INTO user_id;

  -- Créer le profil
  INSERT INTO profiles (id, email, full_name, role)
  VALUES (user_id, 'david@certec-service.ch', 'David', 'technicien');
END $$;

-- Répéter pour Elena et João
```

## Connexion

Une fois les utilisateurs créés, ils peuvent se connecter avec :
- Email: `leur-email@certec-service.ch`
- Mot de passe: celui défini lors de la création

## Remarques importantes

1. **Sécurité**: Utilisez des mots de passe forts pour chaque utilisateur
2. **Email**: Les emails doivent être valides si vous souhaitez envoyer des notifications
3. **Suivi**: Toutes les modifications sur les factures et rapports seront maintenant enregistrées avec le nom de l'utilisateur qui les a effectuées
