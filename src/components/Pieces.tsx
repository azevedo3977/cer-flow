import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, Edit, Trash2, Package, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import type { Database } from '../lib/database.types';

type Piece = Database['public']['Tables']['pieces_detachees']['Row'];

export function Pieces() {
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPiece, setEditingPiece] = useState<Piece | null>(null);
  const [filterStock, setFilterStock] = useState<string>('tous');

  const [formData, setFormData] = useState({
    reference: '',
    nom: '',
    description: '',
    categorie: 'Four',
    fournisseur: '',
    prix_achat: '',
    prix_vente: '',
    stock: '',
    stock_minimum: '',
    emplacement: '',
  });

  useEffect(() => {
    loadPieces();
  }, []);

  const loadPieces = async () => {
    try {
      const { data, error } = await supabase
        .from('pieces_detachees')
        .select('*')
        .order('nom', { ascending: true });

      if (error) throw error;
      setPieces(data || []);
    } catch (error) {
      console.error('Erreur chargement pièces:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const dataToSave = {
        reference: formData.reference,
        nom: formData.nom,
        description: formData.description || null,
        categorie: formData.categorie || null,
        fournisseur: formData.fournisseur || null,
        prix_achat: parseFloat(formData.prix_achat),
        prix_vente: parseFloat(formData.prix_vente),
        stock: parseInt(formData.stock),
        stock_minimum: parseInt(formData.stock_minimum),
        emplacement: formData.emplacement || null,
      };

      if (editingPiece) {
        const { error } = await supabase
          .from('pieces_detachees')
          .update({ ...dataToSave, updated_at: new Date().toISOString() })
          .eq('id', editingPiece.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('pieces_detachees')
          .insert([dataToSave]);

        if (error) throw error;
      }

      setShowModal(false);
      setEditingPiece(null);
      resetForm();
      loadPieces();
    } catch (error) {
      console.error('Erreur sauvegarde pièce:', error);
      alert('Erreur lors de la sauvegarde de la pièce');
    }
  };

  const handleEdit = (piece: Piece) => {
    setEditingPiece(piece);
    setFormData({
      reference: piece.reference,
      nom: piece.nom,
      description: piece.description || '',
      categorie: piece.categorie || 'Four',
      fournisseur: piece.fournisseur || '',
      prix_achat: piece.prix_achat.toString(),
      prix_vente: piece.prix_vente.toString(),
      stock: piece.stock.toString(),
      stock_minimum: piece.stock_minimum.toString(),
      emplacement: piece.emplacement || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette pièce ?')) return;

    try {
      const { error } = await supabase
        .from('pieces_detachees')
        .delete()
        .eq('id', id);

      if (error) throw error;
      loadPieces();
    } catch (error) {
      console.error('Erreur suppression pièce:', error);
      alert('Erreur lors de la suppression de la pièce');
    }
  };

  const resetForm = () => {
    setFormData({
      reference: '',
      nom: '',
      description: '',
      categorie: 'Four',
      fournisseur: '',
      prix_achat: '',
      prix_vente: '',
      stock: '',
      stock_minimum: '',
      emplacement: '',
    });
  };

  const getStockStatus = (piece: Piece) => {
    if (piece.stock === 0) {
      return { label: 'Rupture', className: 'bg-red-100 text-red-800', icon: AlertTriangle };
    }
    if (piece.stock <= piece.stock_minimum) {
      return { label: 'Stock bas', className: 'bg-orange-100 text-orange-800', icon: TrendingDown };
    }
    return { label: 'En stock', className: 'bg-green-100 text-green-800', icon: TrendingUp };
  };

  const filteredPieces = pieces.filter(piece => {
    const matchesSearch =
      piece.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
      piece.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      piece.fournisseur?.toLowerCase().includes(searchTerm.toLowerCase());

    if (filterStock === 'tous') return matchesSearch;
    if (filterStock === 'rupture') return matchesSearch && piece.stock === 0;
    if (filterStock === 'bas') return matchesSearch && piece.stock > 0 && piece.stock <= piece.stock_minimum;
    if (filterStock === 'ok') return matchesSearch && piece.stock > piece.stock_minimum;

    return matchesSearch;
  });

  const marge = (piece: Piece) => {
    const margeVal = piece.prix_vente - piece.prix_achat;
    const margePct = ((margeVal / piece.prix_achat) * 100).toFixed(1);
    return { montant: margeVal, pourcentage: margePct };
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-4 flex-1 max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Rechercher une pièce..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>
          <select
            value={filterStock}
            onChange={(e) => setFilterStock(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
          >
            <option value="tous">Tous les stocks</option>
            <option value="rupture">Rupture</option>
            <option value="bas">Stock bas</option>
            <option value="ok">Stock OK</option>
          </select>
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingPiece(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-green-800 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nouvelle pièce
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Référence
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Nom
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Catégorie
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Stock
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Prix achat
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Prix vente
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Marge
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredPieces.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-gray-500">
                    Aucune pièce trouvée
                  </td>
                </tr>
              ) : (
                filteredPieces.map((piece) => {
                  const stockStatus = getStockStatus(piece);
                  const Icon = stockStatus.icon;
                  const margeInfo = marge(piece);

                  return (
                    <tr key={piece.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {piece.reference}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div>
                          <div className="font-medium">{piece.nom}</div>
                          {piece.fournisseur && (
                            <div className="text-xs text-gray-500">{piece.fournisseur}</div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {piece.categorie || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="font-medium text-gray-900">{piece.stock}</div>
                        <div className="text-xs text-gray-500">Min: {piece.stock_minimum}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${stockStatus.className}`}>
                          <Icon className="w-3 h-3" />
                          {stockStatus.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        CHF {piece.prix_achat.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        CHF {piece.prix_vente.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="font-medium text-gray-900">CHF {margeInfo.montant.toFixed(2)}</div>
                        <div className="text-xs text-gray-500">{margeInfo.pourcentage}%</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleEdit(piece)}
                            className="text-blue-600 hover:text-blue-800 p-1"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(piece.id)}
                            className="text-red-600 hover:text-red-800 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingPiece ? 'Modifier la pièce' : 'Nouvelle pièce'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Référence *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.reference}
                    onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nom *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.nom}
                    onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={formData.categorie}
                    onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="Four">Four</option>
                    <option value="Pétrin">Pétrin</option>
                    <option value="Diviseuse">Diviseuse</option>
                    <option value="Refroidissement">Refroidissement</option>
                    <option value="Cuisson">Cuisson</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fournisseur
                  </label>
                  <input
                    type="text"
                    value={formData.fournisseur}
                    onChange={(e) => setFormData({ ...formData, fournisseur: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Prix d'achat (CHF) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.prix_achat}
                    onChange={(e) => setFormData({ ...formData, prix_achat: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Prix de vente (CHF) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.prix_vente}
                    onChange={(e) => setFormData({ ...formData, prix_vente: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Stock actuel *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Stock minimum *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.stock_minimum}
                    onChange={(e) => setFormData({ ...formData, stock_minimum: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Emplacement
                  </label>
                  <input
                    type="text"
                    value={formData.emplacement}
                    onChange={(e) => setFormData({ ...formData, emplacement: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder="Ex: Étagère A3, Zone stockage..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingPiece(null);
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
                  {editingPiece ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
