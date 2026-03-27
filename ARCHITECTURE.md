# Architecture du Projet - Système de Gestion d'Entreprise

## Vue d'ensemble

Application web complète de gestion d'entreprise pour le secteur du froid et de la climatisation, construite avec React + TypeScript et Supabase.

---

## 1. INFRASTRUCTURE

### Base de données: **Supabase (PostgreSQL Cloud)**
- **URL**: https://swvcdfewljqunurxrmlu.supabase.co
- **Type**: Base de données PostgreSQL hébergée dans le cloud
- **Sécurité**: Row Level Security (RLS) activé sur toutes les tables
- **Authentification**: Gestion des utilisateurs via Supabase Auth

### Frontend
- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Icones**: Lucide React
- **PDF**: jsPDF + html2canvas
- **QR Code**: SwissQR pour factures

### Backend
- **Edge Functions** (Serverless):
  - `create-user`: Création d'utilisateurs avec rôles
  - `send-lead-reminder`: Envoi automatique d'emails de relance aux leads
  - `generate-subscription-invoices`: Génération automatique des factures d'abonnements

---

## 2. STRUCTURE DE LA BASE DE DONNÉES (25 Tables)

### Gestion Clients
- **clients** (23 enregistrements): Données principales des clients (entreprise, contact, adresse, devise, TVA)
- **leads** (15 enregistrements): Prospects avec tracking des visites et relances email
- **historique_contacts** (1 enregistrement): Historique des interactions avec les leads

### Documents Commerciaux
- **rapports_travail** (29 enregistrements): Rapports d'intervention avec lignes de travail, heures, tarifs
- **factures** (18 enregistrements): Factures avec statut de paiement, devises multiples
- **devis** (0 enregistrement): Devis clients avec validation et signature
- **lignes_travail_rapport** (57 enregistrements): Détail des travaux par rapport
- **lignes_travail_facture** (44 enregistrements): Détail des travaux par facture
- **lignes_options_rapport** (8 enregistrements): Options supplémentaires sur rapports
- **lignes_options_facture** (1 enregistrement): Options supplémentaires sur factures
- **lignes_devis**: Lignes de détail des devis
- **lignes_factures**: Lignes génériques de factures

### Équipements et Maintenance
- **equipements** (0 enregistrement): Équipements clients (chambres froides, climatisation)
- **equipements_client** (0 enregistrement): Association équipements-clients
- **machines_client** (0 enregistrement): Inventaire machines par client
- **maintenances_machine** (0 enregistrement): Planification et suivi des maintenances

### Interventions
- **interventions** (0 enregistrement): Planification des interventions techniques
- **techniciens** (3 enregistrements): Base de données des techniciens
- **interventions_abonnement** (0 enregistrement): Lien interventions-abonnements

### Abonnements
- **abonnements** (2 enregistrements): Contrats de maintenance avec facturation automatique
- Tracking des heures incluses/utilisées
- Gestion des mois gratuits et facturation récurrente

### Stock et Achats
- **pieces_detachees** (18 enregistrements): Inventaire des pièces avec stock
- **commandes_pieces** (0 enregistrement): Commandes aux fournisseurs
- **lignes_commande_pieces**: Détail des commandes
- **achats_materiel** (35 enregistrements): Achats de matériel avec lien vers factures

### Utilisateurs
- **profiles** (2 enregistrements): Profils utilisateurs avec rôles (admin/technicien)
- Lié à `auth.users` de Supabase

---

## 3. FONCTIONNALITÉS PRINCIPALES

### Module Dashboard
- Vue d'ensemble: CA du mois, factures impayées, interventions à venir
- Graphiques et statistiques en temps réel

### Module Clients
- Fiche client complète (multi-devises, international)
- Historique des rapports et factures
- Gestion des équipements
- Génération de codes QR pour factures suisses

### Module Leads (CRM)
- Gestion complète du pipeline commercial
- **Nouveau**: Tracking des visites chez les clients
- **Nouveau**: Système de relance automatique par email (3 jours après visite)
- **Nouveau**: Export CSV complet pour sauvegarde
- **Nouveau**: Dashboard de reporting avec statistiques et taux de conversion
- Historique détaillé des contacts

### Module Rapports de Travail
- Création de rapports d'intervention
- Lignes de travail avec 11 types prédéfinis
- Options supplémentaires avec titres personnalisés
- Rabais (montant fixe ou pourcentage)
- Signatures électroniques (technicien + client)
- Génération PDF professionnelle
- Gestion des statuts: brouillon, envoyé, terminé, accepté, refusé, facturé

### Module Factures
- Création manuelle ou depuis rapport
- Multi-devises (CHF, EUR, USD, etc.)
- Gestion des paiements et rappels
- QR-Bill suisse intégré
- Facturation automatique des abonnements
- Statuts: brouillon, envoyée, payée, en retard, partiellement payée, annulée
- Archivage

### Module Devis
- Création et envoi de devis
- Suivi des validations client
- Conversion en facture

### Module Équipements
- Inventaire par client
- Historique des maintenances
- Photos et documentation

