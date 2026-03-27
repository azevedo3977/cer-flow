import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { X, Plus, CreditCard as Edit, Trash2, Wrench, Calendar, AlertTriangle, CheckCircle, Package, CreditCard, FileText, Eye, Download, DollarSign, Mail, AlertCircle, Clock, Send } from 'lucide-react';
import { RapportPDFTemplate } from './RapportPDFTemplate';
import { FacturePDFTemplate } from './FacturePDFTemplate';
import { generatePDFFromPages } from '../lib/pdf-utils';

interface ClientDetailsProps {
  clientId: string;
  onClose: () => void;
}

interface Client {
  id: string;
  nom_entreprise: string;
  contact_nom: string;
  contact_prenom: string | null;
  email: string | null;
  telephone: string;
  rue: string | null;
  npa: string | null;
  ville: string | null;
}

interface Equipment {
  id: string;
  type_equipement: string;
  marque: string | null;
  modele: string | null;
  numero_serie: string | null;
  date_installation: string | null;
  date_derniere_maintenance: string | null;
  prochaine_maintenance: string | null;
  statut: string;
  remarques: string | null;
}

interface Abonnement {
  id: string;
  type_abonnement: string;
  statut: string;
  date_debut: string;
  date_fin: string | null;
  montant_mensuel: number;
  maintenance_annuelle_incluse: boolean;
  date_derniere_maintenance_annuelle: string | null;
  heures_incluses: number;
  heures_utilisees: number;
  tarif_horaire_preferentiel: number;
  remarques: string | null;
  mode_facturation?: string;
  mois_gratuits?: number;
  mois_gratuits_restants?: number;
  facturation_automatique?: boolean;
  prochaine_facture_date?: string | null;
  derniere_facture_date?: string | null;
}

interface InterventionAbonnement {
  id: string;
  abonnement_id: string;
  rapport_id: string | null;
  facture_id: string | null;
  heures_utilisees: number;
  description: string | null;
  document_numero: string | null;
  document_type: string | null;
  created_at: string;
}

interface Document {
  id: string;
  numero: string;
  type: 'rapport' | 'devis' | 'facture';
  date: string;
  montant_total: number;
  statut: string;
}

interface EmailLog {
  id: string;
  document_type: string;
  document_numero: string;
  destinataire_email: string;
  destinataire_nom: string;
  expediteur_email: string;
  sujet: string;
  statut: string;
  erreur: string | null;
  cci_email: string | null;
  created_at: string;
  created_by: string;
  user_name?: string;
}

