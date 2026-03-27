import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, CreditCard as Edit, Trash2, FileText, Clock, CheckCircle, XCircle, X, Download, Eye, Percent, Tag, Archive, RotateCcw, LayoutGrid, List, DollarSign, AlertCircle, Mail, CreditCard, AlertTriangle, Loader2 } from 'lucide-react';
import type { Database } from '../lib/database.types';
import { RapportPDFTemplate } from './RapportPDFTemplate';
import { generatePDFFromPages, formatDateForFile, buildPDFFileName } from '../lib/pdf-utils';
import { useAuth } from '../contexts/AuthContext';
import { calculateTravelFee, getTravelZoneDescription } from '../lib/travel-fees';
import { sendDocumentEmail } from '../lib/email-service';
import { ToastContainer, createToast, type ToastMessage } from './Toast';
import { EmailSendHistory } from './EmailSendHistory';

type Devis = Database['public']['Tables']['rapports_travail']['Row'] & {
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

interface LigneOption {
  titre_option: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  montant: number;
}

interface DevisWithClient extends Devis {
  clients?: Client;
  lignes_travail_rapport?: LigneTravail[];
  lignes_options_rapport?: LigneOption[];
}

const STATUS_CONFIG = {
  brouillon: { label: 'Brouillon', color: 'gray', icon: FileText },
  envoye: { label: 'Envoye', color: 'blue', icon: Clock },
  accepte: { label: 'Accepte', color: 'green', icon: CheckCircle },
  refuse: { label: 'Refuse', color: 'red', icon: XCircle },
  facture: { label: 'Facture', color: 'purple', icon: DollarSign },
};

export function Devis() {
  const { user } = useAuth();
  const [devisList, setDevisList] = useState<DevisWithClient[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingDevis, setEditingDevis] = useState<Devis | null>(null);
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [selectedDevisForPDF, setSelectedDevisForPDF] = useState<DevisWithClient | null>(null);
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

  const [lignesOptions, setLignesOptions] = useState<LigneOption[]>([]);

  const [nouvelleOption, setNouvelleOption] = useState({
    titre_option: '',
    designation: '',
    quantite: '1',
    prix_unitaire: '',
  });

  useEffect(() => {
    loadDevis();
    loadClients();
  }, []);

  const loadDevis = async () => {
    try {
      const { data, error } = await supabase
        .from('rapports_travail')
        .select('*, clients(*), lignes_travail_rapport(*), lignes_options_rapport(*)')
        .eq('type', 'devis')
        .order('date_intervention', { ascending: false });

      if (error) throw error;
      setDevisList(data || []);
    } catch (error) {
      console.error('Erreur chargement devis:', error);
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
        type: 'devis',
        statut: formData.statut,
        client_id: formData.client_id || null,
        date_intervention: formData.date_intervention,
        heures_travail: heuresTravail,
        distance_km: distanceKm,
        frais_deplacement: fraisDeplacement,
        tarif_horaire_travail: tarifTravail,
        montant_total: montantTotal,
        description_travaux: formData.description_travaux,
        rabais_type: formData.rabais_type || null,
        rabais_valeur: rabaisValeur,
        rabais_description: formData.rabais_description || null,
        impute_abonnement: formData.impute_abonnement,
        heures_imputees: heuresImputees,
        abonnement_id: formData.impute_abonnement && clientAbonnement ? clientAbonnement.id : null,
      };

      let devisId: string;

      if (editingDevis) {
        const { error } = await supabase
          .from('rapports_travail')
          .update({ ...dataToSave, updated_by: user?.id || null, updated_at: new Date().toISOString() })
          .eq('id', editingDevis.id);

        if (error) throw error;
        devisId = editingDevis.id;

        await supabase.from('lignes_travail_rapport').delete().eq('rapport_id', devisId);
        await supabase.from('lignes_options_rapport').delete().eq('rapport_id', devisId);
      } else {
        const { data, error } = await supabase
          .from('rapports_travail')
          .insert([{ ...dataToSave, created_by: user?.id || null }])
          .select()
          .single();

        if (error) throw error;
        devisId = data.id;
      }

      if (lignesTravail.length > 0) {
        const lignesAInserer = lignesTravail.map((ligne, index) => ({
          rapport_id: devisId,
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

      if (lignesOptions.length > 0) {
        const optionsAInserer = lignesOptions.map((option, index) => ({
          rapport_id: devisId,
          titre_option: option.titre_option,
          designation: option.designation,
          quantite: option.quantite,
          prix_unitaire: option.prix_unitaire,
          montant: option.montant,
          ordre: index,
        }));

        const { error: optionsError } = await supabase.from('lignes_options_rapport').insert(optionsAInserer);
        if (optionsError) throw optionsError;
      }

      setShowModal(false);
      setEditingDevis(null);
      resetForm();
      loadDevis();
    } catch (error: any) {
      console.error('Erreur sauvegarde:', error);
      alert(`Erreur lors de la sauvegarde: ${error.message || JSON.stringify(error)}`);
    }
  };

  const handleEdit = async (devis: DevisWithClient) => {
    setEditingDevis(devis);
    setFormData({
      statut: devis.statut || 'brouillon',
      client_id: devis.client_id || '',
      date_intervention: devis.date_intervention.split('T')[0],
      heures_travail: devis.heures_travail?.toString() || '0',
      distance_km: (devis as any).distance_km?.toString() || '0',
      tarif_horaire_travail: devis.tarif_horaire_travail?.toString() || '125',
      description_travaux: devis.description_travaux,
      rabais_type: (devis as any).rabais_type || '',
      rabais_valeur: (devis as any).rabais_valeur?.toString() || '',
      rabais_description: (devis as any).rabais_description || '',
      impute_abonnement: (devis as any).impute_abonnement || false,
      heures_imputees: (devis as any).heures_imputees?.toString() || '',
    });

    if (devis.client_id) {
      loadClientAbonnement(devis.client_id);
    }

    const [lignesRes, optionsRes] = await Promise.all([
      supabase.from('lignes_travail_rapport').select('*').eq('rapport_id', devis.id).order('ordre'),
      supabase.from('lignes_options_rapport').select('*').eq('rapport_id', devis.id).order('ordre'),
    ]);

    if (lignesRes.data) {
      setLignesTravail(lignesRes.data.map(ligne => ({
        type_travail: ligne.type_travail,
        designation: ligne.designation,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix_unitaire,
        montant: ligne.montant,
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
    if (!confirm('Etes-vous sur de vouloir supprimer ce devis ?')) return;

    try {
      const { error } = await supabase.from('rapports_travail').delete().eq('id', id);
      if (error) throw error;
      loadDevis();
    } catch (error) {
      console.error('Erreur suppression:', error);
      alert('Erreur lors de la suppression');
    }
  };

  const handleArchive = async (devis: DevisWithClient) => {
    try {
      const { error } = await supabase
        .from('rapports_travail')
        .update({
          archive: true,
          date_archivage: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', devis.id);

      if (error) throw error;
      loadDevis();
    } catch (error) {
      console.error('Erreur archivage:', error);
    }
  };

  const handleUnarchive = async (devis: DevisWithClient) => {
    try {
      const { error } = await supabase
        .from('rapports_travail')
        .update({
          archive: false,
          date_archivage: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', devis.id);

      if (error) throw error;
      loadDevis();
    } catch (error) {
      console.error('Erreur desarchivage:', error);
    }
  };

  const handleUpdateStatus = async (devis: DevisWithClient, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('rapports_travail')
        .update({
          statut: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', devis.id);

      if (error) throw error;
      loadDevis();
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
      rabais_type: '',
      rabais_valeur: '',
      rabais_description: '',
      impute_abonnement: false,
      heures_imputees: '',
    });
    setLignesTravail([]);
    setNouvelleLigne({ type_travail: '', designation: '', quantite: '1', prix_unitaire: '' });
    setLignesOptions([]);
    setNouvelleOption({ titre_option: '', designation: '', quantite: '1', prix_unitaire: '' });
    setClientAbonnement(null);
  };

  const handleViewPDF = (devis: DevisWithClient) => {
    setSelectedDevisForPDF(devis);
    setShowPDFModal(true);
  };

  const handleSendEmail = async (devis: DevisWithClient) => {
    if (!devis.clients?.email) {
      addToast('warning', 'Ce client n\'a pas d\'adresse email');
      return;
    }
    if (!pdfRef.current) return;

    setSendingEmail(true);
    try {
      const result = await sendDocumentEmail({
        pdfContainer: pdfRef.current,
        document_type: 'devis',
        document_id: devis.id,
        document_numero: devis.numero_rapport || '',
        destinataire_email: devis.clients.email,
        destinataire_nom: devis.clients.nom_entreprise || '',
        montant: devis.montant_total?.toFixed(2) || '0.00',
        devise: (devis as any).devise || 'CHF',
        pdf_filename: buildPDFFileName('devis', devis.clients?.nom_entreprise, formatDateForFile(new Date(devis.date_intervention))),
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
    if (!pdfRef.current || !selectedDevisForPDF) return;

    setGeneratingPDF(true);
    try {
      const date = new Date(selectedDevisForPDF.date_intervention);
      const fileName = buildPDFFileName('devis', selectedDevisForPDF.clients?.nom_entreprise, formatDateForFile(date));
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
      purple: 'bg-purple-100 text-purple-800',
    };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${colorClasses[config.color]}`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </span>
    );
  };

  const activeDevis = devisList.filter(d => !d.archive);
  const archivedDevis = devisList.filter(d => d.archive);

  const filteredDevis = (showArchived ? archivedDevis : activeDevis).filter(devis => {
    const numeroDevis = devis.numero_rapport || '';
    const clientName = devis.clients?.nom_entreprise || '';
    return numeroDevis.toLowerCase().includes(searchTerm.toLowerCase()) ||
      clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      devis.description_travaux.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const devisByStatus = {
    brouillon: filteredDevis.filter(d => d.statut === 'brouillon'),
    envoye: filteredDevis.filter(d => d.statut === 'envoye'),
    accepte: filteredDevis.filter(d => d.statut === 'accepte'),
    refuse: filteredDevis.filter(d => d.statut === 'refuse'),
  };

  const devisEnAttente = activeDevis.filter(d => d.statut === 'envoye');
  const devisAcceptes = activeDevis.filter(d => d.statut === 'accepte');
  const totalEnAttente = devisEnAttente.reduce((sum, d) => sum + (d.montant_total || 0), 0);
  const totalAcceptes = devisAcceptes.reduce((sum, d) => sum + (d.montant_total || 0), 0);

  const canArchive = (devis: DevisWithClient) => {
    return devis.statut === 'accepte' || devis.statut === 'refuse' || devis.statut === 'facture';
  };

  const renderDevisCard = (devis: DevisWithClient, compact = false) => {
    return (
      <div key={devis.id} className={`bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-all ${compact ? '' : 'mb-3'}`}>
        <div className="flex justify-between items-start mb-2">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900 truncate">{devis.numero_rapport || 'N/A'}</p>
            <p className="text-sm text-gray-600 truncate">{devis.clients?.nom_entreprise || 'N/A'}</p>
          </div>
          <div className="flex gap-1 ml-2 flex-shrink-0">
            {devis.statut === 'brouillon' && (
              <button onClick={() => handleUpdateStatus(devis, 'envoye')} className="text-blue-600 hover:text-blue-800 p-1" title="Envoyer">
                <Clock className="w-4 h-4" />
              </button>
            )}
            {devis.statut === 'envoye' && (
              <>
                <button onClick={() => handleUpdateStatus(devis, 'accepte')} className="text-green-600 hover:text-green-800 p-1" title="Accepter">
                  <CheckCircle className="w-4 h-4" />
                </button>
                <button onClick={() => handleUpdateStatus(devis, 'refuse')} className="text-red-600 hover:text-red-800 p-1" title="Refuser">
                  <XCircle className="w-4 h-4" />
                </button>
              </>
            )}
            <button onClick={() => handleViewPDF(devis)} className="text-gray-600 hover:text-gray-800 p-1" title="PDF">
              <Eye className="w-4 h-4" />
            </button>
            {devis.statut !== 'facture' && (
              <button onClick={() => handleEdit(devis)} className="text-blue-600 hover:text-blue-800 p-1" title="Modifier">
                <Edit className="w-4 h-4" />
              </button>
            )}
            {showArchived ? (
              <button onClick={() => handleUnarchive(devis)} className="text-green-600 hover:text-green-800 p-1" title="Desarchiver">
                <RotateCcw className="w-4 h-4" />
              </button>
            ) : canArchive(devis) ? (
              <button onClick={() => handleArchive(devis)} className="text-gray-600 hover:text-gray-800 p-1" title="Archiver">
                <Archive className="w-4 h-4" />
              </button>
            ) : null}
            {devis.statut !== 'facture' && (
              <button onClick={() => handleDelete(devis.id)} className="text-red-600 hover:text-red-800 p-1" title="Supprimer">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Date:</span>
            <span>{new Date(devis.date_intervention).toLocaleDateString('fr-CH')}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-gray-100 mt-2">
            <span className="font-semibold text-gray-700">Total:</span>
            <span className="font-bold text-blue-700">{(devis.montant_total || 0).toFixed(2)} CHF</span>
          </div>
        </div>

        {devis.description_travaux && (
          <p className="text-xs text-gray-500 mt-2 line-clamp-2">{devis.description_travaux}</p>
        )}
      </div>
    );
  };

  const renderKanbanColumn = (title: string, items: DevisWithClient[], color: string) => {
    const total = items.reduce((sum, d) => sum + (d.montant_total || 0), 0);
    const colorClasses: Record<string, { bg: string; border: string; text: string }> = {
      gray: { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-700' },
      blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
      green: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700' },
      red: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700' },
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
            <p className="text-center text-gray-400 text-sm py-8">Aucun devis</p>
          ) : (
            items.map(devis => renderDevisCard(devis, true))
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <Clock className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">En attente</p>
              <p className="text-xl font-bold text-gray-900">{devisEnAttente.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <DollarSign className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Montant en attente</p>
              <p className="text-xl font-bold text-blue-700">{totalEnAttente.toFixed(2)} CHF</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-2 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Acceptes</p>
              <p className="text-xl font-bold text-green-700">{devisAcceptes.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-2 rounded-lg">
              <DollarSign className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Montant accepte</p>
              <p className="text-xl font-bold text-green-700">{totalAcceptes.toFixed(2)} CHF</p>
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
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-2 text-sm flex items-center gap-1 ${viewMode === 'kanban' ? 'bg-blue-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
            >
              <LayoutGrid className="w-4 h-4" />
              Kanban
            </button>
            <button
              onClick={() => setViewMode('liste')}
              className={`px-3 py-2 text-sm flex items-center gap-1 ${viewMode === 'liste' ? 'bg-blue-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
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
            {archivedDevis.length > 0 && !showArchived && (
              <span className="bg-gray-600 text-white text-xs px-1.5 py-0.5 rounded-full">{archivedDevis.length}</span>
            )}
          </button>
        </div>
        <button
          onClick={() => { resetForm(); setEditingDevis(null); setShowModal(true); }}
          className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nouveau devis
        </button>
      </div>

      {showArchived && (
        <div className="bg-gray-100 border border-gray-300 rounded-lg p-3 flex items-center gap-2">
          <Archive className="w-5 h-5 text-gray-600" />
          <span className="text-gray-700 font-medium">Mode Archives - {archivedDevis.length} devis archive(s)</span>
        </div>
      )}

      {viewMode === 'kanban' && !showArchived ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {renderKanbanColumn('Brouillons', devisByStatus.brouillon, 'gray')}
          {renderKanbanColumn('Envoyes', devisByStatus.envoye, 'blue')}
          {renderKanbanColumn('Acceptes', devisByStatus.accepte, 'green')}
          {renderKanbanColumn('Refuses', devisByStatus.refuse, 'red')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDevis.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center text-gray-500">
              {showArchived ? 'Aucun devis archive' : 'Aucun devis trouve'}
            </div>
          ) : (
            filteredDevis.map(devis => (
              <div key={devis.id} className="relative">
                {getStatusBadge(devis.statut || 'brouillon')}
                <div className="mt-2">
                  {renderDevisCard(devis)}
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
                {editingDevis ? 'Modifier le devis' : 'Nouveau devis'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Statut</label>
                  <select value={formData.statut} onChange={(e) => setFormData({ ...formData, statut: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" disabled={editingDevis?.statut === 'facture'}>
                    <option value="brouillon">Brouillon</option>
                    <option value="envoye">Envoye</option>
                    <option value="accepte">Accepte</option>
                    <option value="refuse">Refuse</option>
                    <option value="facture">Facture</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Client</label>
                  <select value={formData.client_id} onChange={(e) => handleClientChange(e.target.value)} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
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
                        Les heures imputees s'afficheront a 0 CHF avec mention "Inclus dans l'abo" (decompte effectif lors de la facturation)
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
                  <input type="date" required value={formData.date_intervention} onChange={(e) => setFormData({ ...formData, date_intervention: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Heures de travail *</label>
                  <input type="number" step="0.5" min="0" required value={formData.heures_travail} onChange={(e) => setFormData({ ...formData, heures_travail: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Distance (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={formData.distance_km}
                    onChange={(e) => setFormData({ ...formData, distance_km: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
                  <input type="number" step="0.5" min="0" value={formData.tarif_horaire_travail} onChange={(e) => setFormData({ ...formData, tarif_horaire_travail: e.target.value })} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                </div>

                <div className="md:col-span-2 border-t border-gray-300 pt-4">
                  <h3 className="text-base font-semibold text-gray-900 mb-3">Lignes du devis</h3>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                        <select value={nouvelleLigne.type_travail} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, type_travail: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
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
                        <input type="text" value={nouvelleLigne.designation} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, designation: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Description detaillee..." />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantite</label>
                        <input type="number" step="0.5" min="0" value={nouvelleLigne.quantite} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, quantite: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prix unitaire (CHF) *</label>
                        <input type="number" step="0.5" min="0" value={nouvelleLigne.prix_unitaire} onChange={(e) => setNouvelleLigne({ ...nouvelleLigne, prix_unitaire: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                      </div>
                    </div>
                    <button type="button" onClick={ajouterLigneTravail} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm">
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
                    <Tag className="w-5 h-5 text-orange-600" />
                    Options / Alternatives (non inclus dans le total)
                  </h3>
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Titre de l'option *</label>
                        <input type="text" value={nouvelleOption.titre_option} onChange={(e) => setNouvelleOption({ ...nouvelleOption, titre_option: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500" placeholder="Ex: Option 1, Alternative A..." />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Designation *</label>
                        <input type="text" value={nouvelleOption.designation} onChange={(e) => setNouvelleOption({ ...nouvelleOption, designation: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500" placeholder="Description du materiel ou travaux..." />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantite</label>
                        <input type="number" step="1" min="1" value={nouvelleOption.quantite} onChange={(e) => setNouvelleOption({ ...nouvelleOption, quantite: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prix unitaire (CHF) *</label>
                        <input type="number" step="0.01" min="0" value={nouvelleOption.prix_unitaire} onChange={(e) => setNouvelleOption({ ...nouvelleOption, prix_unitaire: e.target.value })} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500" />
                      </div>
                    </div>
                    <button type="button" onClick={ajouterLigneOption} className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors text-sm">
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
                            <div className="text-sm text-gray-600 mt-1">{option.quantite} x {option.prix_unitaire.toFixed(2)} CHF = {option.montant.toFixed(2)} CHF</div>
                          </div>
                          <button type="button" onClick={() => supprimerLigneOption(index)} className="text-red-600 hover:text-red-800 p-1"><Trash2 className="w-4 h-4" /></button>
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

                <div className="md:col-span-2 bg-blue-100 border border-blue-300 rounded-lg p-4">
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
                        <div className="flex justify-between items-center pt-2 border-t border-blue-300"><span className="text-lg font-bold text-gray-900">MONTANT TOTAL:</span><span className="text-3xl font-bold text-blue-700">{total.toFixed(2)} CHF</span></div>
                      </div>
                    );
                  })()}
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">Description des travaux *</label>
                  <textarea required value={formData.description_travaux} onChange={(e) => setFormData({ ...formData, description_travaux: e.target.value })} rows={4} className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Decrivez en detail les travaux proposes..." />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button type="button" onClick={() => { setShowModal(false); setEditingDevis(null); resetForm(); }} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Annuler</button>
                <button type="submit" className="px-4 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-600 transition-colors">{editingDevis ? 'Mettre a jour' : 'Creer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPDFModal && selectedDevisForPDF && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex flex-col gap-3 sticky top-0 bg-white z-10 rounded-t-xl">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold text-gray-900">Apercu du Devis</h2>
                <div className="flex gap-3 items-center">
                  <button onClick={() => handleSendEmail(selectedDevisForPDF)} disabled={sendingEmail} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    {sendingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                    {sendingEmail ? 'Envoi...' : 'Envoyer par email'}
                  </button>
                  <button onClick={handleDownloadPDF} disabled={generatingPDF} className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    <Download className="w-4 h-4" />
                    {generatingPDF ? 'Generation...' : 'Telecharger PDF'}
                  </button>
                  <button onClick={() => { setShowPDFModal(false); setSelectedDevisForPDF(null); setCciEnabled(false); }} className="text-gray-500 hover:text-gray-700"><X className="w-6 h-6" /></button>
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
              <EmailSendHistory documentId={selectedDevisForPDF.id} refreshKey={emailRefreshKey} />
            </div>
            <div className="p-6 bg-gray-100 overflow-auto" style={{ maxHeight: 'calc(100vh - 200px)' }}>
              <RapportPDFTemplate ref={pdfRef} rapport={selectedDevisForPDF} client={selectedDevisForPDF.clients!} lignesTravail={selectedDevisForPDF.lignes_travail_rapport || []} lignesOptions={selectedDevisForPDF.lignes_options_rapport || []} />
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
