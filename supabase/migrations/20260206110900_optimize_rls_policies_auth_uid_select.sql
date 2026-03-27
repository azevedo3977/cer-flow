/*
  # Optimize all RLS policies to use (select auth.uid())

  1. Changes
    - Replace `auth.uid()` with `(select auth.uid())` in all RLS policies
    - This prevents re-evaluation of auth.uid() for each row, improving query performance
    - Affects 25 tables with 4 CRUD policies each

  2. Tables affected
    - abonnements, achats_materiel, clients, commandes_pieces, devis,
      equipements, equipements_client, factures, historique_contacts,
      interventions, interventions_abonnement, leads, lignes_commande_pieces,
      lignes_devis, lignes_factures, lignes_options_facture, lignes_options_rapport,
      lignes_travail_facture, lignes_travail_rapport, machines_client,
      maintenances_machine, pieces_detachees, rapports_travail, techniciens

  3. Security
    - No change to security model, only performance optimization
    - All policies retain same access rules
*/

DO $$ 
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'abonnements', 'achats_materiel', 'clients', 'commandes_pieces', 'devis',
    'equipements', 'equipements_client', 'factures', 'historique_contacts',
    'interventions', 'interventions_abonnement', 'leads', 'lignes_commande_pieces',
    'lignes_devis', 'lignes_factures', 'lignes_options_facture', 'lignes_options_rapport',
    'lignes_travail_facture', 'lignes_travail_rapport', 'machines_client',
    'maintenances_machine', 'pieces_detachees', 'rapports_travail', 'techniciens'
  ];
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    FOR pol IN
      SELECT p.polname, 
        CASE p.polcmd 
          WHEN 'r' THEN 'SELECT'
          WHEN 'a' THEN 'INSERT'
          WHEN 'w' THEN 'UPDATE'
          WHEN 'd' THEN 'DELETE'
          WHEN '*' THEN 'ALL'
        END as cmd,
        pg_get_expr(p.polqual, p.polrelid) as using_expr,
        pg_get_expr(p.polwithcheck, p.polrelid) as check_expr,
        ARRAY(SELECT pg_roles.rolname FROM pg_roles WHERE pg_roles.oid = ANY(p.polroles)) as roles
      FROM pg_policy p
      JOIN pg_class c ON p.polrelid = c.oid
      JOIN pg_namespace n ON c.relnamespace = n.oid
      WHERE n.nspname = 'public' AND c.relname = tbl
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol.polname, tbl);
    END LOOP;
  END LOOP;
END $$;

-- Now recreate all policies with (select auth.uid())

