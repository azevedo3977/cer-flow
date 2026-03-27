import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, CreditCard as Edit, Trash2, FileText, Clock, CheckCircle, AlertCircle, DollarSign, PenTool, X, Download, Eye, Import, Percent, Tag, Calendar, CreditCard, Archive, RotateCcw, LayoutGrid, List, Mail, Bell, AlertTriangle, Receipt, Banknote, Link2, Split, Loader2, Send, Undo2, History } from 'lucide-react';

const roundToSwissCentime = (value: number): number => {
  return Math.ceil(value * 20) / 20;
};
import type { Database } from '../lib/database.types';
import { SignaturePad } from './SignaturePad';
import { generatePDFFromPages, formatDateForFile, buildPDFFileName } from '../lib/pdf-utils';
import { useAuth } from '../contexts/AuthContext';
import { FacturePDFTemplate } from './FacturePDFTemplate';
import { RappelPDFTemplate } from './RappelPDFTemplate';
import { calculateTravelFee, getTravelZoneDescription } from '../lib/travel-fees';
import { PaymentModal } from './PaymentModal';
import { AcompteModal } from './AcompteModal';
import { FactureRecapPDFTemplate } from './FactureRecapPDFTemplate';
import { sendDocumentEmail } from '../lib/email-service';
import { ToastContainer, createToast, type ToastMessage } from './Toast';
import { UnsplitConfirmModal } from './UnsplitConfirmModal';
import { HistoriqueFactureModal } from './HistoriqueFactureModal';
import { EmailSendHistory } from './EmailSendHistory';

type Facture = Database['public']['Tables']['factures']['Row'] & {
  archive?: boolean;
  date_archivage?: string;
  date_premier_rappel?: string | null;
  date_deuxieme_rappel?: string | null;
  nombre_rappels?: number;
  frais_rappel?: number;
  est_acompte?: boolean;
  facture_parent_id?: string | null;
  pourcentage_acompte?: number | null;
  est_facture_solde?: boolean;
  numero_acompte?: number | null;
  est_fractionnee?: boolean;
  montant_acompte_libre?: number | null;
};
type Client = Database['public']['Tables']['clients']['Row'];
type LigneTravailFacture = {
  id: string;
  facture_id: string;
  type_travail: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  montant: number;
  ordre: number;
  created_at: string;
};
type Rapport = Database['public']['Tables']['rapports_travail']['Row'];
type Abonnement = Database['public']['Tables']['abonnements']['Row'];

interface LigneOption {
  titre_option: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  montant: number;
}

interface FactureWithClient extends Facture {
  clients?: Client;
  lignes_travail_facture?: LigneTravailFacture[];
  lignes_options_facture?: LigneOption[];
}

interface RapportWithClient extends Rapport {
  clients?: Client;
}

interface AbonnementWithClient extends Abonnement {
  clients?: Client;
}

const STATUS_CONFIG = {
  brouillon: { label: 'Brouillon', color: 'gray', icon: FileText },
  envoyee: { label: 'Envoyee', color: 'blue', icon: Clock },
  en_retard: { label: 'En retard', color: 'red', icon: AlertCircle },
  partiellement_payee: { label: 'Partiel', color: 'orange', icon: DollarSign },
  payee: { label: 'Payee', color: 'green', icon: CheckCircle },
  annulee: { label: 'Annulee', color: 'gray', icon: X },
};