export function ClientDetails({ clientId, onClose }: ClientDetailsProps) {
  const [client, setClient] = useState<Client | null>(null);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [abonnement, setAbonnement] = useState<Abonnement | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'equipements' | 'abonnement' | 'documents' | 'emails'>('equipements');
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
  const [emailLogsLoading, setEmailLogsLoading] = useState(false);
  const [showEquipmentModal, setShowEquipmentModal] = useState(false);
  const [showAbonnementModal, setShowAbonnementModal] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [selectedDocumentForPDF, setSelectedDocumentForPDF] = useState<any>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [historiqueConsommations, setHistoriqueConsommations] = useState<InterventionAbonnement[]>([]);
  const [showFactureAbonnementModal, setShowFactureAbonnementModal] = useState(false);
  const [factureAbonnementForm, setFactureAbonnementForm] = useState({
    periode_debut: '',
    periode_fin: '',
    montant: '',
    description: '',
  });

  const [equipmentForm, setEquipmentForm] = useState({
    type_equipement: '',
    marque: '',
    modele: '',
    numero_serie: '',
    date_installation: '',
    date_derniere_maintenance: '',
    prochaine_maintenance: '',
    statut: 'actif',
    remarques: '',
  });

  const [abonnementForm, setAbonnementForm] = useState({
    type_abonnement: 'basic',
    statut: 'actif',
    date_debut: '',
    date_fin: '',
    montant_mensuel: '0',
    maintenance_annuelle_incluse: true,
    date_derniere_maintenance_annuelle: '',
    heures_incluses: '0',
    tarif_horaire_preferentiel: '70',
    remarques: '',
    mois_gratuits: '0',
    facturation_automatique: true,
    mode_facturation: 'mensuel',
  });

  useEffect(() => {
    loadData();
  }, [clientId]);

  useEffect(() => {
    if (activeTab === 'emails' && emailLogs.length === 0 && !emailLogsLoading) {
      loadEmailLogs();
    }
  }, [activeTab]);

  const loadData = async () => {
    try {
      const [clientRes, equipRes, abonnementRes] = await Promise.all([
        supabase.from('clients').select('*').eq('id', clientId).single(),
        supabase.from('equipements_client').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
        supabase.from('abonnements').select('*').eq('client_id', clientId).eq('statut', 'actif').order('created_at', { ascending: false }).limit(1).maybeSingle(),
      ]);

      if (clientRes.data) setClient(clientRes.data);
      if (equipRes.data) setEquipments(equipRes.data);
      if (abonnementRes.data) {
        setAbonnement(abonnementRes.data);
        setAbonnementForm({
          type_abonnement: abonnementRes.data.type_abonnement,
          statut: abonnementRes.data.statut,
          date_debut: abonnementRes.data.date_debut,
          date_fin: abonnementRes.data.date_fin || '',
          montant_mensuel: abonnementRes.data.montant_mensuel.toString(),
          maintenance_annuelle_incluse: abonnementRes.data.maintenance_annuelle_incluse,
          date_derniere_maintenance_annuelle: abonnementRes.data.date_derniere_maintenance_annuelle || '',
          heures_incluses: abonnementRes.data.heures_incluses.toString(),
          tarif_horaire_preferentiel: abonnementRes.data.tarif_horaire_preferentiel.toString(),
          remarques: abonnementRes.data.remarques || '',
          mois_gratuits: (abonnementRes.data as any).mois_gratuits?.toString() || '0',
          facturation_automatique: (abonnementRes.data as any).facturation_automatique ?? true,
          mode_facturation: (abonnementRes.data as any).mode_facturation || 'mensuel',
        });
        loadHistoriqueConsommations(abonnementRes.data.id);
      } else {
        setAbonnement(null);
        setHistoriqueConsommations([]);
      }

      await loadDocuments();
    } catch (error) {
      console.error('Erreur chargement données:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadDocuments = async () => {
    try {
      const [rapportsRes, facturesRes] = await Promise.all([
        supabase.from('rapports_travail').select('*').eq('client_id', clientId).order('date_intervention', { ascending: false }),
        supabase.from('factures').select('*').eq('client_id', clientId).order('date_emission', { ascending: false }),
      ]);

      const allDocs: Document[] = [];

      if (rapportsRes.data) {
        rapportsRes.data.forEach((rapport) => {
          allDocs.push({
            id: rapport.id,
            numero: rapport.numero_rapport,
            type: rapport.type === 'devis' ? 'devis' : 'rapport',
            date: rapport.date_intervention,
            montant_total: rapport.montant_total || 0,
            statut: rapport.statut,
          });
        });
      }

      if (facturesRes.data) {
        facturesRes.data.forEach((facture) => {
          allDocs.push({
            id: facture.id,
            numero: facture.numero_facture,
            type: 'facture',
            date: facture.date_emission,
            montant_total: facture.montant_ttc,
            statut: facture.statut,
          });
        });
      }

      allDocs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setDocuments(allDocs);
    } catch (error) {
      console.error('Erreur chargement documents:', error);
    }
  };

  const loadHistoriqueConsommations = async (abonnementId: string) => {
    try {
      const { data, error } = await supabase
        .from('interventions_abonnement')
        .select('*')
        .eq('abonnement_id', abonnementId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setHistoriqueConsommations(data || []);
    } catch (error) {
      console.error('Erreur chargement historique:', error);
    }
  };

  const loadEmailLogs = async () => {
    setEmailLogsLoading(true);
    try {
      const [rapportsRes, facturesRes] = await Promise.all([
        supabase.from('rapports_travail').select('id').eq('client_id', clientId),
        supabase.from('factures').select('id').eq('client_id', clientId),
      ]);

      const documentIds = [
        ...(rapportsRes.data || []).map((r) => r.id),
        ...(facturesRes.data || []).map((f) => f.id),
      ];

      if (documentIds.length === 0) {
        setEmailLogs([]);
        setEmailLogsLoading(false);
        return;
      }

      const { data: logs, error } = await supabase
        .from('emails_log')
        .select('*')
        .in('document_id', documentIds)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const userIds = [...new Set((logs || []).map((l) => l.created_by).filter(Boolean))];
      let profilesMap: Record<string, string> = {};

      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds);

        if (profiles) {
          profiles.forEach((p) => {
            profilesMap[p.id] = p.full_name || p.email || 'Inconnu';
          });
        }
      }

      setEmailLogs(
        (logs || []).map((log) => ({
          ...log,
          user_name: profilesMap[log.created_by] || 'Inconnu',
        }))
      );
    } catch (error) {
      console.error('Erreur chargement emails:', error);
    } finally {
      setEmailLogsLoading(false);
    }
  };

  const handleGenerateFactureAbonnement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!abonnement || !client) return;

    try {
      const montant = parseFloat(factureAbonnementForm.montant) || 0;
      const date = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
      const numeroFacture = `FAC-${year}${month}-${random}`;

      const { data: factureData, error: factureError } = await supabase
        .from('factures')
        .insert([{
          numero_facture: numeroFacture,
          client_id: clientId,
          date_emission: new Date().toISOString().split('T')[0],
          date_echeance: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          statut: 'brouillon',
          montant_ht: montant,
          tva: 8.1,
          montant_ttc: Math.ceil(montant * 1.081 * 20) / 20,
          montant_total: Math.ceil(montant * 1.081 * 20) / 20,
          montant_paye: 0,
          description_travaux: factureAbonnementForm.description,
          abonnement_id: abonnement.id,
          is_subscription_invoice: true,
          subscription_period_start: factureAbonnementForm.periode_debut,
          subscription_period_end: factureAbonnementForm.periode_fin,
          devise: 'CHF',
        }])
        .select()
        .single();

      if (factureError) throw factureError;

      const { error: ligneError } = await supabase
        .from('lignes_travail_facture')
        .insert([{
          facture_id: factureData.id,
          type_travail: 'Abonnement',
          designation: factureAbonnementForm.description,
          quantite: 1,
          prix_unitaire: montant,
          montant: montant,
          ordre: 0,
        }]);

      if (ligneError) throw ligneError;

      setShowFactureAbonnementModal(false);
      setFactureAbonnementForm({ periode_debut: '', periode_fin: '', montant: '', description: '' });
      alert('Facture d\'abonnement creee avec succes');
      loadDocuments();
    } catch (error) {
      console.error('Erreur creation facture:', error);
      alert('Erreur lors de la creation de la facture');
    }
  };

  const handleAjusterHeures = async () => {
    if (!abonnement) return;
    const nouvellesHeures = prompt('Entrez le nouveau total d\'heures utilisees:', abonnement.heures_utilisees.toString());
    if (nouvellesHeures === null) return;

    const heures = parseFloat(nouvellesHeures);
    if (isNaN(heures) || heures < 0) {
      alert('Valeur invalide');
      return;
    }

    try {
      const { error } = await supabase
        .from('abonnements')
        .update({ heures_utilisees: heures, updated_at: new Date().toISOString() })
        .eq('id', abonnement.id);

      if (error) throw error;
      loadData();
    } catch (error) {
      console.error('Erreur ajustement heures:', error);
      alert('Erreur lors de l\'ajustement');
    }
  };

  const handleViewDocument = async (doc: Document) => {
    try {
      if (doc.type === 'facture') {
        const [factureRes, lignesRes] = await Promise.all([
          supabase.from('factures').select('*').eq('id', doc.id).single(),
          supabase.from('lignes_travail_facture').select('*').eq('facture_id', doc.id).order('ordre'),
        ]);

        if (factureRes.error) throw factureRes.error;
        if (factureRes.data) {
          setSelectedDocumentForPDF({
            ...factureRes.data,
            type: 'facture',
            lignesTravail: lignesRes.data || [],
          });
          setShowPDFModal(true);
        }
      } else {
        const [rapportRes, lignesRes] = await Promise.all([
          supabase.from('rapports_travail').select('*').eq('id', doc.id).single(),
          supabase.from('lignes_travail_rapport').select('*').eq('rapport_id', doc.id).order('ordre'),
        ]);

        if (rapportRes.error) throw rapportRes.error;
        if (rapportRes.data) {
          setSelectedDocumentForPDF({
            ...rapportRes.data,
            type: doc.type,
            lignesTravail: lignesRes.data || [],
          });
          setShowPDFModal(true);
        }
      }
    } catch (error) {
      console.error('Erreur chargement document:', error);
      alert('Erreur lors du chargement du document');
    }
  };

  const handleDownloadPDF = async () => {
    if (!selectedDocumentForPDF) return;

    setGeneratingPDF(true);
    try {
      const element = document.querySelector('[data-pdf-content]') as HTMLElement;
      if (!element) throw new Error('Element PDF non trouve');

      const fileName = selectedDocumentForPDF.type === 'facture'
        ? `Facture_${selectedDocumentForPDF.numero_facture}.pdf`
        : `${selectedDocumentForPDF.type === 'devis' ? 'Devis' : 'Rapport'}_${selectedDocumentForPDF.numero_rapport}.pdf`;

      await generatePDFFromPages(element, fileName);
    } catch (error) {
      console.error('Erreur generation PDF:', error);
      alert('Erreur lors de la generation du PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const handleSaveEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = {
        ...equipmentForm,
        client_id: clientId,
      };

      if (editingEquipment) {
        const { error } = await supabase
          .from('equipements_client')
          .update(data)
          .eq('id', editingEquipment.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('equipements_client')
          .insert([data]);
        if (error) throw error;
      }

      setShowEquipmentModal(false);
      setEditingEquipment(null);
      resetEquipmentForm();
      loadData();
    } catch (error) {
      console.error('Erreur sauvegarde équipement:', error);
      alert('Erreur lors de la sauvegarde');
    }
  };

  const handleDeleteEquipment = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet équipement ?')) return;
    try {
      const { error } = await supabase
        .from('equipements_client')
        .delete()
        .eq('id', id);
      if (error) throw error;
      loadData();
    } catch (error) {
      console.error('Erreur suppression:', error);
    }
  };

  const handleSaveAbonnement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const moisGratuits = parseInt(abonnementForm.mois_gratuits) || 0;

      const data: any = {
        client_id: clientId,
        type_abonnement: abonnementForm.type_abonnement,
        statut: abonnementForm.statut,
        date_debut: abonnementForm.date_debut,
        date_fin: abonnementForm.date_fin || null,
        montant_mensuel: parseFloat(abonnementForm.montant_mensuel),
        maintenance_annuelle_incluse: abonnementForm.maintenance_annuelle_incluse,
        date_derniere_maintenance_annuelle: abonnementForm.date_derniere_maintenance_annuelle || null,
        heures_incluses: parseFloat(abonnementForm.heures_incluses),
        heures_utilisees: abonnement?.heures_utilisees || 0,
        tarif_horaire_preferentiel: parseFloat(abonnementForm.tarif_horaire_preferentiel),
        remarques: abonnementForm.remarques || null,
        mois_gratuits: moisGratuits,
        mois_gratuits_restants: abonnement ? (abonnement as any).mois_gratuits_restants : moisGratuits,
        facturation_automatique: abonnementForm.facturation_automatique,
        mode_facturation: abonnementForm.mode_facturation,
      };

      if (abonnementForm.statut === 'actif' && abonnementForm.date_debut && !abonnement) {
        const dateDebut = new Date(abonnementForm.date_debut);
        dateDebut.setMonth(dateDebut.getMonth() + 1);
        data.prochaine_facture_date = dateDebut.toISOString().split('T')[0];
      }

      if (abonnement) {
        const { error } = await supabase
          .from('abonnements')
          .update(data)
          .eq('id', abonnement.id);
        if (error) throw error;
      } else {
        const { data: existing } = await supabase
          .from('abonnements')
          .select('id')
          .eq('client_id', clientId)
          .eq('statut', 'actif')
          .maybeSingle();

        if (existing) {
          const { error } = await supabase
            .from('abonnements')
            .update(data)
            .eq('id', existing.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('abonnements')
            .insert([data]);
          if (error) throw error;
        }
      }

      setShowAbonnementModal(false);
      loadData();
    } catch (error) {
      console.error('Erreur sauvegarde abonnement:', error);
      alert('Erreur lors de la sauvegarde');
    }
  };

  const resetEquipmentForm = () => {
    setEquipmentForm({
      type_equipement: '',
      marque: '',
      modele: '',
      numero_serie: '',
      date_installation: '',
      date_derniere_maintenance: '',
      prochaine_maintenance: '',
      statut: 'actif',
      remarques: '',
    });
  };

  const resetAbonnementForm = () => {
    setAbonnementForm({
      type_abonnement: 'basic',
      statut: 'actif',
      date_debut: new Date().toISOString().split('T')[0],
      date_fin: '',
      montant_mensuel: '0',
      maintenance_annuelle_incluse: true,
      date_derniere_maintenance_annuelle: '',
      heures_incluses: '0',
      tarif_horaire_preferentiel: '70',
      remarques: '',
      mois_gratuits: '0',
      facturation_automatique: true,
      mode_facturation: 'mensuel',
    });
  };

  const getStatutBadge = (statut: string) => {
    const badges: Record<string, { label: string; className: string; icon: any }> = {
      actif: { label: 'Actif', className: 'bg-emerald-100 text-emerald-800', icon: CheckCircle },
      en_panne: { label: 'En panne', className: 'bg-red-100 text-red-800', icon: AlertTriangle },
      remplace: { label: 'Remplacé', className: 'bg-gray-100 text-gray-800', icon: Package },
      hors_service: { label: 'Hors service', className: 'bg-orange-100 text-orange-800', icon: X },
    };
    const badge = badges[statut] || badges.actif;
    const Icon = badge.icon;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${badge.className}`}>
        <Icon className="w-3 h-3" />
        {badge.label}
      </span>
    );
  };

  const getAbonnementBadge = (type: string) => {
    const colors: Record<string, string> = {
      basic: 'bg-blue-100 text-blue-800',
      premium: 'bg-emerald-100 text-emerald-800',
      enterprise: 'bg-purple-100 text-purple-800',
    };
    return (
      <span className={`px-3 py-1 text-xs font-semibold rounded-full ${colors[type] || colors.basic}`}>
        {type.toUpperCase()}
      </span>
    );
  };

  const heuresRestantes = abonnement ? abonnement.heures_incluses - abonnement.heures_utilisees : 0;
  const pourcentageUtilise = abonnement ? (abonnement.heures_utilisees / abonnement.heures_incluses) * 100 : 0;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    );
  }

  if (!client) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-lg sm:rounded-xl max-w-6xl w-full my-4 sm:my-8">
        <div className="p-4 sm:p-6 border-b border-gray-200 flex justify-between items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-2xl font-bold text-gray-900 truncate">{client.nom_entreprise}</h2>
            <p className="text-xs sm:text-sm text-gray-600 truncate">
              {client.contact_nom} {client.contact_prenom}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 flex-shrink-0">
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>

        <div className="border-b border-gray-200">
          <div className="flex gap-2 sm:gap-4 px-3 sm:px-6 overflow-x-auto">
            <button
              onClick={() => setActiveTab('equipements')}
              className={`py-3 sm:py-4 px-2 sm:px-3 border-b-2 font-medium text-xs sm:text-sm transition-colors ${
                activeTab === 'equipements'
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Wrench className="w-4 h-4" />
                <span className="hidden sm:inline">Équipements ({equipments.length})</span>
                <span className="sm:hidden">Équip. ({equipments.length})</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('abonnement')}
              className={`py-3 sm:py-4 px-2 sm:px-3 border-b-2 font-medium text-xs sm:text-sm transition-colors ${
                activeTab === 'abonnement'
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2">
                <CreditCard className="w-4 h-4" />
                <span className="hidden sm:inline">Abonnement</span>
                <span className="sm:hidden">Abo.</span>
                {abonnement && <span className="text-xs bg-emerald-600 text-white px-1.5 sm:px-2 py-0.5 rounded-full">Actif</span>}
              </div>
            </button>
            <button
              onClick={() => setActiveTab('documents')}
              className={`py-3 sm:py-4 px-2 sm:px-3 border-b-2 font-medium text-xs sm:text-sm transition-colors ${
                activeTab === 'documents'
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2">
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">Documents ({documents.length})</span>
                <span className="sm:hidden">Docs ({documents.length})</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('emails')}
              className={`py-3 sm:py-4 px-2 sm:px-3 border-b-2 font-medium text-xs sm:text-sm transition-colors ${
                activeTab === 'emails'
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Mail className="w-4 h-4" />
                <span className="hidden sm:inline">Emails ({emailLogs.length})</span>
                <span className="sm:hidden">Emails ({emailLogs.length})</span>
              </div>
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {activeTab === 'equipements' && (
            <div>
              <div className="flex justify-between items-center mb-4 gap-3">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Équipements</h3>
                <button
                  onClick={() => {
                    resetEquipmentForm();
                    setEditingEquipment(null);
                    setShowEquipmentModal(true);
                  }}
                  className="flex items-center gap-2 bg-emerald-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors text-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Ajouter équipement</span>
                  <span className="sm:hidden">Ajouter</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {equipments.length === 0 ? (
                  <div className="col-span-2 text-center py-12 text-gray-500">
                    Aucun équipement enregistré
                  </div>
                ) : (
                  equipments.map((equipment) => (
                    <div key={equipment.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-semibold text-gray-900">{equipment.type_equipement}</h4>
                          <p className="text-sm text-gray-600">
                            {equipment.marque} {equipment.modele}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {getStatutBadge(equipment.statut)}
                          <button
                            onClick={() => {
                              setEditingEquipment(equipment);
                              setEquipmentForm({
                                type_equipement: equipment.type_equipement,
                                marque: equipment.marque || '',
                                modele: equipment.modele || '',
                                numero_serie: equipment.numero_serie || '',
                                date_installation: equipment.date_installation || '',
                                date_derniere_maintenance: equipment.date_derniere_maintenance || '',
                                prochaine_maintenance: equipment.prochaine_maintenance || '',
                                statut: equipment.statut,
                                remarques: equipment.remarques || '',
                              });
                              setShowEquipmentModal(true);
                            }}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteEquipment(equipment.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2 text-sm">
                        {equipment.numero_serie && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">N° série:</span>
                            <span className="font-medium">{equipment.numero_serie}</span>
                          </div>
                        )}
                        {equipment.date_installation && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Installation:</span>
                            <span>{new Date(equipment.date_installation).toLocaleDateString('fr-CH')}</span>
                          </div>
                        )}
                        {equipment.date_derniere_maintenance && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Dernière maintenance:</span>
                            <span>{new Date(equipment.date_derniere_maintenance).toLocaleDateString('fr-CH')}</span>
                          </div>
                        )}
                        {equipment.prochaine_maintenance && (
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600">Prochaine maintenance:</span>
                            <span className="flex items-center gap-1 text-orange-600 font-medium">
                              <Calendar className="w-3 h-3" />
                              {new Date(equipment.prochaine_maintenance).toLocaleDateString('fr-CH')}
                            </span>
                          </div>
                        )}
                        {equipment.remarques && (
                          <div className="pt-2 border-t border-gray-300">
                            <p className="text-gray-600">{equipment.remarques}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'documents' && (
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-4">Documents</h3>

              {documents.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">Aucun document pour ce client</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {documents.map((doc) => {
                    const typeColors = {
                      rapport: 'bg-blue-50 border-blue-200 text-blue-700',
                      devis: 'bg-purple-50 border-purple-200 text-purple-700',
                      facture: 'bg-emerald-50 border-emerald-200 text-emerald-700',
                    };

                    const typeLabels = {
                      rapport: 'Rapport',
                      devis: 'Devis',
                      facture: 'Facture',
                    };

                    const statutColors: Record<string, string> = {
                      en_cours: 'bg-yellow-100 text-yellow-800',
                      termine: 'bg-emerald-100 text-emerald-800',
                      valide: 'bg-emerald-100 text-emerald-800',
                      accepte: 'bg-emerald-100 text-emerald-800',
                      refuse: 'bg-red-100 text-red-800',
                      brouillon: 'bg-gray-100 text-gray-800',
                      envoye: 'bg-blue-100 text-blue-800',
                      paye: 'bg-emerald-100 text-emerald-800',
                      en_attente: 'bg-yellow-100 text-yellow-800',
                      annule: 'bg-red-100 text-red-800',
                    };

                    return (
                      <div
                        key={doc.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:p-4 rounded-lg border ${typeColors[doc.type]}`}
                      >
                        <div className="flex items-center gap-3 sm:gap-4 flex-1 mb-2 sm:mb-0">
                          <div className="flex-shrink-0">
                            <FileText className="w-6 h-6 sm:w-8 sm:h-8" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mb-1">
                              <h4 className="font-semibold text-sm sm:text-base truncate">{doc.numero}</h4>
                              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/50 self-start">
                                {typeLabels[doc.type]}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm">
                              <span>{new Date(doc.date).toLocaleDateString('fr-CH')}</span>
                              <span className="font-semibold">{doc.montant_total.toFixed(2)} CHF</span>
                              <span className={`px-1.5 sm:px-2 py-0.5 text-xs font-medium rounded-full ${statutColors[doc.statut] || 'bg-gray-100 text-gray-800'}`}>
                                {doc.statut.replace(/_/g, ' ')}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleViewDocument(doc)}
                          className="flex items-center justify-center gap-2 px-3 py-2 bg-white hover:bg-gray-50 rounded-lg transition-colors text-xs sm:text-sm font-medium w-full sm:w-auto"
                          title="Voir le document"
                        >
                          <Eye className="w-4 h-4" />
                          Voir
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'emails' && (
            <div>
              <div className="flex justify-between items-center mb-4 gap-3">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Journal des emails</h3>
                <button
                  onClick={loadEmailLogs}
                  disabled={emailLogsLoading}
                  className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800 px-3 py-1.5 rounded-lg border border-gray-300 hover:border-gray-400 transition-colors disabled:opacity-50"
                >
                  <Clock className={`w-4 h-4 ${emailLogsLoading ? 'animate-spin' : ''}`} />
                  Actualiser
                </button>
              </div>

              {emailLogsLoading ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
                </div>
              ) : emailLogs.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <Mail className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">Aucun email envoye pour ce client</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {emailLogs.map((log) => {
                    const typeLabels: Record<string, string> = {
                      facture: 'Facture',
                      devis: 'Devis',
                      rapport: 'Rapport',
                      rappel_1: 'Rappel 1',
                      rappel_2: 'Rappel 2',
                    };

                    const typeColors: Record<string, string> = {
                      facture: 'bg-emerald-100 text-emerald-700',
                      devis: 'bg-blue-100 text-blue-700',
                      rapport: 'bg-sky-100 text-sky-700',
                      rappel_1: 'bg-amber-100 text-amber-700',
                      rappel_2: 'bg-red-100 text-red-700',
                    };

                    const statutConfig: Record<string, { label: string; color: string; icon: typeof Send }> = {
                      envoye: { label: 'Envoye', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
                      en_cours: { label: 'En cours', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
                      echec: { label: 'Echec', color: 'bg-red-100 text-red-700', icon: AlertCircle },
                    };

                    const statut = statutConfig[log.statut] || statutConfig.en_cours;
                    const StatutIcon = statut.icon;

                    return (
                      <div
                        key={log.id}
                        className={`p-3 sm:p-4 rounded-lg border ${
                          log.statut === 'echec'
                            ? 'border-red-200 bg-red-50/50'
                            : 'border-gray-200 bg-white'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className="flex-shrink-0 mt-0.5">
                              <Send className={`w-5 h-5 ${log.statut === 'echec' ? 'text-red-500' : 'text-gray-400'}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${typeColors[log.document_type] || 'bg-gray-100 text-gray-700'}`}>
                                  {typeLabels[log.document_type] || log.document_type}
                                </span>
                                <span className="text-sm font-semibold text-gray-900">{log.document_numero}</span>
                                <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${statut.color}`}>
                                  <StatutIcon className="w-3 h-3" />
                                  {statut.label}
                                </span>
                              </div>

                              <div className="text-sm text-gray-700 mb-1">
                                <span className="font-medium">{log.destinataire_nom || ''}</span>
                                {log.destinataire_nom && ' - '}
                                <span className="text-gray-500">{log.destinataire_email}</span>
                              </div>

                              {log.cci_email && (
                                <div className="text-xs text-gray-500 mb-1">
                                  CCI: {log.cci_email}
                                </div>
                              )}

                              {log.statut === 'echec' && log.erreur && (
                                <div className="mt-2 p-2 bg-red-100 rounded text-xs text-red-700 flex items-start gap-1.5">
                                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                                  <span>{log.erreur}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1 text-xs text-gray-500 flex-shrink-0 ml-8 sm:ml-0">
                            <span>{new Date(log.created_at).toLocaleDateString('fr-CH')}</span>
                            <span>{new Date(log.created_at).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })}</span>
                            <span className="text-gray-400">par {log.user_name}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'abonnement' && (
            <div>
              <div className="flex justify-between items-center mb-4 sm:mb-6 gap-3">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Gestion de l'abonnement</h3>
                <button
                  onClick={() => {
                    if (!abonnement) {
                      resetAbonnementForm();
                    }
                    setShowAbonnementModal(true);
                  }}
                  className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  {abonnement ? <Edit className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {abonnement ? 'Modifier' : 'Creer abonnement'}
                </button>
              </div>

              {abonnement ? (
                <div className="space-y-6">
                  <div className="bg-gradient-to-r from-emerald-50 to-blue-50 rounded-lg p-6 border border-emerald-200">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h4 className="text-xl font-bold text-gray-900 mb-2">Abonnement {abonnement.type_abonnement}</h4>
                        {getAbonnementBadge(abonnement.type_abonnement)}
                      </div>
                      <div className="text-right">
                        <div className="text-3xl font-bold text-emerald-700">{abonnement.montant_mensuel} CHF</div>
                        <div className="text-sm text-gray-600">par mois</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Heures incluses</div>
                        <div className="text-xl font-bold text-gray-900">{abonnement.heures_incluses}h</div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Heures utilisées</div>
                        <div className="text-xl font-bold text-orange-600">{abonnement.heures_utilisees}h</div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Heures restantes</div>
                        <div className="text-xl font-bold text-emerald-600">{heuresRestantes.toFixed(1)}h</div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Tarif préférentiel</div>
                        <div className="text-xl font-bold text-blue-600">{abonnement.tarif_horaire_preferentiel} CHF/h</div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between text-sm text-gray-600 mb-2">
                        <span>Utilisation du forfait</span>
                        <span>{pourcentageUtilise.toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className={`h-3 rounded-full transition-all ${
                            pourcentageUtilise > 90 ? 'bg-red-500' : pourcentageUtilise > 70 ? 'bg-orange-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(pourcentageUtilise, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white rounded-lg p-4 border border-gray-200">
                      <div className="flex items-center gap-2 mb-3">
                        <Calendar className="w-5 h-5 text-gray-600" />
                        <h5 className="font-semibold text-gray-900">Période</h5>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Début:</span>
                          <span className="font-medium">{new Date(abonnement.date_debut).toLocaleDateString('fr-CH')}</span>
                        </div>
                        {abonnement.date_fin && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Fin:</span>
                            <span className="font-medium">{new Date(abonnement.date_fin).toLocaleDateString('fr-CH')}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-white rounded-lg p-4 border border-gray-200">
                      <div className="flex items-center gap-2 mb-3">
                        <Wrench className="w-5 h-5 text-gray-600" />
                        <h5 className="font-semibold text-gray-900">Maintenance annuelle</h5>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Incluse:</span>
                          <span className={`font-medium ${abonnement.maintenance_annuelle_incluse ? 'text-emerald-600' : 'text-red-600'}`}>
                            {abonnement.maintenance_annuelle_incluse ? 'Oui' : 'Non'}
                          </span>
                        </div>
                        {abonnement.date_derniere_maintenance_annuelle && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Dernière:</span>
                            <span className="font-medium">
                              {new Date(abonnement.date_derniere_maintenance_annuelle).toLocaleDateString('fr-CH')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <div className="flex items-center gap-2 mb-3">
                      <DollarSign className="w-5 h-5 text-gray-600" />
                      <h5 className="font-semibold text-gray-900">Facturation automatique</h5>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Statut:</span>
                        <span className={`font-medium ${(abonnement as any).facturation_automatique ? 'text-emerald-600' : 'text-gray-600'}`}>
                          {(abonnement as any).facturation_automatique ? 'Activée' : 'Désactivée'}
                        </span>
                      </div>
                      {(abonnement as any).mois_gratuits_restants > 0 && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Mois gratuits restants:</span>
                          <span className="font-medium text-blue-600">{(abonnement as any).mois_gratuits_restants}</span>
                        </div>
                      )}
                      {(abonnement as any).prochaine_facture_date && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Prochaine facture:</span>
                          <span className="font-medium">
                            {new Date((abonnement as any).prochaine_facture_date).toLocaleDateString('fr-CH')}
                          </span>
                        </div>
                      )}
                      {(abonnement as any).derniere_facture_date && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Dernière facture:</span>
                          <span className="font-medium">
                            {new Date((abonnement as any).derniere_facture_date).toLocaleDateString('fr-CH')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {heuresRestantes <= 2 && heuresRestantes > 0 && (
                    <div className="bg-orange-50 border border-orange-300 rounded-lg p-4 flex items-center gap-3">
                      <AlertTriangle className="w-6 h-6 text-orange-600 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-orange-800">Plus que {heuresRestantes.toFixed(1)}h restantes</p>
                        <p className="text-sm text-orange-700">Le forfait d'heures sera bientot epuise</p>
                      </div>
                    </div>
                  )}

                  {heuresRestantes <= 0 && (
                    <div className="bg-red-50 border border-red-300 rounded-lg p-4 flex items-center gap-3">
                      <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-red-800">Forfait d'heures epuise</p>
                        <p className="text-sm text-red-700">Les heures supplementaires seront facturees au tarif preferentiel</p>
                      </div>
                    </div>
                  )}

                  {abonnement.date_fin && new Date(abonnement.date_fin) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) && (
                    <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-4 flex items-center gap-3">
                      <Calendar className="w-6 h-6 text-yellow-600 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-yellow-800">Abonnement expire le {new Date(abonnement.date_fin).toLocaleDateString('fr-CH')}</p>
                        <p className="text-sm text-yellow-700">Pensez a renouveler l'abonnement</p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => {
                        const today = new Date();
                        const modeFacturation = abonnement.mode_facturation || 'mensuel';
                        let periodeDebut = today.toISOString().split('T')[0];
                        let periodeFin = '';
                        let montant = abonnement.montant_mensuel;
                        let description = `Abonnement ${abonnement.type_abonnement}`;

                        switch (modeFacturation) {
                          case 'trimestriel':
                            periodeFin = new Date(today.setMonth(today.getMonth() + 3)).toISOString().split('T')[0];
                            montant = abonnement.montant_mensuel * 3;
                            description += ' - 3 mois';
                            break;
                          case 'semestriel':
                            periodeFin = new Date(today.setMonth(today.getMonth() + 6)).toISOString().split('T')[0];
                            montant = abonnement.montant_mensuel * 6;
                            description += ' - 6 mois';
                            break;
                          case 'annuel':
                            periodeFin = new Date(today.setFullYear(today.getFullYear() + 1)).toISOString().split('T')[0];
                            montant = abonnement.montant_mensuel * 12;
                            description += ' - 12 mois';
                            break;
                          default:
                            periodeFin = new Date(today.setMonth(today.getMonth() + 1)).toISOString().split('T')[0];
                            description += ' - 1 mois';
                        }

                        setFactureAbonnementForm({
                          periode_debut: new Date().toISOString().split('T')[0],
                          periode_fin: periodeFin,
                          montant: montant.toString(),
                          description: description,
                        });
                        setShowFactureAbonnementModal(true);
                      }}
                      className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                      Generer facture abonnement
                    </button>
                    <button
                      onClick={handleAjusterHeures}
                      className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                      Ajuster heures manuellement
                    </button>
                  </div>

                  {abonnement.remarques && (
                    <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                      <h5 className="font-semibold text-gray-900 mb-2">Remarques</h5>
                      <p className="text-sm text-gray-700">{abonnement.remarques}</p>
                    </div>
                  )}

                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <h5 className="font-semibold text-gray-900 mb-4">Historique des consommations</h5>
                    {historiqueConsommations.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-4">Aucune consommation enregistree</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {historiqueConsommations.map((item) => (
                          <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                {item.document_numero && (
                                  <span className="text-sm font-medium text-gray-900">{item.document_numero}</span>
                                )}
                                {item.document_type && (
                                  <span className="text-xs px-2 py-0.5 bg-gray-200 rounded-full text-gray-600">
                                    {item.document_type}
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="text-xs text-gray-600 mt-1">{item.description}</p>
                              )}
                              <p className="text-xs text-gray-400 mt-1">
                                {new Date(item.created_at).toLocaleDateString('fr-CH')}
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-orange-600">{item.heures_utilisees}h</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <CreditCard className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 mb-4">Aucun abonnement actif pour ce client</p>
                  <button
                    onClick={() => {
                      resetAbonnementForm();
                      setShowAbonnementModal(true);
                    }}
                    className="inline-flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-lg hover:bg-emerald-700 transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                    Creer un abonnement
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showEquipmentModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900">
                {editingEquipment ? 'Modifier l\'équipement' : 'Nouvel équipement'}
              </h3>
            </div>

            <form onSubmit={handleSaveEquipment} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Type d'équipement *</label>
                  <input
                    type="text"
                    required
                    value={equipmentForm.type_equipement}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, type_equipement: e.target.value })}
                    placeholder="Ex: Brasseur, Refroidisseur, Distributeur..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Statut</label>
                  <select
                    value={equipmentForm.statut}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, statut: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="actif">Actif</option>
                    <option value="en_panne">En panne</option>
                    <option value="remplace">Remplacé</option>
                    <option value="hors_service">Hors service</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Marque</label>
                  <input
                    type="text"
                    value={equipmentForm.marque}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, marque: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Modèle</label>
                  <input
                    type="text"
                    value={equipmentForm.modele}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, modele: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Numéro de série</label>
                  <input
                    type="text"
                    value={equipmentForm.numero_serie}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, numero_serie: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date d'installation</label>
                  <input
                    type="date"
                    value={equipmentForm.date_installation}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, date_installation: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Dernière maintenance</label>
                  <input
                    type="date"
                    value={equipmentForm.date_derniere_maintenance}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, date_derniere_maintenance: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Prochaine maintenance</label>
                  <input
                    type="date"
                    value={equipmentForm.prochaine_maintenance}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, prochaine_maintenance: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Remarques</label>
                  <textarea
                    value={equipmentForm.remarques}
                    onChange={(e) => setEquipmentForm({ ...equipmentForm, remarques: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowEquipmentModal(false);
                    setEditingEquipment(null);
                    resetEquipmentForm();
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  {editingEquipment ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAbonnementModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900">
                {abonnement ? 'Modifier l\'abonnement' : 'Nouvel abonnement'}
              </h3>
            </div>

            <form onSubmit={handleSaveAbonnement} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Type d'abonnement *</label>
                  <select
                    required
                    value={abonnementForm.type_abonnement}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, type_abonnement: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="basic">Basic</option>
                    <option value="premium">Premium</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Statut</label>
                  <select
                    value={abonnementForm.statut}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, statut: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="actif">Actif</option>
                    <option value="suspendu">Suspendu</option>
                    <option value="expire">Expiré</option>
                    <option value="annule">Annulé</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date de début *</label>
                  <input
                    type="date"
                    required
                    value={abonnementForm.date_debut}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, date_debut: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date de fin</label>
                  <input
                    type="date"
                    value={abonnementForm.date_fin}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, date_fin: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Montant mensuel (CHF) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={abonnementForm.montant_mensuel}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, montant_mensuel: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Heures incluses *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={abonnementForm.heures_incluses}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, heures_incluses: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tarif préférentiel (CHF/h) *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={abonnementForm.tarif_horaire_preferentiel}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, tarif_horaire_preferentiel: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Dernière maintenance annuelle</label>
                  <input
                    type="date"
                    value={abonnementForm.date_derniere_maintenance_annuelle}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, date_derniere_maintenance_annuelle: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mois gratuits offerts</label>
                  <input
                    type="number"
                    min="0"
                    value={abonnementForm.mois_gratuits}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, mois_gratuits: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">Nombre de mois gratuits avant de commencer la facturation</p>
                </div>

                <div className="md:col-span-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={abonnementForm.maintenance_annuelle_incluse}
                      onChange={(e) => setAbonnementForm({ ...abonnementForm, maintenance_annuelle_incluse: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                    />
                    <span className="text-sm font-medium text-gray-700">Maintenance annuelle incluse</span>
                  </label>
                </div>

                <div className="md:col-span-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={abonnementForm.facturation_automatique}
                      onChange={(e) => setAbonnementForm({ ...abonnementForm, facturation_automatique: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                    />
                    <span className="text-sm font-medium text-gray-700">Facturation automatique</span>
                  </label>
                  <p className="text-xs text-gray-500 mt-1 ml-6">Si active, une facture sera automatiquement generee selon le mode de facturation</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mode de facturation</label>
                  <select
                    value={abonnementForm.mode_facturation}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, mode_facturation: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="mensuel">Mensuel</option>
                    <option value="trimestriel">Trimestriel</option>
                    <option value="semestriel">Semestriel</option>
                    <option value="annuel">Annuel</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Remarques</label>
                  <textarea
                    value={abonnementForm.remarques}
                    onChange={(e) => setAbonnementForm({ ...abonnementForm, remarques: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowAbonnementModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  {abonnement ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPDFModal && selectedDocumentForPDF && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center sticky top-0 bg-white z-10 rounded-t-xl">
              <h2 className="text-xl font-semibold text-gray-900">
                Aperçu du {selectedDocumentForPDF.type === 'facture' ? 'Facture' : selectedDocumentForPDF.type === 'devis' ? 'Devis' : 'Rapport'}
              </h2>
              <div className="flex gap-3 items-center">
                <button
                  onClick={handleDownloadPDF}
                  disabled={generatingPDF}
                  className="flex items-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" />
                  {generatingPDF ? 'Génération...' : 'Télécharger PDF'}
                </button>
                <button
                  onClick={() => {
                    setShowPDFModal(false);
                    setSelectedDocumentForPDF(null);
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6 bg-gray-100 overflow-auto" style={{ maxHeight: 'calc(100vh - 150px)' }}>
              {selectedDocumentForPDF.type === 'facture' ? (
                <FacturePDFTemplate
                  facture={selectedDocumentForPDF}
                  client={client!}
                  lignesTravail={selectedDocumentForPDF.lignesTravail || []}
                />
              ) : (
                <RapportPDFTemplate
                  rapport={selectedDocumentForPDF}
                  client={client!}
                  lignesTravail={selectedDocumentForPDF.lignesTravail || []}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {showFactureAbonnementModal && abonnement && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900">Generer facture d'abonnement</h3>
            </div>

            <form onSubmit={handleGenerateFactureAbonnement} className="p-6 space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-blue-800">
                  Mode de facturation: <strong>{abonnement.mode_facturation || 'mensuel'}</strong>
                </p>
                <p className="text-xs text-blue-700 mt-1">
                  Vous pouvez modifier librement le montant et la description ci-dessous.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date debut *</label>
                  <input
                    type="date"
                    required
                    value={factureAbonnementForm.periode_debut}
                    onChange={(e) => setFactureAbonnementForm({ ...factureAbonnementForm, periode_debut: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date fin *</label>
                  <input
                    type="date"
                    required
                    value={factureAbonnementForm.periode_fin}
                    onChange={(e) => setFactureAbonnementForm({ ...factureAbonnementForm, periode_fin: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Montant HT (CHF) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={factureAbonnementForm.montant}
                  onChange={(e) => setFactureAbonnementForm({ ...factureAbonnementForm, montant: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Entrez le montant de votre choix (vous pouvez ajouter une remise apres sur la facture)</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={factureAbonnementForm.description}
                  onChange={(e) => setFactureAbonnementForm({ ...factureAbonnementForm, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowFactureAbonnementModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Creer la facture
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
