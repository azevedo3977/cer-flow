import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Edit, Trash2, Package, Camera, X, AlertCircle } from 'lucide-react';
import type { Database } from '../lib/database.types';

type Equipement = Database['public']['Tables']['equipements']['Row'];

interface EquipementsProps {
  clientId: string;
  clientNom: string;
}

export function Equipements({ clientId, clientNom }: EquipementsProps) {
  const [equipements, setEquipements] = useState<Equipement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingEquipement, setEditingEquipement] = useState<Equipement | null>(null);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    type: '',
    marque: '',
    modele: '',
    numero_serie: '',
    date_installation: '',
    date_derniere_maintenance: '',
    statut: 'en_service',
    emplacement: '',
    notes: '',
  });

  useEffect(() => {
    loadEquipements();
  }, [clientId]);

  const loadEquipements = async () => {
    try {
      const { data, error } = await supabase
        .from('equipements')
        .select('*')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setEquipements(data || []);
    } catch (error) {
      console.error('Erreur chargement équipements:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedImages((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const dataToSave = {
        ...formData,
        client_id: clientId,
        date_installation: formData.date_installation || null,
        date_derniere_maintenance: formData.date_derniere_maintenance || null,
        marque: formData.marque || null,
        modele: formData.modele || null,
        numero_serie: formData.numero_serie || null,
        emplacement: formData.emplacement || null,
        notes: formData.notes || null,
        images: uploadedImages,
      };

      if (editingEquipement) {
        const { error } = await supabase
          .from('equipements')
          .update({ ...dataToSave, updated_at: new Date().toISOString() })
          .eq('id', editingEquipement.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('equipements').insert([dataToSave]);

        if (error) throw error;
      }

      setShowModal(false);
      resetForm();
      loadEquipements();
    } catch (error) {
      console.error('Erreur sauvegarde équipement:', error);
      alert('Erreur lors de la sauvegarde');
    }
  };

  const handleEdit = (equipement: Equipement) => {
    setEditingEquipement(equipement);
    setFormData({
      type: equipement.type,
      marque: equipement.marque || '',
      modele: equipement.modele || '',
      numero_serie: equipement.numero_serie || '',
      date_installation: equipement.date_installation || '',
      date_derniere_maintenance: equipement.date_derniere_maintenance || '',
      statut: equipement.statut,
      emplacement: equipement.emplacement || '',
      notes: equipement.notes || '',
    });
    setUploadedImages((equipement.images as string[]) || []);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cet équipement ?')) return;

    try {
      const { error } = await supabase.from('equipements').delete().eq('id', id);

      if (error) throw error;
      loadEquipements();
    } catch (error) {
      console.error('Erreur suppression:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      type: '',
      marque: '',
      modele: '',
      numero_serie: '',
      date_installation: '',
      date_derniere_maintenance: '',
      statut: 'en_service',
      emplacement: '',
      notes: '',
    });
    setUploadedImages([]);
    setEditingEquipement(null);
  };

  const getStatutBadge = (statut: string) => {
    const badges: Record<string, { label: string; className: string }> = {
      en_service: { label: 'En service', className: 'bg-green-100 text-green-800' },
      en_panne: { label: 'En panne', className: 'bg-red-100 text-red-800' },
      en_maintenance: { label: 'En maintenance', className: 'bg-yellow-100 text-yellow-800' },
      retire: { label: 'Retiré', className: 'bg-gray-100 text-gray-800' },
    };
    const badge = badges[statut] || badges.en_service;
    return <span className={`px-3 py-1 text-xs font-medium rounded-full ${badge.className}`}>{badge.label}</span>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-bold text-gray-900">Équipements de {clientNom}</h3>
        <button
          onClick={() => {
            resetForm();
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-gradient-to-r from-green-800 to-green-700 text-white px-4 py-2 rounded-xl hover:shadow-lg hover:scale-105 transition-all duration-300 font-medium"
        >
          <Plus className="w-5 h-5" />
          Nouvel équipement
        </button>
      </div>

      {equipements.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-12 text-center">
          <div className="flex flex-col items-center gap-3">
            <div className="bg-gray-100 p-4 rounded-full">
              <Package className="w-12 h-12 text-gray-400" />
            </div>
            <p className="text-gray-500 font-medium">Aucun équipement enregistré</p>
            <p className="text-sm text-gray-400">Ajoutez le premier équipement pour ce client</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {equipements.map((equipement, idx) => {
            const images = (equipement.images as string[]) || [];
            return (
              <div
                key={equipement.id}
                className="group bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 overflow-hidden relative"
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 opacity-20 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500"></div>

                <div className="relative flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Package className="w-5 h-5 text-blue-600" />
                      <h4 className="text-lg font-bold text-gray-900">{equipement.type}</h4>
                    </div>
                    {getStatutBadge(equipement.statut)}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEdit(equipement)}
                      className="text-blue-600 hover:text-blue-800 p-2 hover:bg-blue-50 rounded-lg transition-all"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(equipement.id)}
                      className="text-red-600 hover:text-red-800 p-2 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {images.length > 0 && (
                  <div className="mb-4 relative">
                    <img
                      src={images[0]}
                      alt={equipement.type}
                      className="w-full h-40 object-cover rounded-lg"
                    />
                    {images.length > 1 && (
                      <span className="absolute bottom-2 right-2 bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs">
                        +{images.length - 1} photos
                      </span>
                    )}
                  </div>
                )}

                <div className="relative space-y-2 text-sm border-t border-gray-100 pt-4">
                  {equipement.marque && (
                    <p className="text-gray-600">
                      <span className="font-semibold">Marque:</span> {equipement.marque}
                    </p>
                  )}
                  {equipement.modele && (
                    <p className="text-gray-600">
                      <span className="font-semibold">Modèle:</span> {equipement.modele}
                    </p>
                  )}
                  {equipement.numero_serie && (
                    <p className="text-gray-600">
                      <span className="font-semibold">N° série:</span> {equipement.numero_serie}
                    </p>
                  )}
                  {equipement.emplacement && (
                    <p className="text-gray-600">
                      <span className="font-semibold">Emplacement:</span> {equipement.emplacement}
                    </p>
                  )}
                  {equipement.date_installation && (
                    <p className="text-gray-600">
                      <span className="font-semibold">Installé le:</span>{' '}
                      {new Date(equipement.date_installation).toLocaleDateString('fr-CH')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 pt-8 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full my-8 shadow-2xl animate-slide-in-right">
            <div className="bg-gradient-to-r from-blue-50 to-cyan-50 p-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="bg-blue-600 p-2 rounded-lg">
                  <Package className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingEquipement ? 'Modifier l\'équipement' : 'Nouvel équipement'}
                  </h2>
                  <p className="text-sm text-gray-600">Gérez le parc d'équipements du client</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Type d'équipement *
                  </label>
                  <select
                    required
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Four à sole">Four à sole</option>
                    <option value="Four rotatif">Four rotatif</option>
                    <option value="Pétrin">Pétrin</option>
                    <option value="Diviseuse">Diviseuse</option>
                    <option value="Chambre de fermentation">Chambre de fermentation</option>
                    <option value="Laminoir">Laminoir</option>
                    <option value="Façonneuse">Façonneuse</option>
                    <option value="Armoire réfrigérée">Armoire réfrigérée</option>
                    <option value="Congélateur">Congélateur</option>
                    <option value="Piano de cuisson">Piano de cuisson</option>
                    <option value="Friteuse">Friteuse</option>
                    <option value="Grill">Grill</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Statut</label>
                  <select
                    value={formData.statut}
                    onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="en_service">En service</option>
                    <option value="en_panne">En panne</option>
                    <option value="en_maintenance">En maintenance</option>
                    <option value="retire">Retiré</option>
                  </select>
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Marque</label>
                  <input
                    type="text"
                    value={formData.marque}
                    onChange={(e) => setFormData({ ...formData, marque: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Modèle</label>
                  <input
                    type="text"
                    value={formData.modele}
                    onChange={(e) => setFormData({ ...formData, modele: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">N° de série</label>
                  <input
                    type="text"
                    value={formData.numero_serie}
                    onChange={(e) => setFormData({ ...formData, numero_serie: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Emplacement</label>
                  <input
                    type="text"
                    value={formData.emplacement}
                    onChange={(e) => setFormData({ ...formData, emplacement: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Ex: Cuisine principale"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">Date d'installation</label>
                  <input
                    type="date"
                    value={formData.date_installation}
                    onChange={(e) => setFormData({ ...formData, date_installation: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Dernière maintenance
                  </label>
                  <input
                    type="date"
                    value={formData.date_derniere_maintenance}
                    onChange={(e) =>
                      setFormData({ ...formData, date_derniere_maintenance: e.target.value })
                    }
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-base font-semibold text-gray-900 mb-2">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Informations supplémentaires..."
                />
              </div>

              <div>
                <label className="block text-base font-semibold text-gray-900 mb-2">
                  <Camera className="w-4 h-4 inline mr-1" />
                  Photos de l'équipement
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                {uploadedImages.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {uploadedImages.map((img, idx) => (
                      <div key={idx} className="relative group">
                        <img src={img} alt={`Preview ${idx}`} className="w-full h-24 object-cover rounded-lg" />
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="px-6 py-2.5 text-gray-700 hover:bg-gray-100 rounded-xl transition-all font-medium border border-gray-200"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-xl hover:shadow-lg hover:scale-105 transition-all duration-300 font-medium"
                >
                  {editingEquipement ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
