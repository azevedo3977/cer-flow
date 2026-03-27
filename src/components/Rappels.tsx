import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Search, CreditCard as Edit, Eye, Download, Bell, AlertTriangle, Calendar, CreditCard, FileText, Clock, DollarSign, Trash2, Plus, RotateCcw, Mail, Loader2, X } from 'lucide-react';
import type { Database } from '../lib/database.types';
import { generatePDFFromPages, buildPDFFileName, formatDateForFile } from '../lib/pdf-utils';
import { RappelPDFTemplate } from './RappelPDFTemplate';
import { sendDocumentEmail } from '../lib/email-service';
import { ToastContainer, createToast, type ToastMessage } from './Toast';

type Facture = Database['public']['Tables']['factures']['Row'] & {
  date_premier_rappel?: string | null;
  date_deuxieme_rappel?: string | null;
  nombre_rappels?: number;
  frais_rappel?: number;
};

type Client = Database['public']['Tables']['clients']['Row'];

interface FactureWithClient extends Facture {
  clients?: Client;
  lignes_travail_facture?: LigneTravailFacture[];
}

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

const FRAIS_PREMIER_RAPPEL = 20;
const FRAIS_DEUXIEME_RAPPEL = 30;

export function Rappels() {
  const [factures, setFactures] = useState<FactureWithClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'en_attente' | 'premier' | 'deuxieme'>('all');
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingFacture, setEditingFacture] = useState<FactureWithClient | null>(null);
  const [typeRappel, setTypeRappel] = useState<'premier' | 'deuxieme'>('premier');
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [selectedFactureForPDF, setSelectedFactureForPDF] = useState<FactureWithClient | null>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [cciEnabled, setCciEnabled] = useState(false);

  const addToast = (type: ToastMessage['type'], message: string) => {
    setToasts(prev => [...prev, createToast(type, message)]);
  };
  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const [formData, setFormData] = useState({
    frais_rappel: '',
    date_premier_rappel: '',
    date_deuxieme_rappel: '',
    nombre_rappels: 0,
  });

  useEffect(() => {
    loadFacturesWithRappels();
  }, []);

  const loadFacturesWithRappels = async () => {
    try {
      const { data, error } = await supabase
        .from('factures')
        .select('*, clients(*)')
        .in('statut', ['envoyee', 'en_retard', 'partiellement_payee'])
        .order('date_echeance', { ascending: true });

      if (error) throw error;

      const facturesWithLignes = await Promise.all(
        (data || []).map(async (facture) => {
          const lignesRes = await supabase
            .from('lignes_travail_facture')
            .select('*')
            .eq('facture_id', facture.id)
            .order('ordre');

          return {
            ...facture,
            lignes_travail_facture: lignesRes.data || [],
          };
        })
      );

      const facturesEnRetard = facturesWithLignes.filter(f => {
        const echeance = new Date(f.date_echeance);
        const joursRetard = Math.ceil((new Date().getTime() - echeance.getTime()) / (1000 * 60 * 60 * 24));
        return joursRetard > 0;
      });

      setFactures(facturesEnRetard);
    } catch (error) {
      console.error('Erreur chargement factures:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (facture: FactureWithClient) => {
    setEditingFacture(facture);
    setFormData({
      frais_rappel: (facture.frais_rappel || 0).toString(),
      date_premier_rappel: facture.date_premier_rappel || '',
      date_deuxieme_rappel: facture.date_deuxieme_rappel || '',
      nombre_rappels: facture.nombre_rappels || 0,
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!editingFacture) return;

    try {
      const { error } = await supabase
        .from('factures')
        .update({
          frais_rappel: parseFloat(formData.frais_rappel) || 0,
          date_premier_rappel: formData.date_premier_rappel || null,
          date_deuxieme_rappel: formData.date_deuxieme_rappel || null,
          nombre_rappels: formData.nombre_rappels,
        })
        .eq('id', editingFacture.id);

      if (error) throw error;

      setShowEditModal(false);
      setEditingFacture(null);
      loadFacturesWithRappels();
    } catch (error) {
      console.error('Erreur mise à jour rappel:', error);
      alert('Erreur lors de la mise à jour du rappel');
    }
  };

  const handleGenerateRappel = async (facture: FactureWithClient, type: 'premier' | 'deuxieme') => {
    try {
      const nombreRappels = type === 'premier' ? 1 : 2;
      const fraisRappel = type === 'premier' ? FRAIS_PREMIER_RAPPEL : FRAIS_DEUXIEME_RAPPEL;

      const updateData: any = {
        nombre_rappels: nombreRappels,
        frais_rappel: fraisRappel,
      };

      if (type === 'premier') {
        updateData.date_premier_rappel = new Date().toISOString();
      } else {
        updateData.date_deuxieme_rappel = new Date().toISOString();
      }

      const { error } = await supabase
        .from('factures')
        .update(updateData)
        .eq('id', facture.id);

      if (error) throw error;

      const updatedFacture = { ...facture, ...updateData };
      setSelectedFactureForPDF(updatedFacture as FactureWithClient);
      setTypeRappel(type);
      setShowPDFModal(true);

      loadFacturesWithRappels();
    } catch (error) {
      console.error('Erreur génération rappel:', error);
      alert('Erreur lors de la génération du rappel');
    }
  };

  const handleViewRappel = (facture: FactureWithClient, type: 'premier' | 'deuxieme') => {
    setSelectedFactureForPDF(facture);
    setTypeRappel(type);
    setShowPDFModal(true);
  };

  const handleDownloadPDF = async () => {
    if (!pdfRef.current || !selectedFactureForPDF) return;

    setGeneratingPDF(true);
    try {
      const rappelNum = typeRappel === 'premier' ? '1' : '2';
      const fileName = `Rappel_${rappelNum}_${selectedFactureForPDF.numero_facture}.pdf`;
      await generatePDFFromPages(pdfRef.current, fileName);
    } catch (error) {
      console.error('Erreur generation PDF:', error);
      addToast('error', 'Erreur lors de la generation du PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const handleSendRappelEmail = async () => {
    if (!pdfRef.current || !selectedFactureForPDF) return;

    if (!selectedFactureForPDF.clients?.email) {
      addToast('warning', 'Ce client n\'a pas d\'adresse email');
      return;
    }

    setSendingEmail(true);
    try {
      const echeance = new Date(selectedFactureForPDF.date_echeance);
      const joursRetard = Math.ceil((new Date().getTime() - echeance.getTime()) / (1000 * 60 * 60 * 24));
      const montantDu = selectedFactureForPDF.montant_ttc - selectedFactureForPDF.montant_paye;
      const fraisRappelMontant = typeRappel === 'deuxieme' ? 30 : 0;
      const totalAvecFrais = montantDu + fraisRappelMontant;
      const prefix = `rappel${typeRappel === 'deuxieme' ? '2' : ''}`;

      const result = await sendDocumentEmail({
        pdfContainer: pdfRef.current,
        document_type: typeRappel === 'premier' ? 'rappel_1' : 'rappel_2',
        document_id: selectedFactureForPDF.id,
        document_numero: selectedFactureForPDF.numero_facture,
        destinataire_email: selectedFactureForPDF.clients.email,
        destinataire_nom: selectedFactureForPDF.clients.nom_entreprise || '',
        montant: montantDu.toFixed(2),
        devise: selectedFactureForPDF.devise || 'CHF',
        pdf_filename: buildPDFFileName(prefix, selectedFactureForPDF.clients?.nom_entreprise, formatDateForFile(new Date())),
        jours_retard: joursRetard,
        frais_rappel: fraisRappelMontant,
        nouveau_total: totalAvecFrais,
        cci_email: cciEnabled ? 'info@certecservice.ch' : undefined,
      });
      addToast(result.success ? 'success' : 'error', result.message);
    } catch (error) {
      addToast('error', 'Erreur lors de l\'envoi de l\'email');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleResetRappel = async (facture: FactureWithClient, type: 'premier' | 'deuxieme') => {
    if (!confirm(`Voulez-vous vraiment réinitialiser ce ${type === 'premier' ? '1er' : '2e'} rappel?`)) {
      return;
    }

    try {
      const updateData: any = {};

      if (type === 'premier') {
        updateData.date_premier_rappel = null;
        updateData.nombre_rappels = 0;
        updateData.frais_rappel = 0;
      } else {
        updateData.date_deuxieme_rappel = null;
        updateData.nombre_rappels = 1;
        updateData.frais_rappel = FRAIS_PREMIER_RAPPEL;
      }

      const { error } = await supabase
        .from('factures')
        .update(updateData)
        .eq('id', facture.id);

      if (error) throw error;

      loadFacturesWithRappels();
    } catch (error) {
      console.error('Erreur réinitialisation rappel:', error);
      alert('Erreur lors de la réinitialisation du rappel');
    }
  };

  const getJoursRetard = (dateEcheance: string) => {
    const echeance = new Date(dateEcheance);
    return Math.ceil((new Date().getTime() - echeance.getTime()) / (1000 * 60 * 60 * 24));
  };

  const filteredFactures = factures.filter(facture => {
    const matchesSearch = !searchTerm ||
      facture.numero_facture.toLowerCase().includes(searchTerm.toLowerCase()) ||
      facture.clients?.nom_entreprise?.toLowerCase().includes(searchTerm.toLowerCase());

    const nombreRappels = facture.nombre_rappels || 0;

    const matchesFilter =
      filterType === 'all' ||
      (filterType === 'en_attente' && nombreRappels === 0) ||
      (filterType === 'premier' && nombreRappels === 1) ||
      (filterType === 'deuxieme' && nombreRappels >= 2);

    return matchesSearch && matchesFilter;
  });

  const stats = {
    enAttente: factures.filter(f => (f.nombre_rappels || 0) === 0).length,
    premierRappel: factures.filter(f => (f.nombre_rappels || 0) === 1).length,
    deuxiemeRappel: factures.filter(f => (f.nombre_rappels || 0) >= 2).length,
    montantTotal: factures.reduce((acc, f) => acc + (f.montant_total || 0) - (f.montant_paye || 0), 0),
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestion des Rappels</h1>
          <p className="text-sm text-gray-600 mt-1">Factures en retard et rappels de paiement</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-orange-600 font-medium">En attente</p>
              <p className="text-2xl font-bold text-orange-900">{stats.enAttente}</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-orange-500" />
          </div>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-yellow-600 font-medium">1er rappel</p>
              <p className="text-2xl font-bold text-yellow-900">{stats.premierRappel}</p>
            </div>
            <Bell className="w-8 h-8 text-yellow-500" />
          </div>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-red-600 font-medium">2e rappel</p>
              <p className="text-2xl font-bold text-red-900">{stats.deuxiemeRappel}</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-600 font-medium">Montant dû</p>
              <p className="text-2xl font-bold text-blue-900">{stats.montantTotal.toFixed(2)} CHF</p>
            </div>
            <DollarSign className="w-8 h-8 text-blue-500" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Rechercher par numéro ou client..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setFilterType('all')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filterType === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Tous
              </button>
              <button
                onClick={() => setFilterType('en_attente')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filterType === 'en_attente'
                    ? 'bg-orange-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                En attente
              </button>
              <button
                onClick={() => setFilterType('premier')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filterType === 'premier'
                    ? 'bg-yellow-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                1er rappel
              </button>
              <button
                onClick={() => setFilterType('deuxieme')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filterType === 'deuxieme'
                    ? 'bg-red-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                2e rappel
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Facture</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Client</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Échéance</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Retard</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Montant dû</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rappels</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Frais</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredFactures.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                    Aucune facture en retard
                  </td>
                </tr>
              ) : (
                filteredFactures.map(facture => {
                  const joursRetard = getJoursRetard(facture.date_echeance);
                  const nombreRappels = facture.nombre_rappels || 0;
                  const montantDu = (facture.montant_total || 0) - (facture.montant_paye || 0);

                  return (
                    <tr key={facture.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-gray-400" />
                          <span className="font-medium text-gray-900">{facture.numero_facture}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        {facture.clients?.nom_entreprise || 'N/A'}
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        {new Date(facture.date_echeance).toLocaleDateString('fr-CH')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          joursRetard > 60 ? 'bg-red-100 text-red-800' :
                          joursRetard > 30 ? 'bg-orange-100 text-orange-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          <Clock className="w-3 h-3" />
                          {joursRetard} j
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-gray-900">
                          {montantDu.toFixed(2)} {facture.devise || 'CHF'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {nombreRappels === 0 ? (
                            <span className="text-gray-400 text-sm">Aucun</span>
                          ) : (
                            <>
                              <Bell className={`w-4 h-4 ${nombreRappels === 1 ? 'text-yellow-600' : 'text-red-600'}`} />
                              <span className={`text-sm font-medium ${nombreRappels === 1 ? 'text-yellow-700' : 'text-red-700'}`}>
                                {nombreRappels} rappel{nombreRappels > 1 ? 's' : ''}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-gray-700">
                          {(facture.frais_rappel || 0).toFixed(2)} CHF
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {nombreRappels === 0 && (
                            <button
                              onClick={() => handleGenerateRappel(facture, 'premier')}
                              className="text-orange-600 hover:text-orange-800 p-1"
                              title="Générer 1er rappel"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          )}
                          {nombreRappels === 1 && (
                            <>
                              <button
                                onClick={() => handleViewRappel(facture, 'premier')}
                                className="text-yellow-600 hover:text-yellow-800 p-1"
                                title="Voir 1er rappel"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleGenerateRappel(facture, 'deuxieme')}
                                className="text-red-600 hover:text-red-800 p-1"
                                title="Générer 2e rappel"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {nombreRappels >= 2 && (
                            <>
                              <button
                                onClick={() => handleViewRappel(facture, 'premier')}
                                className="text-yellow-600 hover:text-yellow-800 p-1"
                                title="Voir 1er rappel"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleViewRappel(facture, 'deuxieme')}
                                className="text-red-600 hover:text-red-800 p-1"
                                title="Voir 2e rappel"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => handleEdit(facture)}
                            className="text-blue-600 hover:text-blue-800 p-1"
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {nombreRappels > 0 && (
                            <button
                              onClick={() => handleResetRappel(facture, nombreRappels === 1 ? 'premier' : 'deuxieme')}
                              className="text-gray-600 hover:text-gray-800 p-1"
                              title="Réinitialiser"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showEditModal && editingFacture && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Modifier le rappel</h2>
              <p className="text-sm text-gray-600 mt-1">Facture {editingFacture.numero_facture}</p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre de rappels
                </label>
                <select
                  value={formData.nombre_rappels}
                  onChange={(e) => setFormData({ ...formData, nombre_rappels: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value={0}>Aucun rappel</option>
                  <option value={1}>1er rappel</option>
                  <option value={2}>2e rappel</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Frais de rappel (CHF)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.frais_rappel}
                  onChange={(e) => setFormData({ ...formData, frais_rappel: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {formData.nombre_rappels >= 1 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date 1er rappel
                  </label>
                  <input
                    type="date"
                    value={formData.date_premier_rappel?.split('T')[0] || ''}
                    onChange={(e) => setFormData({ ...formData, date_premier_rappel: e.target.value ? new Date(e.target.value).toISOString() : '' })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              )}

              {formData.nombre_rappels >= 2 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date 2e rappel
                  </label>
                  <input
                    type="date"
                    value={formData.date_deuxieme_rappel?.split('T')[0] || ''}
                    onChange={(e) => setFormData({ ...formData, date_deuxieme_rappel: e.target.value ? new Date(e.target.value).toISOString() : '' })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingFacture(null);
                }}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveEdit}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {showPDFModal && selectedFactureForPDF && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200 flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {typeRappel === 'premier' ? '1er' : '2e'} Rappel - {selectedFactureForPDF.numero_facture}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    {selectedFactureForPDF.clients?.nom_entreprise}
                  </p>
                </div>
                <div className="flex gap-2 items-center">
                  <button
                    onClick={handleSendRappelEmail}
                    disabled={sendingEmail || generatingPDF}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {sendingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                    {sendingEmail ? 'Envoi...' : 'Envoyer par email'}
                  </button>
                  <button
                    onClick={handleDownloadPDF}
                    disabled={generatingPDF || sendingEmail}
                    className="flex items-center gap-2 px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Download className="w-4 h-4" />
                    {generatingPDF ? 'PDF...' : 'Telecharger PDF'}
                  </button>
                  <button
                    onClick={() => {
                      setShowPDFModal(false);
                      setSelectedFactureForPDF(null);
                      setCciEnabled(false);
                    }}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cciEnabled}
                  onChange={(e) => setCciEnabled(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                />
                Recevoir une copie (CCI) a info@certecservice.ch
              </label>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-gray-50">
              <div ref={pdfRef} className="bg-white">
                <RappelPDFTemplate
                  facture={selectedFactureForPDF}
                  typeRappel={typeRappel}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
