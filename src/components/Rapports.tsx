import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, CreditCard as Edit, Trash2, FileText, Clock, CheckCircle, PenTool, X, Download, Eye, Percent, Archive, RotateCcw, LayoutGrid, List, DollarSign, Mail, CreditCard, AlertTriangle, Loader2 } from 'lucide-react';
import type { Database } from '../lib/database.types';
import { SignaturePad } from './SignaturePad';
import { RapportPDFTemplate } from './RapportPDFTemplate';
import { generatePDFFromPages, formatDateForFile, buildPDFFileName } from '../lib/pdf-utils';
import { useAuth } from '../contexts/AuthContext';
import { calculateTravelFee, getTravelZoneDescription } from '../lib/travel-fees';
import { sendDocumentEmail } from '../lib/email-service';
import { ToastContainer, createToast, type ToastMessage } from './Toast';
import { EmailSendHistory } from './EmailSendHistory';

type Rapport = Database['public']['Tables']['rapports_travail']['Row'] & {
  archive?: boolean;
  date_archivage?: string;
  abonnement_id?: string | null;
  heures_imputees?: number;
  impute_abonnement?: boolean;
};
type Client = Database['public']['Tables']['clients']['Row'];
type LigneTravail = Database['public']['Tables']['lignes_travail_rapport']['Row'];
type Abonnement = {
  id: string;
  type_abonnement: string;
  heures_incluses: number;
  heures_utilisees: number;
  tarif_horaire_preferentiel: number;
  statut: string;
};

interface RapportWithClient extends Rapport {
  clients?: Client;
  lignes_travail_rapport?: LigneTravail[];
}

const STATUS_CONFIG = {
  brouillon: { label: 'Brouillon', color: 'gray', icon: FileText },
  envoye: { label: 'Envoye', color: 'blue', icon: Clock },
  termine: { label: 'Termine', color: 'green', icon: CheckCircle },
  facture: { label: 'Facture', color: 'purple', icon: DollarSign },
};

