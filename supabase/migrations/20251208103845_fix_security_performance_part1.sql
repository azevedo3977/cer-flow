/*
  # Fix Security and Performance Issues - Part 1

  ## Summary
  This migration addresses multiple security and performance issues:
  - Adds missing indexes on foreign keys for better query performance
  - Optimizes RLS policies to avoid re-evaluation per row
  - Removes duplicate RLS policies
  - Fixes duplicate indexes

  ## 1. Add Missing Indexes on Foreign Keys
  Improves query performance for JOIN operations and foreign key lookups.

  ## 2. Optimize RLS Policies
  Replace auth.<function>() with (select auth.<function>()) to avoid re-evaluation for each row.

  ## 3. Remove Duplicate Policies
  Clean up duplicate permissive policies.

  ## 4. Fix Duplicate Indexes
  Remove duplicate indexes to reduce storage overhead.
*/

-- =====================================================
-- 1. ADD MISSING INDEXES ON FOREIGN KEYS
-- =====================================================

-- achats_materiel
CREATE INDEX IF NOT EXISTS idx_achats_materiel_updated_by ON achats_materiel(updated_by);

-- commandes_pieces
CREATE INDEX IF NOT EXISTS idx_commandes_pieces_technicien_id ON commandes_pieces(technicien_id);

-- devis
CREATE INDEX IF NOT EXISTS idx_devis_intervention_id ON devis(intervention_id);

-- factures
CREATE INDEX IF NOT EXISTS idx_factures_created_by ON factures(created_by);
CREATE INDEX IF NOT EXISTS idx_factures_updated_by ON factures(updated_by);

-- interventions
CREATE INDEX IF NOT EXISTS idx_interventions_equipement_id ON interventions(equipement_id);

-- lignes_commande_pieces
CREATE INDEX IF NOT EXISTS idx_lignes_commande_pieces_commande_id ON lignes_commande_pieces(commande_id);
CREATE INDEX IF NOT EXISTS idx_lignes_commande_pieces_piece_id ON lignes_commande_pieces(piece_id);

-- lignes_devis
CREATE INDEX IF NOT EXISTS idx_lignes_devis_devis_id ON lignes_devis(devis_id);

-- lignes_travail_rapport
CREATE INDEX IF NOT EXISTS idx_lignes_travail_rapport_rapport_id ON lignes_travail_rapport(rapport_id);

-- rapports_travail
CREATE INDEX IF NOT EXISTS idx_rapports_travail_created_by ON rapports_travail(created_by);
CREATE INDEX IF NOT EXISTS idx_rapports_travail_updated_by ON rapports_travail(updated_by);

-- =====================================================
-- 2. OPTIMIZE RLS POLICIES - PROFILES TABLE
-- =====================================================

-- Drop old policies
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can insert profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can delete profiles" ON profiles;

-- Recreate with optimized auth function calls
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

CREATE POLICY "Admins can insert profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = (select auth.uid()) AND is_admin = true
    )
  );

CREATE POLICY "Admins can delete profiles"
  ON profiles FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = (select auth.uid()) AND is_admin = true
    )
  );

-- =====================================================
-- 3. REMOVE DUPLICATE RLS POLICIES
-- =====================================================

-- CLIENTS TABLE - Remove duplicate policies
DROP POLICY IF EXISTS "Allow all for authenticated users" ON clients;
DROP POLICY IF EXISTS "Allow all for clients" ON clients;

-- COMMANDES_PIECES TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON commandes_pieces;

-- DEVIS TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON devis;

-- EQUIPEMENTS TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON equipements;

-- INTERVENTIONS TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON interventions;

-- LIGNES_COMMANDE_PIECES TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON lignes_commande_pieces;

-- LIGNES_DEVIS TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON lignes_devis;

-- LIGNES_FACTURES TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON lignes_factures;

-- LIGNES_TRAVAIL_RAPPORT TABLE
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON lignes_travail_rapport;

-- PIECES_DETACHEES TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON pieces_detachees;

-- TECHNICIENS TABLE
DROP POLICY IF EXISTS "Allow all for authenticated users" ON techniciens;

-- =====================================================
-- 4. FIX DUPLICATE INDEXES
-- =====================================================

-- Remove duplicate index on equipements table
DROP INDEX IF EXISTS idx_equipements_client;