-- abonnements
CREATE POLICY "Authenticated users can view abonnements" ON abonnements FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create abonnements" ON abonnements FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update abonnements" ON abonnements FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete abonnements" ON abonnements FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- achats_materiel
CREATE POLICY "Authenticated users can view material purchases" ON achats_materiel FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create material purchases" ON achats_materiel FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update material purchases" ON achats_materiel FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete material purchases" ON achats_materiel FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- clients
CREATE POLICY "Authenticated users can view clients" ON clients FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create clients" ON clients FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update clients" ON clients FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete clients" ON clients FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- commandes_pieces
CREATE POLICY "Authenticated users can view parts orders" ON commandes_pieces FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create parts orders" ON commandes_pieces FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update parts orders" ON commandes_pieces FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete parts orders" ON commandes_pieces FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- devis
CREATE POLICY "Authenticated users can view quotes" ON devis FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create quotes" ON devis FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update quotes" ON devis FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete quotes" ON devis FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- equipements
CREATE POLICY "Authenticated users can view equipment" ON equipements FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create equipment" ON equipements FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update equipment" ON equipements FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete equipment" ON equipements FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- equipements_client
CREATE POLICY "Authenticated users can view client equipment" ON equipements_client FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create client equipment" ON equipements_client FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update client equipment" ON equipements_client FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete client equipment" ON equipements_client FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- factures
CREATE POLICY "Authenticated users can view invoices" ON factures FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create invoices" ON factures FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update invoices" ON factures FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete invoices" ON factures FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- historique_contacts
CREATE POLICY "Authenticated users can view contact history" ON historique_contacts FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create contact history" ON historique_contacts FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update contact history" ON historique_contacts FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete contact history" ON historique_contacts FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- interventions
CREATE POLICY "Authenticated users can view interventions" ON interventions FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create interventions" ON interventions FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update interventions" ON interventions FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete interventions" ON interventions FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- interventions_abonnement
CREATE POLICY "Authenticated users can view subscription interventions" ON interventions_abonnement FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create subscription interventions" ON interventions_abonnement FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update subscription interventions" ON interventions_abonnement FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete subscription interventions" ON interventions_abonnement FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- leads
CREATE POLICY "Authenticated users can view leads" ON leads FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create leads" ON leads FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update leads" ON leads FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete leads" ON leads FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- lignes_commande_pieces
CREATE POLICY "Authenticated users can view order lines" ON lignes_commande_pieces FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create order lines" ON lignes_commande_pieces FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update order lines" ON lignes_commande_pieces FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete order lines" ON lignes_commande_pieces FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- lignes_devis
CREATE POLICY "Authenticated users can view quote lines" ON lignes_devis FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create quote lines" ON lignes_devis FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update quote lines" ON lignes_devis FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete quote lines" ON lignes_devis FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- lignes_factures
CREATE POLICY "Authenticated users can view invoice lines" ON lignes_factures FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create invoice lines" ON lignes_factures FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update invoice lines" ON lignes_factures FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete invoice lines" ON lignes_factures FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- lignes_options_facture
CREATE POLICY "Authenticated users can view invoice options" ON lignes_options_facture FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create invoice options" ON lignes_options_facture FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update invoice options" ON lignes_options_facture FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete invoice options" ON lignes_options_facture FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- lignes_options_rapport
CREATE POLICY "Authenticated users can view report options" ON lignes_options_rapport FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create report options" ON lignes_options_rapport FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update report options" ON lignes_options_rapport FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete report options" ON lignes_options_rapport FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- lignes_travail_facture
CREATE POLICY "Authenticated users can view invoice work lines" ON lignes_travail_facture FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create invoice work lines" ON lignes_travail_facture FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update invoice work lines" ON lignes_travail_facture FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete invoice work lines" ON lignes_travail_facture FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- lignes_travail_rapport
CREATE POLICY "Authenticated users can view report work lines" ON lignes_travail_rapport FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create report work lines" ON lignes_travail_rapport FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update report work lines" ON lignes_travail_rapport FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete report work lines" ON lignes_travail_rapport FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- machines_client
CREATE POLICY "Authenticated users can view client machines" ON machines_client FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create client machines" ON machines_client FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update client machines" ON machines_client FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete client machines" ON machines_client FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- maintenances_machine
CREATE POLICY "Authenticated users can view machine maintenance" ON maintenances_machine FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create machine maintenance" ON maintenances_machine FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update machine maintenance" ON maintenances_machine FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete machine maintenance" ON maintenances_machine FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- pieces_detachees
CREATE POLICY "Authenticated users can view spare parts" ON pieces_detachees FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create spare parts" ON pieces_detachees FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update spare parts" ON pieces_detachees FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete spare parts" ON pieces_detachees FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- rapports_travail
CREATE POLICY "Authenticated users can view work reports" ON rapports_travail FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create work reports" ON rapports_travail FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update work reports" ON rapports_travail FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete work reports" ON rapports_travail FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);

-- techniciens
CREATE POLICY "Authenticated users can view technicians" ON techniciens FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can create technicians" ON techniciens FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can update technicians" ON techniciens FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Authenticated users can delete technicians" ON techniciens FOR DELETE TO authenticated USING ((select auth.uid()) IS NOT NULL);
