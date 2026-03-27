/*
  # Fix zones_deplacement policies and function search path

  1. Changes to zones_deplacement
    - Drop overlapping "Only admins can modify zones" ALL policy
    - Replace with separate INSERT, UPDATE, DELETE admin-only policies using (select auth.uid())
    - Update existing SELECT policy to use (select auth.uid())
    - Removes the multiple permissive SELECT policies conflict

  2. Function changes
    - Recreate `calculate_frais_deplacement` with explicit `search_path = public`
    - Fixes the mutable search_path security warning

  3. Notes
    - zones_deplacement SELECT remains open to all authenticated users
    - INSERT/UPDATE/DELETE restricted to admin role via app_metadata
*/

-- Fix zones_deplacement policies
DROP POLICY IF EXISTS "Authenticated users can view zones" ON zones_deplacement;
DROP POLICY IF EXISTS "Only admins can modify zones" ON zones_deplacement;

CREATE POLICY "Authenticated users can view zones"
  ON zones_deplacement FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "Admins can insert zones"
  ON zones_deplacement FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE (select auth.uid()) = users.id
      AND (users.raw_app_meta_data ->> 'role') = 'admin'
    )
  );

CREATE POLICY "Admins can update zones"
  ON zones_deplacement FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE (select auth.uid()) = users.id
      AND (users.raw_app_meta_data ->> 'role') = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE (select auth.uid()) = users.id
      AND (users.raw_app_meta_data ->> 'role') = 'admin'
    )
  );

CREATE POLICY "Admins can delete zones"
  ON zones_deplacement FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE (select auth.uid()) = users.id
      AND (users.raw_app_meta_data ->> 'role') = 'admin'
    )
  );

-- Fix function search path
CREATE OR REPLACE FUNCTION public.calculate_frais_deplacement(distance numeric)
  RETURNS numeric
  LANGUAGE plpgsql
  IMMUTABLE
  SET search_path = public
AS $function$
BEGIN
  IF distance IS NULL OR distance <= 0 THEN
    RETURN 0;
  ELSIF distance <= 10 THEN
    RETURN 20;
  ELSIF distance <= 25 THEN
    RETURN 35;
  ELSIF distance <= 50 THEN
    RETURN 50;
  ELSE
    RETURN 50 + ((distance - 50) * 2);
  END IF;
END;
$function$;
