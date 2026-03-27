export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      clients: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          nom_entreprise: string
          contact_nom: string
          contact_prenom: string | null
          email: string | null
          telephone: string
          adresse: string | null
          code_postal: string | null
          ville: string | null
          canton: string | null
          type_etablissement: string | null
          notes: string | null
          devise: string
          pays: string
          numero_fiscal: string | null
          numero_tva_etranger: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          nom_entreprise: string
          contact_nom: string
          contact_prenom?: string | null
          email?: string | null
          telephone: string
          adresse?: string | null
          code_postal?: string | null
          ville?: string | null
          canton?: string | null
          type_etablissement?: string | null
          notes?: string | null
          devise?: string
          pays?: string
          numero_fiscal?: string | null
          numero_tva_etranger?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          nom_entreprise?: string
          contact_nom?: string
          contact_prenom?: string | null
          email?: string | null
          telephone?: string
          adresse?: string | null
          code_postal?: string | null
          ville?: string | null
          canton?: string | null
          type_etablissement?: string | null
          notes?: string | null
          devise?: string
          pays?: string
          numero_fiscal?: string | null
          numero_tva_etranger?: string | null
        }
      }
      equipements: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          client_id: string
          type: string
          marque: string | null
          modele: string | null
          numero_serie: string | null
          date_installation: string | null
          date_derniere_maintenance: string | null
          statut: string
          emplacement: string | null
          notes: string | null
          images: Json
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          client_id: string
          type: string
          marque?: string | null
          modele?: string | null
          numero_serie?: string | null
          date_installation?: string | null
          date_derniere_maintenance?: string | null
          statut?: string
          emplacement?: string | null
          notes?: string | null
          images?: Json
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          client_id?: string
          type?: string
          marque?: string | null
          modele?: string | null
          numero_serie?: string | null
          date_installation?: string | null
          date_derniere_maintenance?: string | null
          statut?: string
          emplacement?: string | null
          notes?: string | null
          images?: Json
        }
      }
      interventions: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          numero: string
          client_id: string
          titre: string
          description: string | null
          statut: string
          priorite: string
          date_planifiee: string | null
          date_debut: string | null
          date_fin: string | null
          technicien_assigne: string | null
          notes: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          numero: string
          client_id: string
          titre: string
          description?: string | null
          statut?: string
          priorite?: string
          date_planifiee?: string | null
          date_debut?: string | null
          date_fin?: string | null
          technicien_assigne?: string | null
          notes?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          numero?: string
          client_id?: string
          titre?: string
          description?: string | null
          statut?: string
          priorite?: string
          date_planifiee?: string | null
          date_debut?: string | null
          date_fin?: string | null
          technicien_assigne?: string | null
          notes?: string | null
        }
      }
      rapports_travail: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          intervention_id: string
          date_intervention: string
          heures_travail: number
          description_travaux: string
          problemes_rencontres: string | null
          recommandations: string | null
          signature_client: string | null
          nom_client_signe: string | null
          signature_technicien: string | null
          signature_client_data: string | null
          devise: string
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          intervention_id: string
          date_intervention: string
          heures_travail: number
          description_travaux: string
          problemes_rencontres?: string | null
          recommandations?: string | null
          signature_client?: string | null
          nom_client_signe?: string | null
          signature_technicien?: string | null
          signature_client_data?: string | null
          devise?: string
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          intervention_id?: string
          date_intervention?: string
          heures_travail?: number
          description_travaux?: string
          problemes_rencontres?: string | null
          recommandations?: string | null
          signature_client?: string | null
          nom_client_signe?: string | null
          signature_technicien?: string | null
          signature_client_data?: string | null
          devise?: string
        }
      }
      pieces_detachees: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          reference: string
          nom: string
          description: string | null
          categorie: string | null
          fournisseur: string | null
          prix_achat: number
          prix_vente: number
          stock: number
          stock_minimum: number
          emplacement: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          reference: string
          nom: string
          description?: string | null
          categorie?: string | null
          fournisseur?: string | null
          prix_achat: number
          prix_vente: number
          stock?: number
          stock_minimum?: number
          emplacement?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          reference?: string
          nom?: string
          description?: string | null
          categorie?: string | null
          fournisseur?: string | null
          prix_achat?: number
          prix_vente?: number
          stock?: number
          stock_minimum?: number
          emplacement?: string | null
        }
      }
      devis: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          numero: string
          client_id: string
          intervention_id: string | null
          date_emission: string
          date_validite: string
          statut: string
          montant_ht: number
          tva: number
          montant_ttc: number
          notes: string | null
          signature_client_data: string | null
          signature_client_nom: string | null
          date_signature: string | null
          email_envoye: boolean
          date_email: string | null
          devise: string
          taux_change: number | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          numero: string
          client_id: string
          intervention_id?: string | null
          date_emission: string
          date_validite: string
          statut?: string
          montant_ht: number
          tva?: number
          montant_ttc: number
          notes?: string | null
          signature_client_data?: string | null
          signature_client_nom?: string | null
          date_signature?: string | null
          email_envoye?: boolean
          date_email?: string | null
          devise?: string
          taux_change?: number | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          numero?: string
          client_id?: string
          intervention_id?: string | null
          date_emission?: string
          date_validite?: string
          statut?: string
          montant_ht?: number
          tva?: number
          montant_ttc?: number
          notes?: string | null
          signature_client_data?: string | null
          signature_client_nom?: string | null
          date_signature?: string | null
          email_envoye?: boolean
          date_email?: string | null
          devise?: string
          taux_change?: number | null
        }
      }
      factures: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          numero: string
          client_id: string
          intervention_id: string | null
          devis_id: string | null
          date_emission: string
          date_echeance: string
          statut: string
          montant_ht: number
          tva: number
          montant_ttc: number
          montant_paye: number
          notes: string | null
          email_envoye: boolean
          date_email: string | null
          devise: string
          taux_change: number | null
          devise_paiement: string | null
          montant_paye_devise_origine: number | null
          taux_change_paiement: number | null
          est_acompte: boolean
          facture_parent_id: string | null
          pourcentage_acompte: number | null
          est_facture_solde: boolean
          numero_acompte: number | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          numero: string
          client_id: string
          intervention_id?: string | null
          devis_id?: string | null
          date_emission: string
          date_echeance: string
          statut?: string
          montant_ht: number
          tva?: number
          montant_ttc: number
          montant_paye?: number
          notes?: string | null
          email_envoye?: boolean
          date_email?: string | null
          devise?: string
          taux_change?: number | null
          devise_paiement?: string | null
          montant_paye_devise_origine?: number | null
          taux_change_paiement?: number | null
          est_acompte?: boolean
          facture_parent_id?: string | null
          pourcentage_acompte?: number | null
          est_facture_solde?: boolean
          numero_acompte?: number | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          numero?: string
          client_id?: string
          intervention_id?: string | null
          devis_id?: string | null
          date_emission?: string
          date_echeance?: string
          statut?: string
          montant_ht?: number
          tva?: number
          montant_ttc?: number
          montant_paye?: number
          notes?: string | null
          email_envoye?: boolean
          date_email?: string | null
          devise?: string
          taux_change?: number | null
          devise_paiement?: string | null
          montant_paye_devise_origine?: number | null
          taux_change_paiement?: number | null
          est_acompte?: boolean
          facture_parent_id?: string | null
          pourcentage_acompte?: number | null
          est_facture_solde?: boolean
          numero_acompte?: number | null
        }
      }
      paiements: {
        Row: {
          id: string
          facture_id: string
          montant: number
          date_paiement: string
          type_paiement: string
          methode: string
          notes: string | null
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          facture_id: string
          montant: number
          date_paiement?: string
          type_paiement?: string
          methode?: string
          notes?: string | null
          created_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          facture_id?: string
          montant?: number
          date_paiement?: string
          type_paiement?: string
          methode?: string
          notes?: string | null
          created_at?: string
          created_by?: string | null
        }
      }
      leads: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          nom: string
          entreprise: string | null
          email: string | null
          telephone: string | null
          adresse: string | null
          ville: string | null
          code_postal: string | null
          pays: string
          statut: string
          source: string | null
          notes: string | null
          date_prochain_rappel: string | null
          potentiel_ca: number | null
          devise: string
          converti_client_id: string | null
          created_by: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          nom: string
          entreprise?: string | null
          email?: string | null
          telephone?: string | null
          adresse?: string | null
          ville?: string | null
          code_postal?: string | null
          pays?: string
          statut?: string
          source?: string | null
          notes?: string | null
          date_prochain_rappel?: string | null
          potentiel_ca?: number | null
          devise?: string
          converti_client_id?: string | null
          created_by?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          nom?: string
          entreprise?: string | null
          email?: string | null
          telephone?: string | null
          adresse?: string | null
          ville?: string | null
          code_postal?: string | null
          pays?: string
          statut?: string
          source?: string | null
          notes?: string | null
          date_prochain_rappel?: string | null
          potentiel_ca?: number | null
          devise?: string
          converti_client_id?: string | null
          created_by?: string | null
        }
      }
      historique_contacts: {
        Row: {
          id: string
          created_at: string
          lead_id: string
          type_contact: string
          date_contact: string
          notes: string | null
          resultat: string | null
          created_by: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          lead_id: string
          type_contact: string
          date_contact?: string
          notes?: string | null
          resultat?: string | null
          created_by?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          lead_id?: string
          type_contact?: string
          date_contact?: string
          notes?: string | null
          resultat?: string | null
          created_by?: string | null
        }
      }
      historique_factures: {
        Row: {
          id: string
          facture_id: string
          action: string
          details: Json
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          facture_id: string
          action: string
          details?: Json
          created_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          facture_id?: string
          action?: string
          details?: Json
          created_at?: string
          created_by?: string | null
        }
      }
    }
  }
}
