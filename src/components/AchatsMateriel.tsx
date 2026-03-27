import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, Edit, Trash2, Package, DollarSign, Download, Eye, X } from 'lucide-react';
import type { Database } from '../lib/database.types';
import { useAuth } from '../contexts/AuthContext';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

type AchatMateriel = Database['public']['Tables']['achats_materiel']['Row'];
type Client = Database['public']['Tables']['clients']['Row'];
type Facture = Database['public']['Tables']['factures']['Row'];

interface AchatWithRelations extends AchatMateriel {
  clients?: Client;
  factures?: Facture;
}

export function AchatsMateriel() {
  const { user } = useAuth();
  const [achats, setAchats] = useState<AchatWithRelations[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [factures, setFactures] = useState<Facture[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingAchat, setEditingAchat] = useState<AchatMateriel | null>(null);
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [selectedAchat, setSelectedAchat] = useState<AchatWithRelations | null>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState({
    facture_id: '',
    client_id: '',
    date_achat: new Date().toISOString().split('T')[0],
    fournisseur: '',
    designation: '',
    reference: '',
    quantite: '1',
    prix_unitaire: '',
    numero_facture_fournisseur: '',
    categorie: 'Autre',
    notes: '',
  });

  useEffect(() => {
    loadAchats();
    loadClients();
    loadFactures();
  }, []);

  const loadAchats = async () => {
    try {
      const { data, error } = await supabase
        .from('achats_materiel')
        .select('*, clients(*), factures(*)')
        .order('date_achat', { ascending: false });

      if (error) throw error;
      setAchats(data || []);
    } catch (error) {
      console.error('Erreur chargement achats:', error);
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

  const loadFactures = async () => {
    try {
      const { data, error } = await supabase
        .from('factures')
        .select('*')
        .order('date_emission', { ascending: false });

      if (error) throw error;
      setFactures(data || []);
    } catch (error) {
      console.error('Erreur chargement factures:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const quantite = parseFloat(formData.quantite) || 0;
      const prixUnitaire = parseFloat(formData.prix_unitaire) || 0;
      const montantTotal = quantite * prixUnitaire;

      const dataToSave = {
        facture_id: formData.facture_id || null,
        client_id: formData.client_id || null,
        date_achat: formData.date_achat,
        fournisseur: formData.fournisseur,
        designation: formData.designation,
        reference: formData.reference || null,
        quantite,
        prix_unitaire: prixUnitaire,
        montant_total: montantTotal,
        numero_facture_fournisseur: formData.numero_facture_fournisseur || null,
        categorie: formData.categorie,
        notes: formData.notes || null,
      };

      if (editingAchat) {
        const { error } = await supabase
          .from('achats_materiel')
          .update({ ...dataToSave, updated_by: user?.id || null, updated_at: new Date().toISOString() })
          .eq('id', editingAchat.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('achats_materiel')
          .insert([{ ...dataToSave, created_by: user?.id || null }]);

        if (error) throw error;
      }

      setShowModal(false);
      setEditingAchat(null);
      resetForm();
      loadAchats();
    } catch (error) {
      console.error('Erreur sauvegarde achat:', error);
      alert("Erreur lors de la sauvegarde de l'achat");
    }
  };

  const handleEdit = (achat: AchatMateriel) => {
    setEditingAchat(achat);
    setFormData({
      facture_id: achat.facture_id || '',
      client_id: achat.client_id || '',
      date_achat: achat.date_achat,
      fournisseur: achat.fournisseur,
      designation: achat.designation,
      reference: achat.reference || '',
      quantite: achat.quantite.toString(),
      prix_unitaire: achat.prix_unitaire.toString(),
      numero_facture_fournisseur: achat.numero_facture_fournisseur || '',
      categorie: achat.categorie,
      notes: achat.notes || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Etes-vous sur de vouloir supprimer cet achat ?')) return;

    try {
      const { error } = await supabase
        .from('achats_materiel')
        .delete()
        .eq('id', id);

      if (error) throw error;
      loadAchats();
    } catch (error) {
      console.error('Erreur suppression achat:', error);
      alert("Erreur lors de la suppression de l'achat");
    }
  };

  const resetForm = () => {
    setFormData({
      facture_id: '',
      client_id: '',
      date_achat: new Date().toISOString().split('T')[0],
      fournisseur: '',
      designation: '',
      reference: '',
      quantite: '1',
      prix_unitaire: '',
      numero_facture_fournisseur: '',
      categorie: 'Autre',
      notes: '',
    });
  };

  const handleViewPDF = (achat: AchatWithRelations) => {
    setSelectedAchat(achat);
    setShowPDFModal(true);
  };

  const handleDownloadPDF = async () => {
    if (!pdfRef.current || !selectedAchat) return;

    setGeneratingPDF(true);
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 210;
      const pageHeight = 297;

      const pdfScale = 1.5;
      const pdfQuality = 0.85;

      const canvas = await html2canvas(pdfRef.current, {
        scale: pdfScale,
        useCORS: true,
        logging: false,
        allowTaint: true,
        backgroundColor: '#ffffff',
      });

      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const imgData = canvas.toDataURL('image/jpeg', pdfQuality);

      pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, Math.min(imgHeight, pageHeight));

      const date = new Date(selectedAchat.date_achat);
      const dateStr = `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getFullYear()).slice(-2)}`;
      const fournisseur = selectedAchat.fournisseur.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '');
      const fileName = `achat_${fournisseur}_${dateStr}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error('Erreur generation PDF:', error);
      alert('Erreur lors de la generation du PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const filteredAchats = achats.filter((achat) => {
    const matchesSearch =
      achat.designation.toLowerCase().includes(searchTerm.toLowerCase()) ||
      achat.fournisseur.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (achat.clients?.nom_entreprise || '').toLowerCase().includes(searchTerm.toLowerCase());

    return matchesSearch;
  });

  const totalAchats = filteredAchats.reduce((sum, achat) => sum + achat.montant_total, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-4 flex-wrap flex-1">
          <div className="relative flex-1 min-w-64">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Rechercher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingAchat(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-green-800 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nouvel achat
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-3 rounded-lg">
              <DollarSign className="w-6 h-6 text-green-800" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total des achats</p>
              <p className="text-2xl font-bold text-gray-900">{totalAchats.toFixed(2)} CHF</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-3 rounded-lg">
              <Package className="w-6 h-6 text-blue-800" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Nombre d'achats</p>
              <p className="text-2xl font-bold text-gray-900">{filteredAchats.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Designation
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Fournisseur
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Client
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Quantite
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Prix unit.
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredAchats.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                    Aucun achat trouve
                  </td>
                </tr>
              ) : (
                filteredAchats.map((achat) => (
                  <tr key={achat.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(achat.date_achat).toLocaleDateString('fr-CH')}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <div className="font-medium">{achat.designation}</div>
                      {achat.reference && (
                        <div className="text-xs text-gray-500">Ref: {achat.reference}</div>
                      )}
                      <span className="inline-block mt-1 px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-700">
                        {achat.categorie}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <div>{achat.fournisseur}</div>
                      {achat.numero_facture_fournisseur && (
                        <div className="text-xs text-gray-500">
                          Facture: {achat.numero_facture_fournisseur}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {achat.clients?.nom_entreprise || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                      {achat.quantite}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                      {achat.prix_unitaire.toFixed(2)} CHF
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-semibold text-gray-900">
                      {achat.montant_total.toFixed(2)} CHF
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleViewPDF(achat)}
                          className="text-green-600 hover:text-green-800"
                          title="Voir PDF"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(achat)}
                          className="text-blue-600 hover:text-blue-800"
                          title="Modifier"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(achat.id)}
                          className="text-red-600 hover:text-red-800"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 pt-8 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full my-8">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingAchat ? "Modifier l'achat" : 'Nouvel achat de materiel'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="Description du materiel"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date d'achat *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date_achat}
                    onChange={(e) => setFormData({ ...formData, date_achat: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Categorie *
                  </label>
                  <select
                    required
                    value={formData.categorie}
                    onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="Piece detachee">Piece detachee</option>
                    <option value="Consommable">Consommable</option>
                    <option value="Equipement">Equipement</option>
                    <option value="Outillage">Outillage</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Fournisseur *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fournisseur}
                    onChange={(e) => setFormData({ ...formData, fournisseur: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="Nom du fournisseur"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reference
                  </label>
                  <input
                    type="text"
                    value={formData.reference}
                    onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="Reference produit"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quantite *
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={formData.quantite}
                    onChange={(e) => setFormData({ ...formData, quantite: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Prix unitaire (CHF) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.prix_unitaire}
                    onChange={(e) => setFormData({ ...formData, prix_unitaire: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div className="md:col-span-2 bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700">Montant total:</span>
                    <span className="text-2xl font-bold text-green-700">
                      {((parseFloat(formData.quantite) || 0) * (parseFloat(formData.prix_unitaire) || 0)).toFixed(2)} CHF
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    N facture fournisseur
                  </label>
                  <input
                    type="text"
                    value={formData.numero_facture_fournisseur}
                    onChange={(e) => setFormData({ ...formData, numero_facture_fournisseur: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Client concerne
                  </label>
                  <select
                    value={formData.client_id}
                    onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">-- Aucun --</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.nom_entreprise}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Facture client associee
                  </label>
                  <select
                    value={formData.facture_id}
                    onChange={(e) => setFormData({ ...formData, facture_id: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">-- Aucune --</option>
                    {factures.map((facture) => (
                      <option key={facture.id} value={facture.id}>
                        {facture.numero_facture} - {facture.montant_ttc.toFixed(2)} CHF
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Notes
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    placeholder="Notes additionnelles..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingAchat(null);
                    resetForm();
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-800 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  {editingAchat ? 'Mettre a jour' : 'Creer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPDFModal && selectedAchat && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-3xl w-full my-8">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center sticky top-0 bg-white z-10 rounded-t-xl">
              <h2 className="text-xl font-semibold text-gray-900">Justificatif d'achat</h2>
              <div className="flex gap-3 items-center">
                <button
                  onClick={handleDownloadPDF}
                  disabled={generatingPDF}
                  className="flex items-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" />
                  {generatingPDF ? 'Generation...' : 'Telecharger PDF'}
                </button>
                <button
                  onClick={() => {
                    setShowPDFModal(false);
                    setSelectedAchat(null);
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6 bg-gray-100">
              <div ref={pdfRef} className="bg-white p-8" style={{ maxWidth: '210mm' }}>
                <div className="flex justify-between items-start mb-8">
                  <div className="flex items-start gap-4">
                    <div className="w-20">
                      <img
                        src="/photo-2025-11-27-15-11-22.jpg"
                        alt="CERTEC Logo"
                        className="w-full h-auto"
                        crossOrigin="anonymous"
                      />
                    </div>
                    <div>
                      <h1 className="text-xl font-bold text-green-800 mb-1">Certec Service</h1>
                      <p className="text-xs text-gray-600">Route du Moulin 73</p>
                      <p className="text-xs text-gray-600">3977 Granges, Valais</p>
                      <p className="text-xs text-gray-600">Tel: +41 76 542 57 83</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <h2 className="text-2xl font-bold text-green-800 mb-2">JUSTIFICATIF D'ACHAT</h2>
                    <p className="text-sm text-gray-600">Date: {new Date(selectedAchat.date_achat).toLocaleDateString('fr-CH')}</p>
                  </div>
                </div>

                <div className="border-t border-gray-300 pt-6 mb-6">
                  <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide border-b-2 border-green-600 pb-2">
                    Details de l'achat
                  </h3>

                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div>
                      <p className="text-xs text-gray-500 uppercase">Fournisseur</p>
                      <p className="text-sm font-semibold text-gray-900">{selectedAchat.fournisseur}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase">N Facture fournisseur</p>
                      <p className="text-sm font-semibold text-gray-900">{selectedAchat.numero_facture_fournisseur || '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase">Categorie</p>
                      <p className="text-sm font-semibold text-gray-900">{selectedAchat.categorie}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase">Reference</p>
                      <p className="text-sm font-semibold text-gray-900">{selectedAchat.reference || '-'}</p>
                    </div>
                  </div>

                  {selectedAchat.clients && (
                    <div className="bg-blue-50 p-4 rounded-lg mb-6">
                      <p className="text-xs text-blue-600 uppercase mb-1">Client concerne</p>
                      <p className="text-sm font-semibold text-gray-900">{selectedAchat.clients.nom_entreprise}</p>
                    </div>
                  )}

                  <table className="w-full text-sm border-collapse mb-6">
                    <thead>
                      <tr className="bg-green-700 text-white">
                        <th className="text-left font-bold p-3 border border-green-800">Designation</th>
                        <th className="text-center font-bold p-3 border border-green-800 w-20">Qte</th>
                        <th className="text-right font-bold p-3 border border-green-800 w-24">Prix Unit.</th>
                        <th className="text-right font-bold p-3 border border-green-800 w-28">Total CHF</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-gray-200">
                        <td className="text-gray-800 p-3 border border-gray-300">
                          {selectedAchat.designation}
                        </td>
                        <td className="text-center text-gray-800 p-3 border border-gray-300">
                          {selectedAchat.quantite}
                        </td>
                        <td className="text-right text-gray-800 p-3 border border-gray-300">
                          {selectedAchat.prix_unitaire.toFixed(2)}
                        </td>
                        <td className="text-right font-semibold text-gray-900 p-3 border border-gray-300">
                          {selectedAchat.montant_total.toFixed(2)}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr className="bg-green-50">
                        <td colSpan={3} className="text-right font-bold text-gray-900 p-3 border border-gray-300">
                          TOTAL
                        </td>
                        <td className="text-right font-bold text-green-700 p-3 border border-gray-300 text-lg">
                          {selectedAchat.montant_total.toFixed(2)} CHF
                        </td>
                      </tr>
                    </tfoot>
                  </table>

                  {selectedAchat.notes && (
                    <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded mb-6">
                      <p className="text-xs font-bold text-yellow-900 mb-1">Notes</p>
                      <p className="text-sm text-gray-800 whitespace-pre-wrap">{selectedAchat.notes}</p>
                    </div>
                  )}

                  {selectedAchat.factures && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <p className="text-xs text-gray-500 uppercase mb-1">Facture client associee</p>
                      <p className="text-sm font-semibold text-gray-900">
                        {selectedAchat.factures.numero_facture} - {selectedAchat.factures.montant_ttc.toFixed(2)} CHF
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-12 pt-6 border-t border-gray-300 text-center">
                  <p className="text-xs text-gray-500">
                    Certec Service - Route du Moulin 73, 3977 Granges, Valais - Tel: +41 76 542 57 83
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    TVA: CHE-195.047.590
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