export function Rapports() {
  const { user } = useAuth();
  const [rapports, setRapports] = useState<RapportWithClient[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingRapport, setEditingRapport] = useState<Rapport | null>(null);
  const [showSignaturePad, setShowSignaturePad] = useState<'technicien' | 'client' | null>(null);
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [selectedRapportForPDF, setSelectedRapportForPDF] = useState<RapportWithClient | null>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [viewMode, setViewMode] = useState<'kanban' | 'liste'>('kanban');
  const [showArchived, setShowArchived] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);
  const [clientAbonnement, setClientAbonnement] = useState<Abonnement | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [cciEnabled, setCciEnabled] = useState(false);
  const [emailRefreshKey, setEmailRefreshKey] = useState(0);

  const addToast = (type: ToastMessage['type'], message: string) => {
    setToasts(prev => [...prev, createToast(type, message)]);
  };
  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const [formData, setFormData] = useState({
    statut: 'brouillon',
    client_id: '',
    date_intervention: '',
    heures_travail: '',
    distance_km: '',
    tarif_horaire_travail: '125',
    description_travaux: '',
    problemes_rencontres: '',
    recommandations: '',
    signature_client: '',
    nom_client_signe: '',
    signature_technicien: '',
    signature_client_data: '',
    rabais_type: '',
    rabais_valeur: '',
    rabais_description: '',
    impute_abonnement: false,
    heures_imputees: '',
  });

  const [lignesTravail, setLignesTravail] = useState<Array<{
    type_travail: string;
    designation: string;
    quantite: number;
    prix_unitaire: number;
    montant: number;
  }>>([]);

  const [nouvelleLigne, setNouvelleLigne] = useState({
    type_travail: '',
    designation: '',
    quantite: '1',
    prix_unitaire: '',
  });

  useEffect(() => {
    loadRapports();
    loadClients();
  }, []);

  const loadRapports = async () => {
    try {
      const { data, error } = await supabase
        .from('rapports_travail')
        .select('*, clients(*), lignes_travail_rapport(*)')
        .eq('type', 'rapport')
        .order('date_intervention', { ascending: false });

      if (error) throw error;
      setRapports(data || []);
    } catch (error) {
      console.error('Erreur chargement rapports:', error);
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

  const loadClientAbonnement = async (clientId: string) => {
    if (!clientId) {
      setClientAbonnement(null);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('abonnements')
        .select('id, type_abonnement, heures_incluses, heures_utilisees, tarif_horaire_preferentiel, statut')
        .eq('client_id', clientId)
        .eq('statut', 'actif')
        .maybeSingle();

      if (error) throw error;
      setClientAbonnement(data);
    } catch (error) {
      console.error('Erreur chargement abonnement:', error);
      setClientAbonnement(null);
    }
  };

  const handleClientChange = (clientId: string) => {
    setFormData({ ...formData, client_id: clientId, impute_abonnement: false, heures_imputees: '' });
    loadClientAbonnement(clientId);
  };

  const ajouterLigneTravail = () => {
    if (!nouvelleLigne.type_travail || !nouvelleLigne.designation || !nouvelleLigne.prix_unitaire) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const quantite = parseFloat(nouvelleLigne.quantite) || 1;
    const prixUnitaire = parseFloat(nouvelleLigne.prix_unitaire) || 0;
    const montant = quantite * prixUnitaire;

    setLignesTravail([...lignesTravail, {
      type_travail: nouvelleLigne.type_travail,
      designation: nouvelleLigne.designation,
      quantite,
      prix_unitaire: prixUnitaire,
      montant,
    }]);

    setNouvelleLigne({
      type_travail: '',
      designation: '',
      quantite: '1',
      prix_unitaire: '',
    });
  };

  const supprimerLigneTravail = (index: number) => {
    setLignesTravail(lignesTravail.filter((_, i) => i !== index));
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
      let montantTotal = montantHeures + montantLignes;

      const rabaisValeur = parseFloat(formData.rabais_valeur) || 0;
      let montantRabais = 0;
      if (formData.rabais_type === 'pourcentage' && rabaisValeur > 0) {
        montantRabais = montantTotal * (rabaisValeur / 100);
      } else if (formData.rabais_type === 'montant' && rabaisValeur > 0) {
        montantRabais = rabaisValeur;
      }
      montantTotal = montantTotal - montantRabais;

      const heuresImputees = formData.impute_abonnement ? (parseFloat(formData.heures_imputees) || 0) : 0;

      const dataToSave = {
        type: 'rapport',
        statut: formData.statut,
        client_id: formData.client_id || null,
        date_intervention: formData.date_intervention,
        heures_travail: heuresTravail,
        distance_km: distanceKm,
        frais_deplacement: fraisDeplacement,
        tarif_horaire_travail: tarifTravail,
        montant_total: montantTotal,
        description_travaux: formData.description_travaux,
        problemes_rencontres: formData.problemes_rencontres || null,
        recommandations: formData.recommandations || null,
        signature_client: formData.signature_client || null,
        nom_client_signe: formData.nom_client_signe || null,
        signature_technicien: formData.signature_technicien || null,
        signature_client_data: formData.signature_client_data || null,
        rabais_type: formData.rabais_type || null,
        rabais_valeur: rabaisValeur,
        rabais_description: formData.rabais_description || null,
        impute_abonnement: formData.impute_abonnement,
        heures_imputees: heuresImputees,
        abonnement_id: formData.impute_abonnement && clientAbonnement ? clientAbonnement.id : null,
      };

      let rapportId: string;

      if (editingRapport) {
        const { error } = await supabase
          .from('rapports_travail')
          .update({ ...dataToSave, updated_by: user?.id || null, updated_at: new Date().toISOString() })
          .eq('id', editingRapport.id);

        if (error) throw error;
        rapportId = editingRapport.id;

        await supabase.from('lignes_travail_rapport').delete().eq('rapport_id', rapportId);
      } else {
        const { data, error } = await supabase
          .from('rapports_travail')
          .insert([{ ...dataToSave, created_by: user?.id || null }])
          .select()
          .single();

        if (error) throw error;
        rapportId = data.id;
      }

      if (lignesTravail.length > 0) {
        const lignesAInserer = lignesTravail.map((ligne, index) => ({
          rapport_id: rapportId,
          type_travail: ligne.type_travail,
          designation: ligne.designation,
          quantite: ligne.quantite,
          prix_unitaire: ligne.prix_unitaire,
          montant: ligne.montant,
          ordre: index,
        }));

        const { error: lignesError } = await supabase.from('lignes_travail_rapport').insert(lignesAInserer);
        if (lignesError) throw lignesError;
      }

      if (formData.impute_abonnement && clientAbonnement && heuresImputees > 0) {
        const oldHeuresImputees = editingRapport?.heures_imputees || 0;
        const heureDiff = heuresImputees - oldHeuresImputees;

        if (heureDiff !== 0) {
          const newHeuresUtilisees = clientAbonnement.heures_utilisees + heureDiff;
          await supabase
            .from('abonnements')
            .update({ heures_utilisees: Math.max(0, newHeuresUtilisees), updated_at: new Date().toISOString() })
            .eq('id', clientAbonnement.id);
        }

        const { data: rapportData } = await supabase
          .from('rapports_travail')
          .select('numero_rapport')
          .eq('id', rapportId)
          .single();

        await supabase.from('interventions_abonnement').upsert({
          abonnement_id: clientAbonnement.id,
          rapport_id: rapportId,
          heures_utilisees: heuresImputees,
          description: formData.description_travaux?.substring(0, 200) || 'Rapport de travail',
          document_numero: rapportData?.numero_rapport || rapportId.substring(0, 8),
          document_type: 'rapport',
        }, { onConflict: 'rapport_id' });
      } else if (editingRapport?.impute_abonnement && !formData.impute_abonnement) {
        const oldHeuresImputees = editingRapport.heures_imputees || 0;
        if (oldHeuresImputees > 0 && editingRapport.abonnement_id) {
          const { data: aboData } = await supabase
            .from('abonnements')
            .select('heures_utilisees')
            .eq('id', editingRapport.abonnement_id)
            .single();

          if (aboData) {
            const newHeures = Math.max(0, aboData.heures_utilisees - oldHeuresImputees);
            await supabase
              .from('abonnements')
              .update({ heures_utilisees: newHeures, updated_at: new Date().toISOString() })
              .eq('id', editingRapport.abonnement_id);
          }
        }
        await supabase.from('interventions_abonnement').delete().eq('rapport_id', rapportId);
      }

      setShowModal(false);
      setEditingRapport(null);
      resetForm();
      loadRapports();
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert('Erreur lors de la sauvegarde');
    }
  };

  const handleEdit = async (rapport: RapportWithClient) => {
    setEditingRapport(rapport);
    setFormData({
      statut: rapport.statut || 'brouillon',
      client_id: rapport.client_id || '',
      date_intervention: rapport.date_intervention.split('T')[0],
      heures_travail: rapport.heures_travail?.toString() || '0',
      distance_km: (rapport as any).distance_km?.toString() || '0',
      tarif_horaire_travail: rapport.tarif_horaire_travail?.toString() || '125',
      description_travaux: rapport.description_travaux,
      problemes_rencontres: rapport.problemes_rencontres || '',
      recommandations: rapport.recommandations || '',
      signature_client: rapport.signature_client || '',
      nom_client_signe: rapport.nom_client_signe || '',
      signature_technicien: rapport.signature_technicien || '',
      signature_client_data: rapport.signature_client_data || '',
      rabais_type: (rapport as any).rabais_type || '',
      rabais_valeur: (rapport as any).rabais_valeur?.toString() || '',
      rabais_description: (rapport as any).rabais_description || '',
      impute_abonnement: rapport.impute_abonnement || false,
      heures_imputees: rapport.heures_imputees?.toString() || '',
    });

    if (rapport.client_id) {
      loadClientAbonnement(rapport.client_id);
    }

    const lignesRes = await supabase.from('lignes_travail_rapport').select('*').eq('rapport_id', rapport.id).order('ordre');

    if (lignesRes.data) {
      setLignesTravail(lignesRes.data.map(ligne => ({
        type_travail: ligne.type_travail,
        designation: ligne.designation,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix_unitaire,
        montant: ligne.montant,
      })));
    }

    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Etes-vous sur de vouloir supprimer ce rapport ?')) return;

    try {
      const { error } = await supabase.from('rapports_travail').delete().eq('id', id);
      if (error) throw error;
      loadRapports();
    } catch (error) {
      console.error('Erreur suppression:', error);
      alert('Erreur lors de la suppression');
    }
  };

  const handleArchive = async (rapport: RapportWithClient) => {
    try {
      const { error } = await supabase
        .from('rapports_travail')
        .update({
          archive: true,
          date_archivage: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', rapport.id);

      if (error) throw error;
      loadRapports();
    } catch (error) {
      console.error('Erreur archivage:', error);
    }
  };

  const handleUnarchive = async (rapport: RapportWithClient) => {
    try {
      const { error } = await supabase
        .from('rapports_travail')
        .update({
          archive: false,
          date_archivage: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', rapport.id);

      if (error) throw error;
      loadRapports();
    } catch (error) {
      console.error('Erreur desarchivage:', error);
    }
  };

  const handleUpdateStatus = async (rapport: RapportWithClient, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('rapports_travail')
        .update({
          statut: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', rapport.id);

      if (error) throw error;
      loadRapports();
    } catch (error) {
      console.error('Erreur mise a jour statut:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      statut: 'brouillon',
      client_id: '',
      date_intervention: '',
      heures_travail: '',
      distance_km: '',
      tarif_horaire_travail: '125',
      description_travaux: '',
      problemes_rencontres: '',
      recommandations: '',
      signature_client: '',
      nom_client_signe: '',
      signature_technicien: '',
      signature_client_data: '',
      rabais_type: '',
      rabais_valeur: '',
      rabais_description: '',
      impute_abonnement: false,
      heures_imputees: '',
    });
    setLignesTravail([]);
    setNouvelleLigne({ type_travail: '', designation: '', quantite: '1', prix_unitaire: '' });
    setClientAbonnement(null);
  };

  const handleViewPDF = (rapport: RapportWithClient) => {
    setSelectedRapportForPDF(rapport);
    setShowPDFModal(true);
  };

  const handleSendEmail = async (rapport: RapportWithClient) => {
    if (!rapport.clients?.email) {
      addToast('warning', 'Ce client n\'a pas d\'adresse email');
      return;
    }
    if (!pdfRef.current) return;

    setSendingEmail(true);
    try {
      const result = await sendDocumentEmail({
        pdfContainer: pdfRef.current,
        document_type: 'rapport',
        document_id: rapport.id,
        document_numero: rapport.numero_rapport || '',
        destinataire_email: rapport.clients.email,
        destinataire_nom: rapport.clients.nom_entreprise || '',
        montant: rapport.montant_total?.toFixed(2) || '0.00',
        devise: 'CHF',
        pdf_filename: buildPDFFileName('rpt', rapport.clients?.nom_entreprise, formatDateForFile(new Date(rapport.date_intervention))),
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
    if (!pdfRef.current || !selectedRapportForPDF) return;

    setGeneratingPDF(true);
    try {
      const date = new Date(selectedRapportForPDF.date_intervention);
      const fileName = buildPDFFileName('rpt', selectedRapportForPDF.clients?.nom_entreprise, formatDateForFile(date));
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
      purple: 'bg-purple-100 text-purple-800',
    };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${colorClasses[config.color]}`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </span>
    );
  };

  const activeRapports = rapports.filter(r => !r.archive);
  const archivedRapports = rapports.filter(r => r.archive);

  const filteredRapports = (showArchived ? archivedRapports : activeRapports).filter(rapport => {
    const numeroRapport = rapport.numero_rapport || '';
    const clientName = rapport.clients?.nom_entreprise || '';
    return numeroRapport.toLowerCase().includes(searchTerm.toLowerCase()) ||
      clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rapport.description_travaux.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const rapportsByStatus = {
    brouillon: filteredRapports.filter(r => r.statut === 'brouillon'),
    envoye: filteredRapports.filter(r => r.statut === 'envoye'),
    termine: filteredRapports.filter(r => r.statut === 'termine'),
  };

  const rapportsEnCours = activeRapports.filter(r => r.statut !== 'termine' && r.statut !== 'facture');
  const rapportsTermines = activeRapports.filter(r => r.statut === 'termine');
  const totalRapports = activeRapports.reduce((sum, r) => sum + (r.montant_total || 0), 0);

  const canArchive = (rapport: RapportWithClient) => rapport.statut === 'termine' || rapport.statut === 'facture';

  const renderRapportCard = (rapport: RapportWithClient, compact = false) => {
    return (
      <div key={rapport.id} className={`bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-all ${compact ? '' : 'mb-3'}`}>
        <div className="flex justify-between items-start mb-2">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900 truncate">{rapport.numero_rapport || 'N/A'}</p>
            <p className="text-sm text-gray-600 truncate">{rapport.clients?.nom_entreprise || 'N/A'}</p>
          </div>
          <div className="flex gap-1 ml-2 flex-shrink-0">
            {rapport.statut === 'brouillon' && (
              <button onClick={() => handleUpdateStatus(rapport, 'envoye')} className="text-blue-600 hover:text-blue-800 p-1" title="Marquer envoye">
                <Clock className="w-4 h-4" />
              </button>
            )}
            {rapport.statut === 'envoye' && (
              <button onClick={() => handleUpdateStatus(rapport, 'termine')} className="text-green-600 hover:text-green-800 p-1" title="Terminer">
                <CheckCircle className="w-4 h-4" />
              </button>
            )}
            <button onClick={() => handleViewPDF(rapport)} className="text-gray-600 hover:text-gray-800 p-1" title="PDF">
              <Eye className="w-4 h-4" />
            </button>
            {rapport.statut !== 'facture' && (
              <button onClick={() => handleEdit(rapport)} className="text-blue-600 hover:text-blue-800 p-1" title="Modifier">
                <Edit className="w-4 h-4" />
              </button>
            )}
            {showArchived ? (
              <button onClick={() => handleUnarchive(rapport)} className="text-green-600 hover:text-green-800 p-1" title="Desarchiver">
                <RotateCcw className="w-4 h-4" />
              </button>
            ) : canArchive(rapport) ? (
              <button onClick={() => handleArchive(rapport)} className="text-gray-600 hover:text-gray-800 p-1" title="Archiver">
                <Archive className="w-4 h-4" />
              </button>
            ) : null}
            {rapport.statut !== 'facture' && (
              <button onClick={() => handleDelete(rapport.id)} className="text-red-600 hover:text-red-800 p-1" title="Supprimer">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Date:</span>
            <span>{new Date(rapport.date_intervention).toLocaleDateString('fr-CH')}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-gray-100 mt-2">
            <span className="font-semibold text-gray-700">Total:</span>
            <span className="font-bold text-green-700">{(rapport.montant_total || 0).toFixed(2)} CHF</span>
          </div>
        </div>

        {rapport.description_travaux && (
          <p className="text-xs text-gray-500 mt-2 line-clamp-2">{rapport.description_travaux}</p>
        )}
      </div>
    );
  };

  const renderKanbanColumn = (title: string, items: RapportWithClient[], color: string) => {
    const total = items.reduce((sum, r) => sum + (r.montant_total || 0), 0);
    const colorClasses: Record<string, { bg: string; border: string; text: string }> = {
      gray: { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-700' },
      blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
      green: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700' },
      purple: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700' },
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
          {total > 0 && <p className={`text-sm ${classes.text}`}>{total.toFixed(2)} CHF</p>}
        </div>
        <div className="flex-1 p-2 overflow-y-auto max-h-[calc(100vh-380px)] space-y-2">
          {items.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-8">Aucun rapport</p>
          ) : (
            items.map(rapport => renderRapportCard(rapport, true))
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
              <p className="text-sm text-gray-600">En cours</p>
              <p className="text-xl font-bold text-gray-900">{rapportsEnCours.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-2 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Termines</p>
              <p className="text-xl font-bold text-green-700">{rapportsTermines.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-2 rounded-lg">
              <DollarSign className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Montant total</p>
              <p className="text-xl font-bold text-green-700">{totalRapports.toFixed(2)} CHF</p>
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
              <p className="text-xl font-bold text-gray-700">{archivedRapports.length}</p>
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
          </div>
          <button
            onClick={() => setShowArchived(!showArchived)}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors ${showArchived ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
          >
            <Archive className="w-4 h-4" />
            {showArchived ? 'Voir actifs' : 'Archives'}
            {archivedRapports.length > 0 && !showArchived && (
              <span className="bg-gray-600 text-white text-xs px-1.5 py-0.5 rounded-full">{archivedRapports.length}</span>
            )}
          </button>
        </div>
        <button
          onClick={() => { resetForm(); setEditingRapport(null); setShowModal(true); }}
          className="flex items-center gap-2 bg-green-800 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nouveau rapport
        </button>
      </div>

      {showArchived && (
        <div className="bg-gray-100 border border-gray-300 rounded-lg p-3 flex items-center gap-2">
          <Archive className="w-5 h-5 text-gray-600" />
          <span className="text-gray-700 font-medium">Mode Archives - {archivedRapports.length} rapport(s) archive(s)</span>
        </div>
      )}

      {viewMode === 'kanban' && !showArchived ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {renderKanbanColumn('Brouillons', rapportsByStatus.brouillon, 'gray')}
          {renderKanbanColumn('Envoyes', rapportsByStatus.envoye, 'blue')}
          {renderKanbanColumn('Termines', rapportsByStatus.termine, 'green')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRapports.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center text-gray-500">
              {showArchived ? 'Aucun rapport archive' : 'Aucun rapport trouve'}
            </div>
          ) : (
            filteredRapports.map(rapport => (
              <div key={rapport.id} className="relative">
                {getStatusBadge(rapport.statut || 'brouillon')}
                <div className="mt-2">
                  {renderRapportCard(rapport)}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 pt-8 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-3xl w-full my-8">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingRapport ? 'Modifier le rapport' : 'Nouveau rapport de travail'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Statut</label>
                  <select value={formData.statut} onChange={(e) => setFormData({ ...formData, statut: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" disabled={editingRapport?.statut === 'facture'}>
                    <option value="brouillon">Brouillon</option>
                    <option value="envoye">Envoye</option>
                    <option value="termine">Termine</option>
                    <option value="facture">Facture</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Client</label>
                  <select value={formData.client_id} onChange={(e) => handleClientChange(e.target.value)} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500">
                    <option value="">Selectionner un client</option>
                    {clients.map((client) => (<option key={client.id} value={client.id}>{client.nom_entreprise}</option>))}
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
                  <label className="block text-base font-semibold text-gray-900 mb-2">Date d'intervention *</label>
                  <input type="date" required value={formData.date_intervention} onChange={(e) => setFormData({ ...formData, date_intervention: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Heures de travail *</label>
                  <input type="number" step="0.5" min="0" required value={formData.heures_travail} onChange={(e) => setFormData({ ...formData, heures_travail: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" />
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
                  <input type="number" step="0.5" min="0" value={formData.tarif_horaire_travail} onChange={(e) => setFormData({ ...formData, tarif_horaire_travail: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" />
                </div>

                <div className="md:col-span-2 border-t border-gray-300 pt-4">
                  <h3 className="text-base font-semibold text-gray-900 mb-3">Lignes de travail</h3>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Type de travail *</label>
                        <select value={nouvelleLigne.type_travail} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, type_travail: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500">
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
                        <input type="text" value={nouvelleLigne.designation} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, designation: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" placeholder="Description detaillee..." />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantite</label>
                        <input type="number" step="0.5" min="0" value={nouvelleLigne.quantite} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, quantite: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prix unitaire (CHF) *</label>
                        <input type="number" step="0.5" min="0" value={nouvelleLigne.prix_unitaire} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, prix_unitaire: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" />
                      </div>
                    </div>
                    <button type="button" onClick={ajouterLigneTravail} className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors text-sm">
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
                            <div className="text-sm text-gray-600 mt-1">{ligne.quantite} x {ligne.prix_unitaire.toFixed(2)} CHF = {ligne.montant.toFixed(2)} CHF</div>
                          </div>
                          <button type="button" onClick={() => supprimerLigneTravail(index)} className="text-red-600 hover:text-red-800 p-1"><Trash2 className="w-4 h-4" /></button>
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
                      <select value={formData.rabais_type} onChange={(e) => setFormData({ ...formData, rabais_type: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500">
                        <option value="">Aucun rabais</option>
                        <option value="pourcentage">Pourcentage (%)</option>
                        <option value="montant">Montant fixe (CHF)</option>
                      </select>
                    </div>
                    {formData.rabais_type && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Valeur {formData.rabais_type === 'pourcentage' ? '(%)' : '(CHF)'}</label>
                          <input type="number" step="0.01" min="0" value={formData.rabais_valeur} onChange={(e) => setFormData({ ...formData, rabais_valeur: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Description (optionnel)</label>
                          <input type="text" value={formData.rabais_description} onChange={(e) => setFormData({ ...formData, rabais_description: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500" placeholder="Ex: Remise fidelite..." />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="md:col-span-2 bg-green-100 border border-green-300 rounded-lg p-4">
                  {(() => {
                    const fraisDeplacement = calculateTravelFee(parseFloat(formData.distance_km) || 0);
                    const sousTotal = ((parseFloat(formData.heures_travail) || 0) * (parseFloat(formData.tarif_horaire_travail) || 0)) + fraisDeplacement + lignesTravail.reduce((sum, ligne) => sum + ligne.montant, 0);
                    const rabaisValeur = parseFloat(formData.rabais_valeur) || 0;
                    let montantRabais = 0;
                    if (formData.rabais_type === 'pourcentage' && rabaisValeur > 0) { montantRabais = sousTotal * (rabaisValeur / 100); }
                    else if (formData.rabais_type === 'montant' && rabaisValeur > 0) { montantRabais = rabaisValeur; }
                    const total = sousTotal - montantRabais;
                    return (
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm"><span className="text-gray-700">Sous-total:</span><span className="font-semibold text-gray-900">{sousTotal.toFixed(2)} CHF</span></div>
                        {montantRabais > 0 && (<div className="flex justify-between items-center text-sm text-red-600"><span>Rabais {formData.rabais_type === 'pourcentage' ? `(${rabaisValeur}%)` : ''}:</span><span className="font-semibold">-{montantRabais.toFixed(2)} CHF</span></div>)}
                        <div className="flex justify-between items-center pt-2 border-t border-green-300"><span className="text-lg font-bold text-gray-900">MONTANT TOTAL:</span><span className="text-3xl font-bold text-green-700">{total.toFixed(2)} CHF</span></div>
                      </div>
                    );
                  })()}
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Description des travaux *</label>
                  <textarea required value={formData.description_travaux} onChange={(e) => setFormData({ ...formData, description_travaux: e.target.value })} rows={4} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" placeholder="Decrivez en detail les travaux effectues..." />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Problemes rencontres</label>
                  <textarea value={formData.problemes_rencontres} onChange={(e) => setFormData({ ...formData, problemes_rencontres: e.target.value })} rows={3} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" placeholder="Decrivez les problemes rencontres..." />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Recommandations</label>
                  <textarea value={formData.recommandations} onChange={(e) => setFormData({ ...formData, recommandations: e.target.value })} rows={3} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" placeholder="Recommandations pour le client..." />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Nom du signataire client</label>
                  <input type="text" value={formData.nom_client_signe} onChange={(e) => setFormData({ ...formData, nom_client_signe: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500" placeholder="Nom de la personne qui a signe" />
                </div>

                <div className="md:col-span-2 border-t border-gray-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Signatures</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Signature technicien</label>
                      {formData.signature_technicien ? (
                        <div className="relative border-2 border-green-200 rounded-lg p-2 bg-green-50">
                          <img src={formData.signature_technicien} alt="Signature technicien" className="w-full h-24 object-contain" />
                          <button type="button" onClick={() => setFormData({ ...formData, signature_technicien: '' })} className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full hover:bg-red-700"><X className="w-3 h-3" /></button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setShowSignaturePad('technicien')} className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-all">
                          <PenTool className="w-5 h-5 text-gray-400" />
                          <span className="text-gray-600">Ajouter signature</span>
                        </button>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Signature client</label>
                      {formData.signature_client_data ? (
                        <div className="relative border-2 border-blue-200 rounded-lg p-2 bg-blue-50">
                          <img src={formData.signature_client_data} alt="Signature client" className="w-full h-24 object-contain" />
                          <button type="button" onClick={() => setFormData({ ...formData, signature_client_data: '' })} className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full hover:bg-red-700"><X className="w-3 h-3" /></button>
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
                <button type="button" onClick={() => { setShowModal(false); setEditingRapport(null); resetForm(); }} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Annuler</button>
                <button type="submit" className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-700 transition-colors">{editingRapport ? 'Mettre a jour' : 'Creer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSignaturePad && (
        <SignaturePad
          title={showSignaturePad === 'technicien' ? 'Signature du technicien' : 'Signature du client'}
          onSave={(signature) => {
            if (showSignaturePad === 'technicien') { setFormData({ ...formData, signature_technicien: signature }); }
            else { setFormData({ ...formData, signature_client_data: signature }); }
            setShowSignaturePad(null);
          }}
          onCancel={() => setShowSignaturePad(null)}
        />
      )}

      {showPDFModal && selectedRapportForPDF && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex flex-col gap-3 sticky top-0 bg-white z-10 rounded-t-xl">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold text-gray-900">Apercu du Rapport</h2>
                <div className="flex gap-3 items-center">
                  <button onClick={() => handleSendEmail(selectedRapportForPDF)} disabled={sendingEmail} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    {sendingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                    {sendingEmail ? 'Envoi...' : 'Envoyer par email'}
                  </button>
                  <button onClick={handleDownloadPDF} disabled={generatingPDF} className="flex items-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    <Download className="w-4 h-4" />
                    {generatingPDF ? 'Generation...' : 'Telecharger PDF'}
                  </button>
                  <button onClick={() => { setShowPDFModal(false); setSelectedRapportForPDF(null); setCciEnabled(false); }} className="text-gray-500 hover:text-gray-700"><X className="w-6 h-6" /></button>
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
              <EmailSendHistory documentId={selectedRapportForPDF.id} refreshKey={emailRefreshKey} />
            </div>
            <div className="p-6 bg-gray-100 overflow-auto" style={{ maxHeight: 'calc(100vh - 200px)' }}>
              <RapportPDFTemplate ref={pdfRef} rapport={selectedRapportForPDF} client={selectedRapportForPDF.clients!} lignesTravail={selectedRapportForPDF.lignes_travail_rapport || []} lignesOptions={[]} />
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