export function Factures() {
  const { user } = useAuth();
  const [factures, setFactures] = useState<FactureWithClient[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [rapports, setRapports] = useState<RapportWithClient[]>([]);
  const [abonnements, setAbonnements] = useState<AbonnementWithClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingFacture, setEditingFacture] = useState<Facture | null>(null);
  const [showSignaturePad, setShowSignaturePad] = useState<'entreprise' | 'client' | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTab, setImportTab] = useState<'rapports' | 'devis' | 'abonnements'>('rapports');
  const [importSearch, setImportSearch] = useState('');
  const [importShowArchived, setImportShowArchived] = useState(false);
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [selectedFactureForPDF, setSelectedFactureForPDF] = useState<FactureWithClient | null>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [showRappelModal, setShowRappelModal] = useState(false);
  const [selectedFactureForRappel, setSelectedFactureForRappel] = useState<FactureWithClient | null>(null);
  const [typeRappel, setTypeRappel] = useState<'premier' | 'deuxieme'>('premier');
  const [viewMode, setViewMode] = useState<'kanban' | 'liste' | 'echeancier'>('kanban');
  const [showArchived, setShowArchived] = useState(false);
  const [importedSourceId, setImportedSourceId] = useState<string | null>(null);
  const [importedSourceType, setImportedSourceType] = useState<'rapport' | 'devis' | null>(null);
  const pdfRef = useRef<HTMLDivElement>(null);
  const [clientAbonnement, setClientAbonnement] = useState<Abonnement | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedFactureForPayment, setSelectedFactureForPayment] = useState<FactureWithClient | null>(null);
  const [showAcompteModal, setShowAcompteModal] = useState(false);
  const [acompteMode, setAcompteMode] = useState<'acompte' | 'solde'>('acompte');
  const [selectedFactureForAcompte, setSelectedFactureForAcompte] = useState<FactureWithClient | null>(null);
  const [facturesLiees, setFacturesLiees] = useState<Record<string, FactureWithClient[]>>({});
  const [showRecapModal, setShowRecapModal] = useState(false);
  const [selectedFactureForRecap, setSelectedFactureForRecap] = useState<FactureWithClient | null>(null);
  const [recapPaiements, setRecapPaiements] = useState<Array<{ facture_id: string; montant: number; date_paiement: string; methode: string }>>([]);
  const recapRef = useRef<HTMLDivElement>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [cciEnabled, setCciEnabled] = useState(false);
  const [emailRefreshKey, setEmailRefreshKey] = useState(0);
  const [showUnsplitModal, setShowUnsplitModal] = useState(false);
  const [selectedFactureForUnsplit, setSelectedFactureForUnsplit] = useState<FactureWithClient | null>(null);
  const [unsplitEmailsSent, setUnsplitEmailsSent] = useState(0);
  const [showHistoriqueModal, setShowHistoriqueModal] = useState(false);
  const [selectedFactureForHistorique, setSelectedFactureForHistorique] = useState<FactureWithClient | null>(null);

  const addToast = (type: ToastMessage['type'], message: string) => {
    setToasts(prev => [...prev, createToast(type, message)]);
  };
  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const [formData, setFormData] = useState({
    client_id: '',
    date_emission: '',
    date_echeance: '',
    statut: 'brouillon',
    heures_travail: '',
    distance_km: '',
    tarif_horaire_travail: '125',
    tva: '8.1',
    montant_paye: '0',
    impute_abonnement: false,
    heures_imputees: '',
    description_travaux: '',
    notes: '',
    conditions_paiement: 'Payable a 30 jours',
    nom_client_signe: '',
    signature_client: '',
    signature_entreprise: '',
    rabais_type: '',
    rabais_valeur: '',
    rabais_description: '',
    devise: 'CHF',
    taux_change: '',
    devise_paiement: '',
    montant_paye_devise_origine: '',
    taux_change_paiement: '',
  });

  const [lignesTravail, setLignesTravail] = useState<Array<{
    type_travail: string;
    designation: string;
    quantite: number;
    prix_unitaire: number;
    montant: number;
    rabais_ligne: number;
  }>>([]);

  const [nouvelleLigne, setNouvelleLigne] = useState({
    type_travail: '',
    designation: '',
    quantite: '1',
    prix_unitaire: '',
    rabais_ligne: '',
  });

  const [lignesOptions, setLignesOptions] = useState<LigneOption[]>([]);

  const [nouvelleOption, setNouvelleOption] = useState({
    titre_option: '',
    designation: '',
    quantite: '1',
    prix_unitaire: '',
  });

  useEffect(() => {
    loadFactures();
    loadClients();
    loadRapports();
    loadAbonnements();
  }, []);

  useEffect(() => {
    loadRapports(importShowArchived);
  }, [importShowArchived]);

  const loadFactures = async () => {
    try {
      const { data, error } = await supabase
        .from('factures')
        .select('*, clients(*)')
        .order('date_emission', { ascending: false });

      if (error) throw error;

      const facturesWithLignes = await Promise.all(
        (data || []).map(async (facture) => {
          const [lignesRes, optionsRes] = await Promise.all([
            supabase.from('lignes_travail_facture').select('*').eq('facture_id', facture.id).order('ordre'),
            supabase.from('lignes_options_facture').select('*').eq('facture_id', facture.id).order('ordre'),
          ]);

          return {
            ...facture,
            lignes_travail_facture: lignesRes.data || [],
            lignes_options_facture: optionsRes.data || [],
          };
        })
      );

      setFactures(facturesWithLignes);

      const liees: Record<string, FactureWithClient[]> = {};
      facturesWithLignes.forEach((f: FactureWithClient) => {
        if (f.facture_parent_id) {
          if (!liees[f.facture_parent_id]) liees[f.facture_parent_id] = [];
          liees[f.facture_parent_id].push(f);
        }
      });
      setFacturesLiees(liees);
    } catch (error) {
      console.error('Erreur chargement factures:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadClients = async () => {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .order('nom_entreprise', { ascending: true });

      if (error) throw error;
      setClients(data || []);
    } catch (error) {
      console.error('Erreur chargement clients:', error);
    }
  };

  const loadRapports = async (includeArchived = false) => {
    try {
      const archiveFilter = includeArchived
        ? 'and(type.eq.rapport,statut.eq.termine),and(type.eq.devis,statut.eq.accepte)'
        : 'and(type.eq.rapport,statut.eq.termine,or(archive.is.null,archive.eq.false)),and(type.eq.devis,statut.eq.accepte,or(archive.is.null,archive.eq.false))';

      const { data, error } = await supabase
        .from('rapports_travail')
        .select('*, clients(*)')
        .or(archiveFilter)
        .order('date_intervention', { ascending: false });

      if (error) throw error;
      setRapports(data || []);
    } catch (error) {
      console.error('Erreur chargement rapports:', error);
    }
  };

  const loadAbonnements = async () => {
    try {
      const { data, error } = await supabase
        .from('abonnements')
        .select('*, clients(*)')
        .eq('statut', 'actif')
        .order('date_debut', { ascending: false });

      if (error) throw error;
      setAbonnements(data || []);
    } catch (error) {
      console.error('Erreur chargement abonnements:', error);
    }
  };

  const loadClientAbonnement = async (clientId: string, applyTarif = false) => {
    if (!clientId) {
      setClientAbonnement(null);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('abonnements')
        .select('*')
        .eq('client_id', clientId)
        .eq('statut', 'actif')
        .maybeSingle();

      if (error) throw error;
      setClientAbonnement(data);

      if (applyTarif && data && data.tarif_horaire_preferentiel > 0) {
        setFormData(prev => ({
          ...prev,
          tarif_horaire_travail: data.tarif_horaire_preferentiel.toString(),
        }));
      }
    } catch (error) {
      console.error('Erreur chargement abonnement:', error);
      setClientAbonnement(null);
    }
  };

  const handleClientChange = (clientId: string) => {
    setFormData({ ...formData, client_id: clientId, impute_abonnement: false, heures_imputees: '' });
    loadClientAbonnement(clientId, true);
  };

  const generateNumero = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `FAC-${year}${month}-${random}`;
  };

  const ajouterLigneTravail = () => {
    if (!nouvelleLigne.type_travail || !nouvelleLigne.designation || !nouvelleLigne.prix_unitaire) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const quantite = parseFloat(nouvelleLigne.quantite) || 1;
    const prixUnitaire = parseFloat(nouvelleLigne.prix_unitaire) || 0;
    const rabais = parseFloat(nouvelleLigne.rabais_ligne) || 0;
    const montantBrut = quantite * prixUnitaire;
    const montant = rabais > 0 ? montantBrut * (1 - rabais / 100) : montantBrut;

    setLignesTravail([...lignesTravail, {
      type_travail: nouvelleLigne.type_travail,
      designation: nouvelleLigne.designation,
      quantite,
      prix_unitaire: prixUnitaire,
      montant,
      rabais_ligne: rabais,
    }]);

    setNouvelleLigne({
      type_travail: '',
      designation: '',
      quantite: '1',
      prix_unitaire: '',
      rabais_ligne: '',
    });
  };

  const supprimerLigneTravail = (index: number) => {
    setLignesTravail(lignesTravail.filter((_, i) => i !== index));
  };

  const ajouterLigneOption = () => {
    if (!nouvelleOption.titre_option || !nouvelleOption.designation || !nouvelleOption.prix_unitaire) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const quantite = parseFloat(nouvelleOption.quantite) || 1;
    const prixUnitaire = parseFloat(nouvelleOption.prix_unitaire) || 0;
    const montant = quantite * prixUnitaire;

    setLignesOptions([...lignesOptions, {
      titre_option: nouvelleOption.titre_option,
      designation: nouvelleOption.designation,
      quantite,
      prix_unitaire: prixUnitaire,
      montant,
    }]);

    setNouvelleOption({
      titre_option: '',
      designation: '',
      quantite: '1',
      prix_unitaire: '',
    });
  };

  const supprimerLigneOption = (index: number) => {
    setLignesOptions(lignesOptions.filter((_, i) => i !== index));
  };

  const handleImportRapport = async (rapportId: string) => {
    const rapport = rapports.find(r => r.id === rapportId);
    if (!rapport) return;

    setImportedSourceId(rapportId);
    setImportedSourceType(rapport.type === 'devis' ? 'devis' : 'rapport');

    const imputeAbonnement = (rapport as any).impute_abonnement || false;
    const heuresImputees = (rapport as any).heures_imputees?.toString() || '';

    setFormData({
      ...formData,
      client_id: rapport.client_id || '',
      heures_travail: rapport.heures_travail?.toString() || '0',
      distance_km: (rapport as any).distance_km?.toString() || '0',
      tarif_horaire_travail: rapport.tarif_horaire_travail?.toString() || '125',
      description_travaux: rapport.description_travaux,
      rabais_type: (rapport as any).rabais_type || '',
      rabais_valeur: (rapport as any).rabais_valeur?.toString() || '',
      rabais_description: (rapport as any).rabais_description || '',
      impute_abonnement: imputeAbonnement,
      heures_imputees: heuresImputees,
    });

    if (rapport.client_id) {
      loadClientAbonnement(rapport.client_id, true);
    }

    const [lignesRes, optionsRes] = await Promise.all([
      supabase.from('lignes_travail_rapport').select('*').eq('rapport_id', rapportId).order('ordre'),
      supabase.from('lignes_options_rapport').select('*').eq('rapport_id', rapportId).order('ordre'),
    ]);

    if (lignesRes.data) {
      setLignesTravail(lignesRes.data.map(ligne => ({
        type_travail: ligne.type_travail,
        designation: ligne.designation,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix_unitaire,
        montant: ligne.montant,
        rabais_ligne: (ligne as any).rabais_ligne || 0,
      })));
    }

    if (optionsRes.data) {
      setLignesOptions(optionsRes.data.map(option => ({
        titre_option: option.titre_option,
        designation: option.designation,
        quantite: option.quantite,
        prix_unitaire: option.prix_unitaire,
        montant: option.montant,
      })));
    }

    setShowImportModal(false);
  };

  const handleImportAbonnement = (abonnementId: string) => {
    const abonnement = abonnements.find(a => a.id === abonnementId);
    if (!abonnement) return;

    setFormData({
      ...formData,
      client_id: abonnement.client_id || '',
      tarif_horaire_travail: abonnement.tarif_horaire_preferentiel > 0 ? abonnement.tarif_horaire_preferentiel.toString() : formData.tarif_horaire_travail,
      description_travaux: `Abonnement ${abonnement.type_abonnement} - Periode: ${new Date(abonnement.date_debut).toLocaleDateString('fr-CH')} ${abonnement.date_fin ? 'au ' + new Date(abonnement.date_fin).toLocaleDateString('fr-CH') : ''}`,
    });

    if (abonnement.client_id) {
      loadClientAbonnement(abonnement.client_id);
    }

    const lignesAbonnement: typeof lignesTravail = [];

    lignesAbonnement.push({
      type_travail: 'Abonnement',
      designation: `Abonnement ${abonnement.type_abonnement}`,
      quantite: 1,
      prix_unitaire: abonnement.montant_mensuel,
      montant: abonnement.montant_mensuel,
      rabais_ligne: 0,
    });

    if (abonnement.heures_utilisees > 0) {
      const heuresSupplementaires = Math.max(0, abonnement.heures_utilisees - abonnement.heures_incluses);
      if (heuresSupplementaires > 0) {
        lignesAbonnement.push({
          type_travail: 'Heures supplementaires',
          designation: `Heures supplementaires au tarif preferentiel`,
          quantite: heuresSupplementaires,
          prix_unitaire: abonnement.tarif_horaire_preferentiel,
          montant: heuresSupplementaires * abonnement.tarif_horaire_preferentiel,
          rabais_ligne: 0,
        });
      }
    }

    setLignesTravail(lignesAbonnement);
    setShowImportModal(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const heuresTravail = parseFloat(formData.heures_travail) || 0;
      const distanceKm = parseFloat(formData.distance_km) || 0;
      const tarifTravail = parseFloat(formData.tarif_horaire_travail) || 0;
      const fraisDeplacement = calculateTravelFee(distanceKm);
      const montantHeures = (heuresTravail * tarifTravail) + fraisDeplacement;
      const montantLignes = lignesTravail.reduce((sum, ligne) => sum + ligne.montant, 0);
      let montantHT = montantHeures + montantLignes;

      const rabaisValeur = parseFloat(formData.rabais_valeur) || 0;
      let montantRabais = 0;
      if (formData.rabais_type === 'pourcentage' && rabaisValeur > 0) {
        montantRabais = montantHT * (rabaisValeur / 100);
      } else if (formData.rabais_type === 'montant' && rabaisValeur > 0) {
        montantRabais = rabaisValeur;
      }
      montantHT = montantHT - montantRabais;

      const tva = parseFloat(formData.tva);
      const montantTTC = roundToSwissCentime(montantHT * (1 + tva / 100));
      const montantTotal = montantTTC;

      const heuresImputees = formData.impute_abonnement ? (parseFloat(formData.heures_imputees) || 0) : 0;

      const dataToSave = {
        numero_facture: editingFacture ? editingFacture.numero_facture : generateNumero(),
        client_id: formData.client_id || null,
        date_emission: formData.date_emission,
        date_echeance: formData.date_echeance,
        statut: formData.statut,
        heures_travail: heuresTravail,
        distance_km: distanceKm,
        frais_deplacement: fraisDeplacement,
        tarif_horaire_travail: tarifTravail,
        montant_ht: montantHT,
        tva: tva,
        montant_ttc: montantTTC,
        montant_total: montantTotal,
        montant_paye: parseFloat(formData.montant_paye) || 0,
        description_travaux: formData.description_travaux || null,
        notes: formData.notes || null,
        conditions_paiement: formData.conditions_paiement || null,
        signature_client: formData.signature_client || null,
        nom_client_signe: formData.nom_client_signe || null,
        signature_entreprise: formData.signature_entreprise || null,
        rabais_type: formData.rabais_type || null,
        rabais_valeur: rabaisValeur,
        rabais_description: formData.rabais_description || null,
        devise: formData.devise || 'CHF',
        taux_change: formData.taux_change ? parseFloat(formData.taux_change) : null,
        devise_paiement: formData.devise_paiement || null,
        montant_paye_devise_origine: formData.montant_paye_devise_origine ? parseFloat(formData.montant_paye_devise_origine) : null,
        taux_change_paiement: formData.taux_change_paiement ? parseFloat(formData.taux_change_paiement) : null,
        source_id: importedSourceId || null,
        source_type: importedSourceType || 'manuel',
        impute_abonnement: formData.impute_abonnement,
        heures_imputees: heuresImputees,
        abonnement_id: formData.impute_abonnement && clientAbonnement ? clientAbonnement.id : null,
      };

      let factureId: string;

      if (editingFacture) {
        const { error } = await supabase
          .from('factures')
          .update({ ...dataToSave, updated_by: user?.id || null, updated_at: new Date().toISOString() })
          .eq('id', editingFacture.id);

        if (error) throw error;
        factureId = editingFacture.id;

        await supabase.from('lignes_travail_facture').delete().eq('facture_id', factureId);
        await supabase.from('lignes_options_facture').delete().eq('facture_id', factureId);
      } else {
        const { data, error } = await supabase
          .from('factures')
          .insert([{ ...dataToSave, created_by: user?.id || null }])
          .select()
          .single();

        if (error) throw error;
        factureId = data.id;
      }

      if (lignesTravail.length > 0) {
        const lignesAInserer = lignesTravail.map((ligne, index) => ({
          facture_id: factureId,
          type_travail: ligne.type_travail,
          designation: ligne.designation,
          quantite: ligne.quantite,
          prix_unitaire: ligne.prix_unitaire,
          montant: ligne.montant,
          rabais_ligne: ligne.rabais_ligne || 0,
          ordre: index,
        }));

        const { error: lignesError } = await supabase.from('lignes_travail_facture').insert(lignesAInserer);
        if (lignesError) throw lignesError;
      }

      if (lignesOptions.length > 0) {
        const optionsAInserer = lignesOptions.map((option, index) => ({
          facture_id: factureId,
          titre_option: option.titre_option,
          designation: option.designation,
          quantite: option.quantite,
          prix_unitaire: option.prix_unitaire,
          montant: option.montant,
          ordre: index,
        }));

        const { error: optionsError } = await supabase.from('lignes_options_facture').insert(optionsAInserer);
        if (optionsError) throw optionsError;
      }

      if (!editingFacture && importedSourceId && importedSourceType) {
        await supabase
          .from('rapports_travail')
          .update({
            statut: 'facturé',
            updated_at: new Date().toISOString()
          })
          .eq('id', importedSourceId);
      }

      if (formData.impute_abonnement && clientAbonnement && heuresImputees > 0) {
        const oldHeuresImputees = editingFacture?.heures_imputees || 0;
        const heureDiff = heuresImputees - oldHeuresImputees;

        if (heureDiff !== 0) {
          const newHeuresUtilisees = clientAbonnement.heures_utilisees + heureDiff;
          await supabase
            .from('abonnements')
            .update({ heures_utilisees: Math.max(0, newHeuresUtilisees), updated_at: new Date().toISOString() })
            .eq('id', clientAbonnement.id);
        }

        const { data: factureNumero } = await supabase
          .from('factures')
          .select('numero_facture')
          .eq('id', factureId)
          .single();

        await supabase.from('interventions_abonnement').upsert({
          abonnement_id: clientAbonnement.id,
          facture_id: factureId,
          heures_utilisees: heuresImputees,
          description: formData.description_travaux?.substring(0, 200) || 'Facture',
          document_numero: factureNumero?.numero_facture || factureId.substring(0, 8),
          document_type: 'facture',
        }, { onConflict: 'facture_id' });
      } else if (editingFacture?.impute_abonnement && !formData.impute_abonnement) {
        const oldHeuresImputees = editingFacture.heures_imputees || 0;
        if (oldHeuresImputees > 0 && editingFacture.abonnement_id) {
          const { data: aboData } = await supabase
            .from('abonnements')
            .select('heures_utilisees')
            .eq('id', editingFacture.abonnement_id)
            .single();

          if (aboData) {
            const newHeures = Math.max(0, aboData.heures_utilisees - oldHeuresImputees);
            await supabase
              .from('abonnements')
              .update({ heures_utilisees: newHeures, updated_at: new Date().toISOString() })
              .eq('id', editingFacture.abonnement_id);
          }
        }
        await supabase.from('interventions_abonnement').delete().eq('facture_id', factureId);
      }

      setShowModal(false);
      setEditingFacture(null);
      setImportedSourceId(null);
      setImportedSourceType(null);
      resetForm();
      loadFactures();
    } catch (error) {
      console.error('Erreur sauvegarde facture:', error);
      alert('Erreur lors de la sauvegarde de la facture');
    }
  };

  const handleEdit = async (facture: any) => {
    setEditingFacture(facture);
    setFormData({
      client_id: facture.client_id || '',
      date_emission: facture.date_emission.split('T')[0],
      date_echeance: facture.date_echeance.split('T')[0],
      statut: facture.statut,
      heures_travail: facture.heures_travail?.toString() || '0',
      distance_km: (facture as any).distance_km?.toString() || '0',
      tarif_horaire_travail: facture.tarif_horaire_travail?.toString() || '125',
      tva: facture.tva.toString(),
      montant_paye: facture.montant_paye.toString(),
      description_travaux: facture.description_travaux || '',
      notes: facture.notes || '',
      conditions_paiement: facture.conditions_paiement || 'Payable a 30 jours',
      nom_client_signe: facture.nom_client_signe || '',
      signature_client: facture.signature_client || '',
      signature_entreprise: facture.signature_entreprise || '',
      rabais_type: facture.rabais_type || '',
      rabais_valeur: facture.rabais_valeur?.toString() || '',
      rabais_description: facture.rabais_description || '',
      devise: facture.devise || 'CHF',
      taux_change: facture.taux_change?.toString() || '',
      devise_paiement: facture.devise_paiement || '',
      montant_paye_devise_origine: facture.montant_paye_devise_origine?.toString() || '',
      taux_change_paiement: facture.taux_change_paiement?.toString() || '',
      impute_abonnement: facture.impute_abonnement || false,
      heures_imputees: facture.heures_imputees?.toString() || '',
    });

    if (facture.client_id) {
      loadClientAbonnement(facture.client_id);
    }

    const [lignesRes, optionsRes] = await Promise.all([
      supabase.from('lignes_travail_facture').select('*').eq('facture_id', facture.id).order('ordre'),
      supabase.from('lignes_options_facture').select('*').eq('facture_id', facture.id).order('ordre'),
    ]);

    if (lignesRes.data) {
      setLignesTravail(lignesRes.data.map(ligne => ({
        type_travail: ligne.type_travail,
        designation: ligne.designation,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix_unitaire,
        montant: ligne.montant,
        rabais_ligne: (ligne as any).rabais_ligne || 0,
      })));
    }

    if (optionsRes.data) {
      setLignesOptions(optionsRes.data.map(option => ({
        titre_option: option.titre_option,
        designation: option.designation,
        quantite: option.quantite,
        prix_unitaire: option.prix_unitaire,
        montant: option.montant,
      })));
    }

    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Etes-vous sur de vouloir supprimer cette facture ?')) return;

    try {
      const { error } = await supabase.from('factures').delete().eq('id', id);
      if (error) throw error;
      loadFactures();
    } catch (error) {
      console.error('Erreur suppression facture:', error);
      alert('Erreur lors de la suppression de la facture');
    }
  };

  const handleMarkAsPaid = async (facture: FactureWithClient) => {
    try {
      const { error } = await supabase
        .from('factures')
        .update({
          statut: 'payee',
          montant_paye: facture.montant_ttc,
          updated_at: new Date().toISOString()
        })
        .eq('id', facture.id);

      if (error) throw error;
      loadFactures();
    } catch (error) {
      console.error('Erreur mise a jour facture:', error);
    }
  };

  const handleOpenPayment = (facture: FactureWithClient) => {
    setSelectedFactureForPayment(facture);
    setShowPaymentModal(true);
  };

  const handleOpenAcompte = (facture: FactureWithClient, mode: 'acompte' | 'solde') => {
    setSelectedFactureForAcompte(facture);
    setAcompteMode(mode);
    setShowAcompteModal(true);
  };

  const handleOpenUnsplit = async (facture: FactureWithClient) => {
    const children = getChildFactures(facture.id);
    const hasPayments = children.some(cf => cf.montant_paye > 0);
    if (hasPayments) {
      addToast('error', 'Impossible : un ou plusieurs acomptes ont deja ete payes');
      return;
    }

    const childIds = children.map(c => c.id);
    let emailCount = 0;
    if (childIds.length > 0) {
      const { count } = await supabase
        .from('emails_log')
        .select('*', { count: 'exact', head: true })
        .eq('document_type', 'facture')
        .in('document_id', childIds);
      emailCount = count || 0;
    }

    setUnsplitEmailsSent(emailCount);
    setSelectedFactureForUnsplit(facture);
    setShowUnsplitModal(true);
  };

  const handleConfirmUnsplit = async () => {
    if (!selectedFactureForUnsplit) return;
    const facture = selectedFactureForUnsplit;
    const children = getChildFactures(facture.id);

    try {
      await supabase.from('historique_factures').insert({
        facture_id: facture.id,
        action: 'defaire_fractionnement',
        details: {
          factures_supprimees: children.map(cf => ({
            id: cf.id,
            numero_facture: cf.numero_facture,
            type: cf.est_acompte ? `Acompte n.${cf.numero_acompte}` : cf.est_facture_solde ? 'Solde' : 'Enfant',
            montant_ht: cf.montant_ht,
            montant_ttc: cf.montant_ttc,
            statut: cf.statut,
            devise: cf.devise,
            pourcentage_acompte: cf.pourcentage_acompte,
            montant_acompte_libre: cf.montant_acompte_libre,
            date_emission: cf.date_emission,
            date_echeance: cf.date_echeance,
          })),
        },
        created_by: user?.id || null,
      });

      for (const child of children) {
        await supabase.from('factures').delete().eq('id', child.id);
      }

      await supabase.from('factures').update({
        est_fractionnee: false,
        updated_at: new Date().toISOString(),
      }).eq('id', facture.id);

      setShowUnsplitModal(false);
      setSelectedFactureForUnsplit(null);
      addToast('success', 'Fractionnement annule avec succes');
      loadFactures();
    } catch (error) {
      console.error('Erreur annulation fractionnement:', error);
      addToast('error', 'Erreur lors de l\'annulation du fractionnement');
    }
  };

  const handleOpenHistorique = (facture: FactureWithClient) => {
    setSelectedFactureForHistorique(facture);
    setShowHistoriqueModal(true);
  };

  const handleViewRecapPDF = async (facture: FactureWithClient) => {
    try {
      const children = getChildFactures(facture.id);
      const childIds = children.map(c => c.id);
      const { data: paiements } = await supabase
        .from('paiements')
        .select('facture_id, montant, date_paiement, methode')
        .in('facture_id', childIds.length > 0 ? childIds : ['00000000-0000-0000-0000-000000000000'])
        .order('date_paiement', { ascending: true });
      setRecapPaiements(paiements || []);
      setSelectedFactureForRecap(facture);
      setShowRecapModal(true);
    } catch (error) {
      console.error('Erreur chargement paiements:', error);
    }
  };

  const handleDownloadRecapPDF = async () => {
    if (!recapRef.current || !selectedFactureForRecap) return;
    setGeneratingPDF(true);
    try {
      const fileName = buildPDFFileName('recapitulatif', selectedFactureForRecap.clients?.nom_entreprise, formatDateForFile(new Date()));
      await generatePDFFromPages(recapRef.current, fileName);
    } catch (error) {
      console.error('Erreur generation PDF:', error);
      alert('Erreur lors de la generation du PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const getChildFactures = (factureId: string): FactureWithClient[] => {
    return facturesLiees[factureId] || [];
  };

  const getParentFacture = (parentId: string | null | undefined): FactureWithClient | undefined => {
    if (!parentId) return undefined;
    return factures.find(f => f.id === parentId);
  };

  const handleMarkAsSent = async (facture: FactureWithClient) => {
    try {
      const { error } = await supabase
        .from('factures')
        .update({
          statut: 'envoyee',
          updated_at: new Date().toISOString()
        })
        .eq('id', facture.id);

      if (error) throw error;
      loadFactures();
    } catch (error) {
      console.error('Erreur mise a jour facture:', error);
    }
  };

  const handleArchive = async (facture: FactureWithClient) => {
    try {
      const { error } = await supabase
        .from('factures')
        .update({
          archive: true,
          date_archivage: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', facture.id);

      if (error) throw error;
      loadFactures();
    } catch (error) {
      console.error('Erreur archivage facture:', error);
    }
  };

  const handleUnarchive = async (facture: FactureWithClient) => {
    try {
      const { error } = await supabase
        .from('factures')
        .update({
          archive: false,
          date_archivage: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', facture.id);

      if (error) throw error;
      loadFactures();
    } catch (error) {
      console.error('Erreur desarchivage facture:', error);
    }
  };

  const resetForm = () => {
    const today = new Date().toISOString().split('T')[0];
    const echeance = new Date();
    echeance.setDate(echeance.getDate() + 30);

    setFormData({
      client_id: '',
      date_emission: today,
      date_echeance: echeance.toISOString().split('T')[0],
      statut: 'brouillon',
      heures_travail: '',
      distance_km: '',
      tarif_horaire_travail: '125',
      tva: '8.1',
      montant_paye: '0',
      description_travaux: '',
      notes: '',
      conditions_paiement: 'Payable a 30 jours',
      nom_client_signe: '',
      signature_client: '',
      signature_entreprise: '',
      rabais_type: '',
      rabais_valeur: '',
      rabais_description: '',
      devise: 'CHF',
      taux_change: '',
      devise_paiement: '',
      montant_paye_devise_origine: '',
      taux_change_paiement: '',
      impute_abonnement: false,
      heures_imputees: '',
    });
    setClientAbonnement(null);
    setLignesTravail([]);
    setNouvelleLigne({
      type_travail: '',
      designation: '',
      quantite: '1',
      prix_unitaire: '',
    });
    setLignesOptions([]);
    setNouvelleOption({
      titre_option: '',
      designation: '',
      quantite: '1',
      prix_unitaire: '',
    });
  };

  const handleViewPDF = (facture: FactureWithClient) => {
    setSelectedFactureForPDF(facture);
    setShowPDFModal(true);
  };

  const handleSendEmail = async (facture: FactureWithClient) => {
    if (!facture.clients?.email) {
      addToast('warning', 'Ce client n\'a pas d\'adresse email');
      return;
    }
    if (!pdfRef.current) return;

    setSendingEmail(true);
    try {
      const result = await sendDocumentEmail({
        pdfContainer: pdfRef.current,
        document_type: 'facture',
        document_id: facture.id,
        document_numero: facture.numero_facture,
        destinataire_email: facture.clients.email,
        destinataire_nom: facture.clients.nom_entreprise || '',
        montant: facture.montant_ttc?.toFixed(2) || '0.00',
        devise: (facture as any).devise || 'CHF',
        pdf_filename: buildPDFFileName('facture', facture.clients?.nom_entreprise, formatDateForFile(new Date(facture.date_emission))),
        cci_email: cciEnabled ? 'info@certecservice.ch' : undefined,
      });
      addToast(result.success ? 'success' : 'error', result.message);
      setEmailRefreshKey(k => k + 1);
    } catch (error) {
      addToast('error', 'Erreur lors de l\'envoi de l\'email');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendRappel = (facture: FactureWithClient) => {
    const echeance = new Date(facture.date_echeance);
    const today = new Date();
    const joursRetard = Math.ceil((today.getTime() - echeance.getTime()) / (1000 * 60 * 60 * 24));

    if (joursRetard <= 0) {
      alert('Cette facture n\'est pas encore en retard');
      return;
    }

    const nombreRappels = facture.nombre_rappels || 0;

    if (nombreRappels >= 2) {
      alert('Le nombre maximum de rappels (2) a ete atteint pour cette facture');
      return;
    }

    const type: 'premier' | 'deuxieme' = nombreRappels === 0 ? 'premier' : 'deuxieme';
    setTypeRappel(type);
    setSelectedFactureForRappel(facture);
    setShowRappelModal(true);
  };

  const handleConfirmRappel = async () => {
    if (!selectedFactureForRappel) return;

    try {
      const nombreRappels = (selectedFactureForRappel.nombre_rappels || 0) + 1;
      const fraisRappel = typeRappel === 'deuxieme' ? 30 : 0;

      const updateData: any = {
        nombre_rappels: nombreRappels,
        updated_at: new Date().toISOString()
      };

      if (typeRappel === 'premier') {
        updateData.date_premier_rappel = new Date().toISOString();
      } else {
        updateData.date_deuxieme_rappel = new Date().toISOString();
        updateData.frais_rappel = (selectedFactureForRappel.frais_rappel || 0) + fraisRappel;
        updateData.montant_ttc = selectedFactureForRappel.montant_ttc + fraisRappel;
      }

      const { error } = await supabase
        .from('factures')
        .update(updateData)
        .eq('id', selectedFactureForRappel.id);

      if (error) throw error;

      await loadFactures();
      addToast('success', `${typeRappel === 'premier' ? '1er' : '2e'} rappel enregistre`);
    } catch (error) {
      console.error('Erreur enregistrement rappel:', error);
      addToast('error', 'Erreur lors de l\'enregistrement du rappel');
    }
  };

  const handleDownloadRappelPDF = async () => {
    if (!pdfRef.current || !selectedFactureForRappel) return;

    setGeneratingPDF(true);
    try {
      const prefix = `rappel${typeRappel === 'deuxieme' ? '2' : ''}`;
      const fileName = buildPDFFileName(prefix, selectedFactureForRappel.clients?.nom_entreprise, formatDateForFile(new Date()));
      await generatePDFFromPages(pdfRef.current, fileName);
    } catch (error) {
      console.error('Erreur generation PDF:', error);
      addToast('error', 'Erreur lors de la generation du PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const handleSendRappelEmail = async () => {
    if (!pdfRef.current || !selectedFactureForRappel) return;

    if (!selectedFactureForRappel.clients?.email) {
      addToast('warning', 'Ce client n\'a pas d\'adresse email');
      return;
    }

    setSendingEmail(true);
    try {
      const echeance = new Date(selectedFactureForRappel.date_echeance);
      const joursRetard = Math.ceil((new Date().getTime() - echeance.getTime()) / (1000 * 60 * 60 * 24));
      const montantDu = selectedFactureForRappel.montant_ttc - selectedFactureForRappel.montant_paye;
      const fraisRappelMontant = typeRappel === 'deuxieme' ? 30 : 0;
      const totalAvecFrais = montantDu + fraisRappelMontant;
      const prefix = `rappel${typeRappel === 'deuxieme' ? '2' : ''}`;

      const result = await sendDocumentEmail({
        pdfContainer: pdfRef.current,
        document_type: typeRappel === 'premier' ? 'rappel_1' : 'rappel_2',
        document_id: selectedFactureForRappel.id,
        document_numero: selectedFactureForRappel.numero_facture,
        destinataire_email: selectedFactureForRappel.clients.email,
        destinataire_nom: selectedFactureForRappel.clients.nom_entreprise || '',
        montant: montantDu.toFixed(2),
        devise: (selectedFactureForRappel as any).devise || 'CHF',
        pdf_filename: buildPDFFileName(prefix, selectedFactureForRappel.clients?.nom_entreprise, formatDateForFile(new Date())),
        jours_retard: joursRetard,
        frais_rappel: fraisRappelMontant,
        nouveau_total: totalAvecFrais,
        cci_email: cciEnabled ? 'info@certecservice.ch' : undefined,
      });
      addToast(result.success ? 'success' : 'error', result.message);
      setEmailRefreshKey(k => k + 1);
    } catch (error) {
      addToast('error', 'Erreur lors de l\'envoi de l\'email');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!pdfRef.current || !selectedFactureForPDF) return;

    setGeneratingPDF(true);
    try {
      const date = new Date(selectedFactureForPDF.date_emission);
      const fileName = buildPDFFileName('facture', selectedFactureForPDF.clients?.nom_entreprise, formatDateForFile(date));
      await generatePDFFromPages(pdfRef.current, fileName);
    } catch (error) {
      console.error('Erreur generation PDF:', error);
      alert('Erreur lors de la generation du PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const getStatusBadge = (statut: string) => {
    const config = STATUS_CONFIG[statut as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.brouillon;
    const Icon = config.icon;
    const colorClasses: Record<string, string> = {
      gray: 'bg-gray-100 text-gray-800',
      blue: 'bg-blue-100 text-blue-800',
      green: 'bg-green-100 text-green-800',
      red: 'bg-red-100 text-red-800',
      orange: 'bg-orange-100 text-orange-800',
    };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${colorClasses[config.color]}`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </span>
    );
  };

  const activeFactures = factures.filter(f => !f.archive);
  const archivedFactures = factures.filter(f => f.archive);

  const filteredFactures = (showArchived ? archivedFactures : activeFactures).filter(facture => {
    const numeroFacture = facture.numero_facture || '';
    const clientName = facture.clients?.nom_entreprise || '';
    return numeroFacture.toLowerCase().includes(searchTerm.toLowerCase()) ||
      clientName.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const facturesByStatus = {
    brouillon: filteredFactures.filter(f => f.statut === 'brouillon'),
    envoyee: filteredFactures.filter(f => f.statut === 'envoyee'),
    en_retard: filteredFactures.filter(f => f.statut === 'en_retard' || (f.statut === 'envoyee' && new Date(f.date_echeance) < new Date())),
    partiellement_payee: filteredFactures.filter(f => f.statut === 'partiellement_payee'),
    payee: filteredFactures.filter(f => f.statut === 'payee'),
  };

  const facturesOuvertes = activeFactures.filter(f => (f.statut === 'envoyee' || f.statut === 'en_retard' || f.statut === 'partiellement_payee') && !f.est_fractionnee);
  const facturesEnRetard = activeFactures.filter(f => {
    const echeance = new Date(f.date_echeance);
    return (f.statut === 'envoyee' || f.statut === 'partiellement_payee') && echeance < new Date() && !f.est_fractionnee;
  });
  const totalOuvert = facturesOuvertes.reduce((sum, f) => sum + (f.montant_ttc - f.montant_paye), 0);
  const totalEnRetard = facturesEnRetard.reduce((sum, f) => sum + (f.montant_ttc - f.montant_paye), 0);

  const sortedByEcheance = [...facturesOuvertes].sort((a, b) =>
    new Date(a.date_echeance).getTime() - new Date(b.date_echeance).getTime()
  );

  const renderFactureCard = (facture: FactureWithClient, compact = false) => {
    const reste = facture.montant_ttc - facture.montant_paye;
    const echeance = new Date(facture.date_echeance);
    const isOverdue = echeance < new Date() && facture.statut !== 'payee' && facture.statut !== 'annulee';
    const childFactures = getChildFactures(facture.id);
    const parentFacture = getParentFacture(facture.facture_parent_id);
    const progressPercent = facture.montant_ttc > 0 ? Math.min((facture.montant_paye / facture.montant_ttc) * 100, 100) : 0;
    const isFractionnee = facture.est_fractionnee === true;

    const fractionneeProgress = isFractionnee && childFactures.length > 0
      ? (() => {
          const totalPaye = childFactures.reduce((sum, cf) => sum + cf.montant_paye, 0);
          return facture.montant_ttc > 0 ? Math.min((totalPaye / facture.montant_ttc) * 100, 100) : 0;
        })()
      : 0;

    return (
      <div
        key={facture.id}
        className={`rounded-lg border p-4 hover:shadow-md transition-all ${compact ? '' : 'mb-3'} ${
          isFractionnee
            ? 'bg-gray-50 border-dashed border-gray-300 opacity-80'
            : isOverdue
              ? 'border-red-300 bg-red-50'
              : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex justify-between items-start mb-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className={`font-semibold truncate ${isFractionnee ? 'text-gray-500' : 'text-gray-900'}`}>{facture.numero_facture}</p>
              {facture.est_acompte && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                  <Receipt className="w-3 h-3" />
                  AC{facture.numero_acompte || ''}
                </span>
              )}
              {facture.est_facture_solde && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-bold rounded bg-teal-100 text-teal-800">
                  SOLDE
                </span>
              )}
              {isFractionnee && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-bold rounded bg-gray-200 text-gray-600">
                  <Split className="w-3 h-3" />
                  Fractionnee
                </span>
              )}
            </div>
            <p className="text-sm text-gray-600 truncate">{facture.clients?.nom_entreprise || 'N/A'}</p>
          </div>
          <div className="flex gap-1 ml-2 flex-shrink-0">
            {!isFractionnee && facture.statut === 'brouillon' && (
              <button onClick={() => handleMarkAsSent(facture)} className="text-blue-600 hover:text-blue-800 p-1" title="Envoyer">
                <Clock className="w-4 h-4" />
              </button>
            )}
            {!isFractionnee && (facture.statut === 'envoyee' || facture.statut === 'en_retard' || facture.statut === 'partiellement_payee') && (
              <>
                <button onClick={() => handleOpenPayment(facture)} className="text-green-600 hover:text-green-800 p-1" title="Paiement">
                  <Banknote className="w-4 h-4" />
                </button>
                {!facture.est_acompte && !facture.est_facture_solde && (
                  <button onClick={() => handleOpenAcompte(facture, 'acompte')} className="text-blue-600 hover:text-blue-800 p-1" title="Generer acompte">
                    <Split className="w-4 h-4" />
                  </button>
                )}
                {(() => {
                  const echeance = new Date(facture.date_echeance);
                  const joursRetard = Math.ceil((new Date().getTime() - echeance.getTime()) / (1000 * 60 * 60 * 24));
                  const nombreRappels = facture.nombre_rappels || 0;
                  return joursRetard > 0 ? (
                    <button
                      onClick={() => handleSendRappel(facture)}
                      className={`${nombreRappels === 0 ? 'text-orange-600 hover:text-orange-800' : nombreRappels === 1 ? 'text-red-600 hover:text-red-800' : 'text-gray-400 hover:text-gray-600'} p-1`}
                      title={nombreRappels === 0 ? 'Envoyer 1er rappel' : nombreRappels === 1 ? 'Envoyer 2e rappel' : 'Voir dans Rappels'}
                    >
                      <Bell className="w-4 h-4" />
                    </button>
                  ) : null;
                })()}
              </>
            )}
            {isFractionnee && childFactures.length > 0 && (
              <>
                <button onClick={() => handleViewRecapPDF(facture)} className="text-amber-600 hover:text-amber-800 p-1" title="Recapitulatif PDF">
                  <FileText className="w-4 h-4" />
                </button>
                {childFactures.some(cf => cf.montant_paye > 0) ? (
                  <button className="text-gray-300 cursor-not-allowed p-1" title="Impossible : un ou plusieurs acomptes ont deja ete payes">
                    <Undo2 className="w-4 h-4" />
                  </button>
                ) : (
                  <button onClick={() => handleOpenUnsplit(facture)} className="text-red-500 hover:text-red-700 p-1" title="Defaire le fractionnement">
                    <Undo2 className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => handleOpenHistorique(facture)} className="text-gray-500 hover:text-gray-700 p-1" title="Historique">
                  <History className="w-4 h-4" />
                </button>
              </>
            )}
            {!isFractionnee && (facture.statut === 'brouillon' && !facture.est_acompte && !facture.est_facture_solde) && (
              <button onClick={() => handleOpenAcompte(facture, 'acompte')} className="text-blue-600 hover:text-blue-800 p-1" title="Generer acompte">
                <Split className="w-4 h-4" />
              </button>
            )}
            <button onClick={() => handleViewPDF(facture)} className="text-gray-600 hover:text-gray-800 p-1" title="PDF">
              <Eye className="w-4 h-4" />
            </button>
            <button onClick={() => handleEdit(facture)} className="text-blue-600 hover:text-blue-800 p-1" title="Modifier">
              <Edit className="w-4 h-4" />
            </button>
            {showArchived ? (
              <button onClick={() => handleUnarchive(facture)} className="text-green-600 hover:text-green-800 p-1" title="Desarchiver">
                <RotateCcw className="w-4 h-4" />
              </button>
            ) : facture.statut === 'payee' ? (
              <button onClick={() => handleArchive(facture)} className="text-gray-600 hover:text-gray-800 p-1" title="Archiver">
                <Archive className="w-4 h-4" />
              </button>
            ) : null}
            <button onClick={() => handleDelete(facture.id)} className="text-red-600 hover:text-red-800 p-1" title="Supprimer">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isFractionnee && childFactures.length > 0 && (
          <div className="mb-2">
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="text-gray-500">Paiements globaux</span>
              <span className="font-semibold text-gray-600">{fractionneeProgress.toFixed(0)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div className="bg-green-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${fractionneeProgress}%` }} />
            </div>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {childFactures.map(cf => {
                const cfColor = cf.statut === 'payee' ? 'bg-green-100 text-green-700' : cf.statut === 'en_retard' || (cf.statut === 'envoyee' && new Date(cf.date_echeance) < new Date()) ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700';
                return (
                  <span key={cf.id} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs rounded font-medium ${cfColor}`}>
                    {cf.est_acompte && <Receipt className="w-2.5 h-2.5" />}
                    {cf.est_facture_solde ? 'Solde' : `AC${cf.numero_acompte || ''}`}: {cf.montant_ttc.toFixed(0)}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {!isFractionnee && facture.montant_paye > 0 && facture.statut !== 'payee' && (
          <div className="mb-2">
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="text-gray-500">Paiement</span>
              <span className="font-semibold text-gray-700">{progressPercent.toFixed(0)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div className="bg-green-600 h-1.5 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        )}

        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Emission:</span>
            <span>{new Date(facture.date_emission).toLocaleDateString('fr-CH')}</span>
          </div>
          {!isFractionnee && (
            <div className={`flex justify-between ${isOverdue ? 'text-red-600 font-semibold' : ''}`}>
              <span className={isOverdue ? '' : 'text-gray-500'}>Echeance:</span>
              <span>{new Date(facture.date_echeance).toLocaleDateString('fr-CH')}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-gray-100 mt-2">
            <span className={`font-semibold ${isFractionnee ? 'text-gray-500' : 'text-gray-700'}`}>{isFractionnee ? 'Total global:' : 'Total:'}</span>
            <span className={`font-bold ${isFractionnee ? 'text-gray-500' : 'text-green-700'}`}>{facture.montant_ttc.toFixed(2)} CHF</span>
          </div>
          {!isFractionnee && reste > 0 && facture.statut !== 'payee' && (
            <div className="flex justify-between text-orange-600">
              <span>Reste:</span>
              <span className="font-semibold">{reste.toFixed(2)} CHF</span>
            </div>
          )}
          {isFractionnee && childFactures.length > 0 && (() => {
            const totalPayeEnfants = childFactures.reduce((sum, cf) => sum + cf.montant_paye, 0);
            const resteGlobal = facture.montant_ttc - totalPayeEnfants;
            return resteGlobal > 0 ? (
              <div className="flex justify-between text-gray-500">
                <span>Reste a encaisser:</span>
                <span className="font-semibold">{resteGlobal.toFixed(2)} CHF</span>
              </div>
            ) : null;
          })()}
          {(facture.nombre_rappels || 0) > 0 && (
            <div className="flex items-center gap-1 pt-2 mt-2 border-t border-gray-100 text-xs">
              <Bell className="w-3 h-3 text-red-600" />
              <span className="text-red-600 font-semibold">
                {facture.nombre_rappels} rappel{(facture.nombre_rappels || 0) > 1 ? 's' : ''}
              </span>
              {(facture.frais_rappel || 0) > 0 && (
                <span className="text-red-600">
                  (+{facture.frais_rappel.toFixed(2)} CHF frais)
                </span>
              )}
            </div>
          )}

          {parentFacture && (
            <div className="flex items-center gap-1 pt-2 mt-2 border-t border-gray-100 text-xs text-gray-500">
              <Link2 className="w-3 h-3" />
              <span>Liee a: {parentFacture.numero_facture}</span>
            </div>
          )}

          {!isFractionnee && childFactures.length > 0 && (
            <div className="pt-2 mt-2 border-t border-gray-100">
              <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                <Link2 className="w-3 h-3" />
                Factures liees:
              </p>
              <div className="flex flex-wrap gap-1">
                {childFactures.map(cf => (
                  <span key={cf.id} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs rounded ${cf.est_acompte ? 'bg-blue-50 text-blue-700' : cf.est_facture_solde ? 'bg-teal-50 text-teal-700' : 'bg-gray-100 text-gray-600'}`}>
                    {cf.est_acompte && <Receipt className="w-2.5 h-2.5" />}
                    {cf.numero_facture}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!facture.est_acompte && !facture.est_facture_solde && childFactures.length > 0 && (() => {
            const acomptesPayes = childFactures
              .filter(cf => cf.est_acompte && cf.statut === 'payee')
              .reduce((sum, cf) => sum + cf.montant_ttc, 0);
            const hasSolde = childFactures.some(cf => cf.est_facture_solde);
            return acomptesPayes > 0 && !hasSolde ? (
              <button
                onClick={() => handleOpenAcompte(facture, 'solde')}
                className="w-full mt-2 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-teal-50 text-teal-700 rounded-lg hover:bg-teal-100 transition-colors text-xs font-semibold border border-teal-200"
              >
                <Receipt className="w-3.5 h-3.5" />
                Generer facture de solde
              </button>
            ) : null;
          })()}
        </div>
      </div>
    );
  };

  const renderKanbanColumn = (title: string, status: string, items: FactureWithClient[], color: string) => {
    const total = items.filter(f => !f.est_fractionnee).reduce((sum, f) => sum + (f.montant_ttc - f.montant_paye), 0);
    const colorClasses: Record<string, { bg: string; border: string; text: string }> = {
      gray: { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-700' },
      blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
      red: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700' },
      orange: { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700' },
      green: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700' },
    };
    const classes = colorClasses[color] || colorClasses.gray;

    return (
      <div className={`flex flex-col rounded-xl ${classes.bg} border ${classes.border} min-w-[280px] max-w-[320px] flex-1`}>
        <div className={`p-3 border-b ${classes.border}`}>
          <div className="flex items-center justify-between mb-1">
            <h3 className={`font-semibold ${classes.text}`}>{title}</h3>
            <span className={`text-xs font-bold px-2 py-1 rounded-full ${classes.bg} ${classes.text}`}>
              {items.length}
            </span>
          </div>
          {status !== 'payee' && total > 0 && (
            <p className={`text-sm ${classes.text}`}>{total.toFixed(2)} CHF</p>
          )}
        </div>
        <div className="flex-1 p-2 overflow-y-auto max-h-[calc(100vh-380px)] space-y-2">
          {items.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-8">Aucune facture</p>
          ) : (
            items.map(facture => renderFactureCard(facture, true))
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Factures ouvertes</p>
              <p className="text-xl font-bold text-gray-900">{facturesOuvertes.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-2 rounded-lg">
              <DollarSign className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total a recevoir</p>
              <p className="text-xl font-bold text-green-700">{totalOuvert.toFixed(2)} CHF</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-red-100 p-2 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">En retard</p>
              <p className="text-xl font-bold text-red-700">{facturesEnRetard.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-gray-100 p-2 rounded-lg">
              <Archive className="w-5 h-5 text-gray-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Archives</p>
              <p className="text-xl font-bold text-gray-700">{archivedFactures.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-3 flex-wrap flex-1">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Rechercher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>
          <div className="flex border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-2 text-sm flex items-center gap-1 ${viewMode === 'kanban' ? 'bg-green-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
            >
              <LayoutGrid className="w-4 h-4" />
              Kanban
            </button>
            <button
              onClick={() => setViewMode('liste')}
              className={`px-3 py-2 text-sm flex items-center gap-1 ${viewMode === 'liste' ? 'bg-green-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
            >
              <List className="w-4 h-4" />
              Liste
            </button>
            <button
              onClick={() => setViewMode('echeancier')}
              className={`px-3 py-2 text-sm flex items-center gap-1 ${viewMode === 'echeancier' ? 'bg-green-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
            >
              <Calendar className="w-4 h-4" />
              Echeancier
            </button>
          </div>
          <button
            onClick={() => setShowArchived(!showArchived)}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors ${showArchived ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
          >
            <Archive className="w-4 h-4" />
            {showArchived ? 'Voir actives' : 'Archives'}
            {archivedFactures.length > 0 && !showArchived && (
              <span className="bg-gray-600 text-white text-xs px-1.5 py-0.5 rounded-full">{archivedFactures.length}</span>
            )}
          </button>
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingFacture(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-green-800 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nouvelle facture
        </button>
      </div>

      {showArchived && (
        <div className="bg-gray-100 border border-gray-300 rounded-lg p-3 flex items-center gap-2">
          <Archive className="w-5 h-5 text-gray-600" />
          <span className="text-gray-700 font-medium">Mode Archives - {archivedFactures.length} facture(s) archivee(s)</span>
        </div>
      )}

      {viewMode === 'kanban' && !showArchived ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {renderKanbanColumn('Brouillons', 'brouillon', facturesByStatus.brouillon, 'gray')}
          {renderKanbanColumn('Envoyees', 'envoyee', facturesByStatus.envoyee.filter(f => new Date(f.date_echeance) >= new Date()), 'blue')}
          {renderKanbanColumn('En retard', 'en_retard', facturesByStatus.en_retard, 'red')}
          {renderKanbanColumn('Partiellement payees', 'partiellement_payee', facturesByStatus.partiellement_payee, 'orange')}
          {renderKanbanColumn('Payees', 'payee', facturesByStatus.payee, 'green')}
        </div>
      ) : viewMode === 'echeancier' && !showArchived ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-4 bg-gray-50 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Echeancier des factures
            </h3>
          </div>
          <div className="divide-y divide-gray-200">
            {sortedByEcheance.length === 0 ? (
              <div className="p-8 text-center text-gray-500">Aucune facture en attente</div>
            ) : (
              sortedByEcheance.map((facture) => {
                const echeance = new Date(facture.date_echeance);
                const today = new Date();
                const daysLeft = Math.ceil((echeance.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                const isOverdue = daysLeft < 0;
                const reste = facture.montant_ttc - facture.montant_paye;

                return (
                  <div key={facture.id} className={`p-4 flex items-center justify-between ${isOverdue ? 'bg-red-50' : ''}`}>
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${isOverdue ? 'bg-red-100' : 'bg-blue-100'}`}>
                        <span className={`text-lg font-bold ${isOverdue ? 'text-red-600' : 'text-blue-600'}`}>
                          {Math.abs(daysLeft)}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900">{facture.numero_facture}</p>
                          {facture.est_acompte && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                              <Receipt className="w-3 h-3" />
                              AC{facture.numero_acompte || ''}
                            </span>
                          )}
                          {facture.est_facture_solde && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-bold rounded bg-teal-100 text-teal-800">
                              SOLDE
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">{facture.clients?.nom_entreprise}</p>
                        <p className={`text-xs ${isOverdue ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
                          {isOverdue ? `${Math.abs(daysLeft)} jours de retard` : `${daysLeft} jours restants`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="font-bold text-gray-900">{reste.toFixed(2)} CHF</p>
                        <p className="text-xs text-gray-500">Echeance: {echeance.toLocaleDateString('fr-CH')}</p>
                        {facture.montant_paye > 0 && (
                          <p className="text-xs text-green-600">Paye: {facture.montant_paye.toFixed(2)} CHF</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {(() => {
                          const echeanceDate = new Date(facture.date_echeance);
                          const joursRetard = Math.ceil((new Date().getTime() - echeanceDate.getTime()) / (1000 * 60 * 60 * 24));
                          const nombreRappels = facture.nombre_rappels || 0;
                          return joursRetard > 0 ? (
                            <button
                              onClick={() => handleSendRappel(facture)}
                              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-white ${
                                nombreRappels === 0 ? 'bg-orange-600 hover:bg-orange-700' :
                                nombreRappels === 1 ? 'bg-red-600 hover:bg-red-700' :
                                'bg-gray-400 hover:bg-gray-500'
                              }`}
                              title={nombreRappels === 0 ? 'Envoyer 1er rappel' : nombreRappels === 1 ? 'Envoyer 2e rappel' : 'Voir dans Rappels'}
                            >
                              <Bell className="w-4 h-4" />
                              {nombreRappels < 2 ? `Rappel ${nombreRappels + 1}` : 'Rappels'}
                            </button>
                          ) : null;
                        })()}
                        <button
                          onClick={() => handleOpenPayment(facture)}
                          className="flex items-center gap-1 bg-green-600 text-white px-3 py-1.5 rounded-lg hover:bg-green-700 text-sm"
                          title="Enregistrer un paiement"
                        >
                          <Banknote className="w-4 h-4" />
                          Paiement
                        </button>
                        <button
                          onClick={() => handleViewPDF(facture)}
                          className="text-gray-600 hover:text-gray-800 p-1.5"
                          title="Voir PDF"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredFactures.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center text-gray-500">
              {showArchived ? 'Aucune facture archivee' : 'Aucune facture trouvee'}
            </div>
          ) : (
            filteredFactures.map(facture => (
              <div key={facture.id} className="relative">
                {getStatusBadge(facture.statut)}
                <div className="mt-2">
                  {renderFactureCard(facture)}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 pt-8 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-3xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingFacture ? 'Modifier la facture' : 'Nouvelle facture'}
              </h2>
              {!editingFacture && (
                <button
                  onClick={() => setShowImportModal(true)}
                  className="flex items-center gap-2 text-blue-600 hover:text-blue-800 px-3 py-1 rounded-lg hover:bg-blue-50 transition-colors text-sm"
                >
                  <Import className="w-4 h-4" />
                  Importer
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Client *</label>
                  <select
                    required
                    value={formData.client_id}
                    onChange={(e) => handleClientChange(e.target.value)}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="">Selectionner un client</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>{client.nom_entreprise}</option>
                    ))}
                  </select>
                </div>

                {clientAbonnement && (
                  <div className="md:col-span-2 bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <CreditCard className="w-5 h-5 text-emerald-600" />
                      <div className="flex-1">
                        <span className="font-semibold text-emerald-800">Abonnement {clientAbonnement.type_abonnement}</span>
                        <span className="text-sm text-emerald-700 ml-2">
                          {(clientAbonnement.heures_incluses - clientAbonnement.heures_utilisees).toFixed(1)}h restantes sur {clientAbonnement.heures_incluses}h
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.impute_abonnement}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setFormData({
                              ...formData,
                              impute_abonnement: checked,
                              heures_imputees: checked ? formData.heures_travail : '',
                            });
                          }}
                          className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                        />
                        <span className="text-sm font-medium text-gray-700">Imputer les heures sur l'abonnement</span>
                      </label>
                      {formData.impute_abonnement && (
                        <div className="flex items-center gap-2">
                          <label className="text-sm text-gray-600">Heures a imputer:</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={formData.heures_imputees}
                            onChange={(e) => setFormData({ ...formData, heures_imputees: e.target.value })}
                            className="w-20 px-2 py-1 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                      )}
                    </div>
                    {formData.impute_abonnement && parseFloat(formData.heures_imputees || '0') > (clientAbonnement.heures_incluses - clientAbonnement.heures_utilisees) && (
                      <div className="mt-2 flex items-center gap-2 text-orange-700 text-sm">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Les heures demandees depassent le forfait. Les heures supplementaires seront facturees au tarif que vous definissez.</span>
                      </div>
                    )}
                    {formData.impute_abonnement && (
                      <p className="mt-2 text-xs text-emerald-600">
                        Les heures imputees s'afficheront a 0 CHF avec mention "Inclus dans l'abo"
                      </p>
                    )}
                  </div>
                )}

                {!clientAbonnement && formData.client_id && (
                  <div className="md:col-span-2 bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center gap-2 text-gray-600 text-sm">
                    <CreditCard className="w-4 h-4" />
                    <span>Ce client n'a pas d'abonnement actif</span>
                  </div>
                )}

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Date d'emission *</label>
                  <input
                    type="date"
                    required
                    value={formData.date_emission}
                    onChange={(e) => setFormData({ ...formData, date_emission: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Date d'echeance *</label>
                  <input
                    type="date"
                    required
                    value={formData.date_echeance}
                    onChange={(e) => setFormData({ ...formData, date_echeance: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Statut</label>
                  <select
                    value={formData.statut}
                    onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="brouillon">Brouillon</option>
                    <option value="envoyee">Envoyee</option>
                    <option value="payee">Payee</option>
                    <option value="en_retard">En retard</option>
                    <option value="partiellement_payee">Partiellement payee</option>
                    <option value="annulee">Annulee</option>
                  </select>
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Heures de travail</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formData.heures_travail}
                    onChange={(e) => setFormData({ ...formData, heures_travail: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Distance (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={formData.distance_km}
                    onChange={(e) => setFormData({ ...formData, distance_km: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Distance en km"
                  />
                  {parseFloat(formData.distance_km) > 0 && (
                    <p className="mt-1 text-sm text-gray-600">
                      {getTravelZoneDescription(parseFloat(formData.distance_km))}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Tarif horaire travail (CHF)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formData.tarif_horaire_travail}
                    onChange={(e) => setFormData({ ...formData, tarif_horaire_travail: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div className="md:col-span-2 border-t border-gray-300 pt-4">
                  <h3 className="text-base font-semibold text-gray-900 mb-3">Lignes de travail</h3>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Type de travail *</label>
                        <select
                          value={nouvelleLigne.type_travail}
                          onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, type_travail: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">Selectionner...</option>
                          <option value="Brasure">Brasure</option>
                          <option value="Petit matériel">Petit matériel</option>
                          <option value="Matériel">Matériel</option>
                          <option value="Travaux spécifiques">Travaux spécifiques</option>
                          <option value="Diagnostic">Diagnostic</option>
                          <option value="Réparation">Réparation</option>
                          <option value="Changement">Changement</option>
                          <option value="Soudure spécifique">Soudure spécifique</option>
                          <option value="Charge de gaz">Charge de gaz</option>
                          <option value="Installation">Installation</option>
                          <option value="Entretien">Entretien</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Designation *</label>
                        <input
                          type="text"
                          value={nouvelleLigne.designation}
                          onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, designation: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Description detaillee..."
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantite</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={nouvelleLigne.quantite}
                          onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, quantite: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prix unitaire (CHF) *</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={nouvelleLigne.prix_unitaire}
                          onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, prix_unitaire: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Rabais ligne (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={nouvelleLigne.rabais_ligne}
                          onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, rabais_ligne: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="0"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={ajouterLigneTravail}
                      className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm"
                    >
                      <Plus className="w-4 h-4" />
                      Ajouter la ligne
                    </button>
                  </div>

                  {lignesTravail.length > 0 && (
                    <div className="space-y-2">
                      {lignesTravail.map((ligne, index) => (
                        <div key={index} className="bg-white border border-gray-200 rounded-lg p-3 flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-gray-900">{ligne.type_travail}</span>
                              <span className="text-gray-500">-</span>
                              <span className="text-gray-700">{ligne.designation}</span>
                            </div>
                            <div className="text-sm text-gray-600 mt-1">
                              {ligne.quantite} x {ligne.prix_unitaire.toFixed(2)} CHF
                              {ligne.rabais_ligne > 0 && <span className="text-red-600 ml-1">(-{ligne.rabais_ligne}%)</span>}
                              {' '}= {ligne.montant.toFixed(2)} CHF
                            </div>
                          </div>
                          <button type="button" onClick={() => supprimerLigneTravail(index)} className="text-red-600 hover:text-red-800 p-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-2 border-t border-gray-300 pt-4">
                  <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Tag className="w-5 h-5 text-orange-600" />
                    Options / Alternatives (non inclus dans le total)
                  </h3>

                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Titre de l'option *</label>
                        <input
                          type="text"
                          value={nouvelleOption.titre_option}
                          onChange={(e) => setNouvelleOption({ ...nouvelleOption, titre_option: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                          placeholder="Ex: Option 1, Alternative A..."
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Designation *</label>
                        <input
                          type="text"
                          value={nouvelleOption.designation}
                          onChange={(e) => setNouvelleOption({ ...nouvelleOption, designation: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                          placeholder="Description du materiel ou travaux..."
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantite</label>
                        <input
                          type="number"
                          step="1"
                          min="1"
                          value={nouvelleOption.quantite}
                          onChange={(e) => setNouvelleOption({ ...nouvelleOption, quantite: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prix unitaire (CHF) *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={nouvelleOption.prix_unitaire}
                          onChange={(e) => setNouvelleOption({ ...nouvelleOption, prix_unitaire: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={ajouterLigneOption}
                      className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors text-sm"
                    >
                      <Plus className="w-4 h-4" />
                      Ajouter l'option
                    </button>
                  </div>

                  {lignesOptions.length > 0 && (
                    <div className="space-y-2">
                      {lignesOptions.map((option, index) => (
                        <div key={index} className="bg-orange-50 border border-orange-200 rounded-lg p-3 flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="bg-orange-200 text-orange-800 px-2 py-0.5 rounded text-xs font-semibold">{option.titre_option}</span>
                              <span className="text-gray-700">{option.designation}</span>
                            </div>
                            <div className="text-sm text-gray-600 mt-1">
                              {option.quantite} x {option.prix_unitaire.toFixed(2)} CHF = {option.montant.toFixed(2)} CHF
                            </div>
                          </div>
                          <button type="button" onClick={() => supprimerLigneOption(index)} className="text-red-600 hover:text-red-800 p-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-2 border-t border-gray-300 pt-4">
                  <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Percent className="w-5 h-5 text-red-600" />
                    Rabais
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Type de rabais</label>
                      <select
                        value={formData.rabais_type}
                        onChange={(e) => setFormData({ ...formData, rabais_type: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                      >
                        <option value="">Aucun rabais</option>
                        <option value="pourcentage">Pourcentage (%)</option>
                        <option value="montant">Montant fixe (CHF)</option>
                      </select>
                    </div>

                    {formData.rabais_type && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Valeur {formData.rabais_type === 'pourcentage' ? '(%)' : '(CHF)'}
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={formData.rabais_valeur}
                            onChange={(e) => setFormData({ ...formData, rabais_valeur: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Description (optionnel)</label>
                          <input
                            type="text"
                            value={formData.rabais_description}
                            onChange={(e) => setFormData({ ...formData, rabais_description: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                            placeholder="Ex: Remise fidelite..."
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">TVA (%) *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    required
                    value={formData.tva}
                    onChange={(e) => setFormData({ ...formData, tva: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div className="md:col-span-2 bg-green-100 border border-green-300 rounded-lg p-4">
                  {(() => {
                    const fraisDeplacement = calculateTravelFee(parseFloat(formData.distance_km) || 0);
                    const sousTotal = ((parseFloat(formData.heures_travail) || 0) * (parseFloat(formData.tarif_horaire_travail) || 0)) +
                      fraisDeplacement +
                      lignesTravail.reduce((sum, ligne) => sum + ligne.montant, 0);
                    const rabaisValeur = parseFloat(formData.rabais_valeur) || 0;
                    let montantRabais = 0;
                    if (formData.rabais_type === 'pourcentage' && rabaisValeur > 0) {
                      montantRabais = sousTotal * (rabaisValeur / 100);
                    } else if (formData.rabais_type === 'montant' && rabaisValeur > 0) {
                      montantRabais = rabaisValeur;
                    }
                    const montantHT = sousTotal - montantRabais;
                    const tvaAmount = montantHT * (parseFloat(formData.tva) / 100);
                    const total = montantHT + tvaAmount;
                    return (
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-gray-700">Sous-total:</span>
                          <span className="font-semibold text-gray-900">{sousTotal.toFixed(2)} CHF</span>
                        </div>
                        {montantRabais > 0 && (
                          <div className="flex justify-between items-center text-sm text-red-600">
                            <span>Rabais {formData.rabais_type === 'pourcentage' ? `(${rabaisValeur}%)` : ''}:</span>
                            <span className="font-semibold">-{montantRabais.toFixed(2)} CHF</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-gray-700">Montant HT:</span>
                          <span className="font-semibold text-gray-900">{montantHT.toFixed(2)} CHF</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-gray-700">TVA ({formData.tva}%):</span>
                          <span className="font-semibold text-gray-900">{tvaAmount.toFixed(2)} CHF</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-green-300">
                          <span className="text-lg font-bold text-gray-900">MONTANT TOTAL TTC:</span>
                          <span className="text-3xl font-bold text-green-700">{total.toFixed(2)} CHF</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>


                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Montant paye</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.montant_paye}
                    onChange={(e) => setFormData({ ...formData, montant_paye: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Description des travaux</label>
                  <textarea
                    value={formData.description_travaux}
                    onChange={(e) => setFormData({ ...formData, description_travaux: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Decrivez les travaux effectues..."
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Conditions de paiement</label>
                  <input
                    type="text"
                    value={formData.conditions_paiement}
                    onChange={(e) => setFormData({ ...formData, conditions_paiement: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div className="md:col-span-2 border-t border-gray-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Signatures</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Signature entreprise</label>
                      {formData.signature_entreprise ? (
                        <div className="relative border-2 border-green-200 rounded-lg p-2 bg-green-50">
                          <img src={formData.signature_entreprise} alt="Signature entreprise" className="w-full h-24 object-contain" />
                          <button type="button" onClick={() => setFormData({ ...formData, signature_entreprise: '' })} className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full hover:bg-red-700">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setShowSignaturePad('entreprise')} className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-all">
                          <PenTool className="w-5 h-5 text-gray-400" />
                          <span className="text-gray-600">Ajouter signature</span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Signature client</label>
                      {formData.signature_client ? (
                        <div className="relative border-2 border-blue-200 rounded-lg p-2 bg-blue-50">
                          <img src={formData.signature_client} alt="Signature client" className="w-full h-24 object-contain" />
                          <button type="button" onClick={() => setFormData({ ...formData, signature_client: '' })} className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full hover:bg-red-700">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setShowSignaturePad('client')} className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all">
                          <PenTool className="w-5 h-5 text-gray-400" />
                          <span className="text-gray-600">Ajouter signature</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button type="button" onClick={() => { setShowModal(false); setEditingFacture(null); resetForm(); }} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                  Annuler
                </button>
                <button type="submit" className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-700 transition-colors">
                  {editingFacture ? 'Mettre a jour' : 'Creer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSignaturePad && (
        <SignaturePad
          title={showSignaturePad === 'entreprise' ? "Signature de l'entreprise" : 'Signature du client'}
          onSave={(signature) => {
            if (showSignaturePad === 'entreprise') {
              setFormData({ ...formData, signature_entreprise: signature });
            } else {
              setFormData({ ...formData, signature_client: signature });
            }
            setShowSignaturePad(null);
          }}
          onCancel={() => setShowSignaturePad(null)}
        />
      )}

      {showImportModal && (() => {
        const filteredRapports = rapports.filter(r => r.type === 'rapport').filter(r => {
          if (!importSearch) return true;
          const s = importSearch.toLowerCase();
          return r.numero_rapport?.toLowerCase().includes(s) ||
            r.clients?.nom_entreprise?.toLowerCase().includes(s) ||
            r.description_travaux?.toLowerCase().includes(s);
        });
        const filteredDevis = rapports.filter(r => r.type === 'devis').filter(r => {
          if (!importSearch) return true;
          const s = importSearch.toLowerCase();
          return r.numero_rapport?.toLowerCase().includes(s) ||
            r.clients?.nom_entreprise?.toLowerCase().includes(s) ||
            r.description_travaux?.toLowerCase().includes(s);
        });
        const filteredAbonnements = abonnements.filter(a => {
          if (!importSearch) return true;
          const s = importSearch.toLowerCase();
          return a.type_abonnement?.toLowerCase().includes(s) ||
            a.clients?.nom_entreprise?.toLowerCase().includes(s);
        });

        const tabs = [
          { key: 'rapports' as const, label: 'Rapports', count: filteredRapports.length },
          { key: 'devis' as const, label: 'Devis', count: filteredDevis.length },
          { key: 'abonnements' as const, label: 'Abonnements', count: filteredAbonnements.length },
        ];

        const currentItems = importTab === 'rapports' ? filteredRapports
          : importTab === 'devis' ? filteredDevis : [];

        return (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-3xl w-full max-h-[85vh] flex flex-col">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-gray-900">Importer depuis</h2>
                  <button onClick={() => { setShowImportModal(false); setImportSearch(''); setImportShowArchived(false); }} className="text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                  {tabs.map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setImportTab(tab.key)}
                      className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                        importTab === tab.key
                          ? 'bg-white text-gray-900 shadow-sm'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {tab.label}
                      <span className={`ml-1.5 inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-xs ${
                        importTab === tab.key ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'
                      }`}>
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-6 pt-4 pb-2 border-b border-gray-100 flex gap-3 items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder={importTab === 'abonnements' ? 'Rechercher un abonnement...' : `Rechercher un ${importTab === 'rapports' ? 'rapport' : 'devis'}...`}
                    value={importSearch}
                    onChange={(e) => setImportSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
                {importTab !== 'abonnements' && (
                  <label className="flex items-center gap-2 text-sm text-gray-600 whitespace-nowrap cursor-pointer">
                    <input
                      type="checkbox"
                      checked={importShowArchived}
                      onChange={(e) => setImportShowArchived(e.target.checked)}
                      className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                    <Archive className="w-3.5 h-3.5" />
                    Archives
                  </label>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {importTab !== 'abonnements' ? (
                  <div className="space-y-2">
                    {currentItems.length === 0 ? (
                      <div className="text-center py-12 text-gray-500">
                        <FileText className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                        <p className="text-sm">
                          {importSearch
                            ? `Aucun ${importTab === 'rapports' ? 'rapport termine' : 'devis accepte'} correspondant`
                            : `Aucun ${importTab === 'rapports' ? 'rapport termine' : 'devis accepte'} disponible`
                          }
                        </p>
                      </div>
                    ) : (
                      currentItems.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => handleImportRapport(item.id)}
                          className="w-full text-left p-4 border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-all group"
                        >
                          <div className="flex justify-between items-start">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-gray-900">{item.numero_rapport}</p>
                                {(item as any).archive && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs bg-gray-100 text-gray-500">
                                    <Archive className="w-3 h-3" />
                                    Archive
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-gray-600 mt-0.5">{item.clients?.nom_entreprise}</p>
                              <p className="text-xs text-gray-400 mt-0.5">
                                {new Date(item.date_intervention).toLocaleDateString('fr-CH')}
                                {item.description_travaux && ` - ${item.description_travaux.substring(0, 60)}${item.description_travaux.length > 60 ? '...' : ''}`}
                              </p>
                            </div>
                            <span className="font-bold text-green-700 group-hover:text-green-800 whitespace-nowrap ml-3">
                              {item.montant_total?.toFixed(2)} CHF
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredAbonnements.length === 0 ? (
                      <div className="text-center py-12 text-gray-500">
                        <CreditCard className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                        <p className="text-sm">
                          {importSearch ? 'Aucun abonnement correspondant' : 'Aucun abonnement actif'}
                        </p>
                      </div>
                    ) : (
                      filteredAbonnements.map((abonnement) => (
                        <button
                          key={abonnement.id}
                          onClick={() => handleImportAbonnement(abonnement.id)}
                          className="w-full text-left p-4 border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-all group"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-semibold text-gray-900">{abonnement.type_abonnement}</p>
                              <p className="text-sm text-gray-600 mt-0.5">{abonnement.clients?.nom_entreprise}</p>
                              <p className="text-xs text-gray-400 mt-0.5">Debut: {new Date(abonnement.date_debut).toLocaleDateString('fr-CH')}</p>
                            </div>
                            <span className="font-bold text-green-700 group-hover:text-green-800 whitespace-nowrap ml-3">
                              {abonnement.montant_mensuel.toFixed(2)} CHF/mois
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-gray-200 flex justify-between items-center bg-gray-50 rounded-b-xl">
                <p className="text-xs text-gray-400">
                  {importTab === 'rapports' ? 'Rapports termines uniquement' :
                   importTab === 'devis' ? 'Devis acceptes uniquement' :
                   'Abonnements actifs'}
                  {importShowArchived && importTab !== 'abonnements' ? ' (archives inclus)' : ''}
                </p>
                <button onClick={() => { setShowImportModal(false); setImportSearch(''); setImportShowArchived(false); }} className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg transition-colors text-sm">
                  Annuler
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {showPDFModal && selectedFactureForPDF && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex flex-col gap-3 sticky top-0 bg-white z-10 rounded-t-xl">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold text-gray-900">Apercu de la facture</h2>
                <div className="flex gap-3 items-center">
                  <button onClick={() => handleSendEmail(selectedFactureForPDF)} disabled={sendingEmail} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    {sendingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                    {sendingEmail ? 'Envoi...' : 'Envoyer par email'}
                  </button>
                  <button onClick={handleDownloadPDF} disabled={generatingPDF} className="flex items-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    <Download className="w-4 h-4" />
                    {generatingPDF ? 'Generation...' : 'Telecharger PDF'}
                  </button>
                  <button onClick={() => { setShowPDFModal(false); setSelectedFactureForPDF(null); setCciEnabled(false); }} className="text-gray-500 hover:text-gray-700">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={cciEnabled}
                    onChange={(e) => setCciEnabled(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  Recevoir une copie (CCI) a info@certecservice.ch
                </label>
              </div>
              <EmailSendHistory documentId={selectedFactureForPDF.id} refreshKey={emailRefreshKey} />
            </div>

            <div className="p-6 bg-gray-100 overflow-auto" style={{ maxHeight: 'calc(100vh - 200px)' }}>
              <FacturePDFTemplate
                ref={pdfRef}
                facture={selectedFactureForPDF}
                client={selectedFactureForPDF.clients!}
                lignesTravail={selectedFactureForPDF.lignes_travail_facture || []}
                lignesOptions={selectedFactureForPDF.lignes_options_facture || []}
                factureParent={selectedFactureForPDF.facture_parent_id ? (() => {
                  const parent = getParentFacture(selectedFactureForPDF.facture_parent_id);
                  return parent ? { numero_facture: parent.numero_facture } : null;
                })() : null}
                acomptesPayes={selectedFactureForPDF.est_facture_solde && selectedFactureForPDF.facture_parent_id ? (() => {
                  const siblings = getChildFactures(selectedFactureForPDF.facture_parent_id!);
                  return siblings.filter(s => s.est_acompte).map(s => ({
                    numero_facture: s.numero_facture,
                    montant_ttc: s.montant_ttc,
                    statut: s.statut,
                  }));
                })() : []}
              />
            </div>
          </div>
        </div>
      )}

      {showPaymentModal && selectedFactureForPayment && (
        <PaymentModal
          facture={{
            id: selectedFactureForPayment.id,
            numero_facture: selectedFactureForPayment.numero_facture,
            montant_ttc: selectedFactureForPayment.montant_ttc,
            montant_paye: selectedFactureForPayment.montant_paye,
            clients: selectedFactureForPayment.clients ? { nom_entreprise: selectedFactureForPayment.clients.nom_entreprise } : null,
          }}
          onClose={() => { setShowPaymentModal(false); setSelectedFactureForPayment(null); }}
          onPaymentSaved={() => loadFactures()}
        />
      )}

      {showAcompteModal && selectedFactureForAcompte && (
        <AcompteModal
          facture={selectedFactureForAcompte}
          mode={acompteMode}
          onClose={() => { setShowAcompteModal(false); setSelectedFactureForAcompte(null); }}
          onCreated={() => loadFactures()}
        />
      )}

      {showRecapModal && selectedFactureForRecap && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center sticky top-0 bg-white z-10 rounded-t-xl">
              <h2 className="text-xl font-semibold text-gray-900">Recapitulatif facture fractionnee</h2>
              <div className="flex gap-3 items-center">
                <button onClick={handleDownloadRecapPDF} disabled={generatingPDF} className="flex items-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  <Download className="w-4 h-4" />
                  {generatingPDF ? 'Generation...' : 'Telecharger PDF'}
                </button>
                <button onClick={() => { setShowRecapModal(false); setSelectedFactureForRecap(null); }} className="text-gray-500 hover:text-gray-700">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>
            <div className="p-6 bg-gray-100 overflow-auto" style={{ maxHeight: 'calc(100vh - 150px)' }}>
              <FactureRecapPDFTemplate
                ref={recapRef}
                facture={selectedFactureForRecap}
                client={selectedFactureForRecap.clients!}
                lignesTravail={selectedFactureForRecap.lignes_travail_facture || []}
                childFactures={getChildFactures(selectedFactureForRecap.id)}
                paiements={recapPaiements}
              />
            </div>
          </div>
        </div>
      )}

      {showRappelModal && selectedFactureForRappel && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center sticky top-0 bg-white z-10 rounded-t-xl">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-1">
                  {typeRappel === 'premier' ? 'Premier rappel de paiement' : 'Deuxieme rappel de paiement'}
                </h2>
                <p className="text-sm text-gray-600">
                  Facture {selectedFactureForRappel.numero_facture} - {selectedFactureForRappel.clients?.nom_entreprise}
                </p>
              </div>
              <div className="flex gap-2 items-center">
                <button
                  onClick={handleConfirmRappel}
                  disabled={generatingPDF || sendingEmail}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${typeRappel === 'premier' ? 'bg-orange-600 hover:bg-orange-700' : 'bg-red-600 hover:bg-red-700'}`}
                >
                  <Bell className="w-4 h-4" />
                  Enregistrer
                </button>
                <button
                  onClick={handleSendRappelEmail}
                  disabled={sendingEmail || generatingPDF}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {sendingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                  {sendingEmail ? 'Envoi...' : 'Envoyer par email'}
                </button>
                <button
                  onClick={handleDownloadRappelPDF}
                  disabled={generatingPDF || sendingEmail}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-white bg-green-700 hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" />
                  {generatingPDF ? 'PDF...' : 'Telecharger PDF'}
                </button>
                <button onClick={() => { setShowRappelModal(false); setSelectedFactureForRappel(null); setCciEnabled(false); }} className="text-gray-500 hover:text-gray-700">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="px-6 pt-3 pb-0 flex flex-col gap-2">
              <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cciEnabled}
                  onChange={(e) => setCciEnabled(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                />
                Recevoir une copie (CCI) a info@certecservice.ch
              </label>
              <EmailSendHistory documentId={selectedFactureForRappel.id} refreshKey={emailRefreshKey} />
            </div>

            <div className="p-6 bg-gray-100">
              <div className={`mb-4 p-4 rounded-lg border-2 ${typeRappel === 'premier' ? 'bg-orange-50 border-orange-300' : 'bg-red-50 border-red-300'}`}>
                <div className="flex items-start gap-3">
                  <Bell className={`w-6 h-6 mt-0.5 ${typeRappel === 'premier' ? 'text-orange-600' : 'text-red-600'}`} />
                  <div className="flex-1">
                    <h3 className={`font-semibold mb-2 ${typeRappel === 'premier' ? 'text-orange-900' : 'text-red-900'}`}>
                      {typeRappel === 'premier' ? 'Rappel aimable' : 'Rappel ferme avec frais'}
                    </h3>
                    {typeRappel === 'premier' ? (
                      <div className="text-sm text-orange-800 space-y-1">
                        <p>Ce rappel sera enregistre et un PDF sera genere avec:</p>
                        <ul className="list-disc list-inside ml-2 space-y-1">
                          <li>Ton cordial et professionnel</li>
                          <li>Delai de 10 jours pour regulariser</li>
                          <li>Mention que le paiement a peut-etre croise ce courrier</li>
                        </ul>
                      </div>
                    ) : (
                      <div className="text-sm text-red-800 space-y-1">
                        <p>Ce second rappel sera enregistre et entrainera:</p>
                        <ul className="list-disc list-inside ml-2 space-y-1">
                          <li>Ajout de 30 CHF de frais de rappel a la facture</li>
                          <li>Ton plus ferme avec avertissement</li>
                          <li>Dernier delai de 10 jours avant procedures</li>
                        </ul>
                        <p className="font-semibold mt-2">
                          Nouveau total: {((selectedFactureForRappel.montant_ttc - selectedFactureForRappel.montant_paye) + 30).toFixed(2)} CHF
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="overflow-auto" style={{ maxHeight: 'calc(100vh - 320px)' }}>
                <RappelPDFTemplate
                  ref={pdfRef}
                  facture={selectedFactureForRappel}
                  client={selectedFactureForRappel.clients!}
                  typeRappel={typeRappel}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {showUnsplitModal && selectedFactureForUnsplit && (
        <UnsplitConfirmModal
          parentNumero={selectedFactureForUnsplit.numero_facture}
          parentMontantTTC={selectedFactureForUnsplit.montant_ttc}
          parentDevise={selectedFactureForUnsplit.devise || 'CHF'}
          childFactures={getChildFactures(selectedFactureForUnsplit.id).map(cf => ({
            id: cf.id,
            numero_facture: cf.numero_facture,
            est_acompte: cf.est_acompte || false,
            est_facture_solde: cf.est_facture_solde || false,
            numero_acompte: cf.numero_acompte || null,
            montant_ttc: cf.montant_ttc,
            montant_paye: cf.montant_paye,
            statut: cf.statut,
            devise: cf.devise || 'CHF',
          }))}
          emailsSent={unsplitEmailsSent}
          onConfirm={handleConfirmUnsplit}
          onClose={() => { setShowUnsplitModal(false); setSelectedFactureForUnsplit(null); }}
        />
      )}

      {showHistoriqueModal && selectedFactureForHistorique && (
        <HistoriqueFactureModal
          factureId={selectedFactureForHistorique.id}
          factureNumero={selectedFactureForHistorique.numero_facture}
          onClose={() => { setShowHistoriqueModal(false); setSelectedFactureForHistorique(null); }}
        />
      )}

      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