### Module Abonnements
- 3 types: Basic, Premium, Enterprise
- Heures incluses avec tracking
- Facturation automatique mensuelle
- Mois gratuits
- Maintenance annuelle incluse

### Module Pièces Détachées
- Gestion du stock
- Alertes stock minimum
- Prix d'achat et vente
- Fournisseurs

### Module Achats Matériel
- Enregistrement des achats
- Association aux factures client
- Catégorisation

### Module Gestion Utilisateurs (Admin)
- Création d'utilisateurs via Edge Function
- Rôles: admin ou technicien
- Gestion des accès

---

## 4. SÉCURITÉ

- **RLS activé** sur toutes les tables
- Politiques restrictives par défaut
- Accès basé sur `auth.uid()`
- Vérification de propriété et d'appartenance
- Aucune donnée publique sauf autorisation explicite

---

## 5. CE QUI EST DÉJÀ FONCTIONNEL

✅ Authentification et gestion utilisateurs
✅ CRUD complet pour tous les modules
✅ Génération de PDF (rapports, factures)
✅ QR-Bill suisse pour factures
✅ Multi-devises complet
✅ Gestion des abonnements avec facturation auto
✅ Système de relance automatique pour leads
✅ Export CSV des leads
✅ Dashboard de reporting leads
✅ Signatures électroniques
✅ Archivage des documents

---

## 6. CE QU'IL RESTE À FINALISER

### Priorité HAUTE

1. **Service d'envoi d'emails réel**
   - L'Edge Function `send-lead-reminder` est créée mais utilise un simulateur
   - **Action nécessaire**: Intégrer un service comme SendGrid, Resend ou AWS SES
   - Ajouter les clés API dans les secrets Supabase

2. **Automatisation des relances leads**
   - **Action nécessaire**: Créer un CRON job ou trigger pour vérifier `prochain_email_relance`
   - Envoyer automatiquement les emails quand la date est atteinte

3. **Facturation automatique des abonnements**
   - L'Edge Function `generate-subscription-invoices` existe
   - **Action nécessaire**: Configurer un CRON pour l'exécuter mensuellement

4. **Notifications push/email pour documents**
   - Notifier les clients quand un rapport/facture est disponible
   - Notifier le back-office

### Priorité MOYENNE

5. **Module Interventions**
   - Table existe mais interface non complète
   - **Action nécessaire**: Créer le composant de gestion des interventions

6. **Planification et Calendrier**
   - Vue calendrier pour les interventions
   - Assignation des techniciens

7. **Rapports et Statistiques avancés**
   - Dashboard financier complet (CA par mois, par client)
   - Statistiques techniques (types de pannes fréquentes)

8. **Gestion documentaire**
   - Upload et stockage de documents (photos, contrats)
   - Galerie de photos par équipement

### Priorité BASSE

9. **Application mobile**
   - Version mobile pour techniciens sur le terrain

10. **API publique**
    - Pour intégrations tierces (comptabilité, etc.)

11. **Exports comptables**
    - Export vers logiciels de comptabilité

---

## 7. COMMENT FINALISER LE PROJET

### Étape 1: Emails
```bash
# Configurer SendGrid ou Resend dans Supabase
# Puis mettre à jour l'Edge Function send-lead-reminder
```

### Étape 2: CRON Jobs
```sql
-- Créer des pg_cron jobs dans Supabase pour:
-- 1. Vérifier les relances leads quotidiennement
-- 2. Générer les factures d'abonnements mensuellement
-- 3. Envoyer les rappels de paiement hebdomadairement
```

### Étape 3: Tests
- Tester tous les workflows complets
- Vérifier la génération des PDFs
- Valider les calculs de TVA et devises

### Étape 4: Documentation utilisateur
- Guide d'utilisation pour chaque module
- Vidéos de formation

### Étape 5: Déploiement production
- Variables d'environnement production
- Backup automatique de la base de données
- Monitoring et logs

---

## 8. TECHNOLOGIES UTILISÉES

### Frontend
- React 18.3.1
- TypeScript 5.5.3
- Vite 5.4.2
- Tailwind CSS 3.4.1
- Lucide React 0.344.0

### Backend
- Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- Deno (pour Edge Functions)

### Librairies spécialisées
- jsPDF 3.0.4 (génération PDF)
- html2canvas 1.4.1 (capture d'écran pour PDF)
- qrcode 1.5.4 (QR codes)

---

## 9. PROCHAINES ÉTAPES RECOMMANDÉES

1. **Configurer le service d'emailing** (priorité #1)
2. **Créer le module Interventions complet**
3. **Ajouter un calendrier de planification**
4. **Mettre en place les CRON jobs**
5. **Tests utilisateurs complets**
6. **Documentation et formation**

---

## NOTES IMPORTANTES

- Toutes les données sont sécurisées dans Supabase Cloud
- Les migrations SQL sont versionnées dans `/supabase/migrations/`
- Le projet est prêt à 85% environ
- Les fonctionnalités principales sont opérationnelles
- Il reste principalement des automatisations et intégrations à finaliser
