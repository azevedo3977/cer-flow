import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, Edit, Trash2, Calendar, AlertCircle, Clock, CheckCircle } from 'lucide-react';
import type { Database } from '../lib/database.types';

type Intervention = Database['public']['Tables']['interventions']['Row'];
type Client = Database['public']['Tables']['clients']['Row'];

interface InterventionWithClient extends Intervention {
  clients?: Client;
}

export function Interventions() {
  const [interventions, setInterventions] = useState<InterventionWithClient[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingIntervention, setEditingIntervention] = useState<Intervention | null>(null);
  const [filterStatut, setFilterStatut] = useState<string>('tous');

  const [formData, setFormData] = useState({
    numero: '',
    client_id: '',
    titre: '',
    description: '',
    statut: 'planifie',
    priorite: 'normale',
    date_planifiee: '',
    date_debut: '',
    date_fin: '',
    technicien_assigne: '',
    notes: '',
  });

  useEffect(() => {
    loadInterventions();
    loadClients();
  }, []);

  const loadInterventions = async () => {
    try {
      const { data, error } = await supabase
        .from('interventions')
        .select('*, clients(*)')
        .order('date_planifiee', { ascending: false });

      if (error) throw error;
      setInterventions(data || []);
    } catch (error) {
      console.error('Erreur chargement interventions:', error);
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

  const generateNumero = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `INT-${year}${month}-${random}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const dataToSave = {
        ...formData,
        date_planifiee: formData.date_planifiee || null,
        date_debut: formData.date_debut || null,
        date_fin: formData.date_fin || null,
        technicien_assigne: formData.technicien_assigne || null,
        description: formData.description || null,
        notes: formData.notes || null,
      };

      if (editingIntervention) {
        const { error } = await supabase
          .from('interventions')
          .update({ ...dataToSave, updated_at: new Date().toISOString() })
          .eq('id', editingIntervention.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('interventions')
          .insert([{ ...dataToSave, numero: generateNumero() }]);

        if (error) throw error;
      }

      setShowModal(false);
      setEditingIntervention(null);
      resetForm();
      loadInterventions();
    } catch (error) {
      console.error('Erreur sauvegarde intervention:', error);
      alert('Erreur lors de la sauvegarde de l\'intervention');
    }
  };

  const handleEdit = (intervention: Intervention) => {
    setEditingIntervention(intervention);
    setFormData({
      numero: intervention.numero,
      client_id: intervention.client_id,
      titre: intervention.titre,
      description: intervention.description || '',
      statut: intervention.statut,
      priorite: intervention.priorite,
      date_planifiee: intervention.date_planifiee ? intervention.date_planifiee.split('T')[0] : '',
      date_debut: intervention.date_debut ? intervention.date_debut.split('T')[0] : '',
      date_fin: intervention.date_fin ? intervention.date_fin.split('T')[0] : '',
      technicien_assigne: intervention.technicien_assigne || '',
      notes: intervention.notes || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette intervention ?')) return;

    try {
      const { error } = await supabase
        .from('interventions')
        .delete()
        .eq('id', id);

      if (error) throw error;
      loadInterventions();
    } catch (error) {
      console.error('Erreur suppression intervention:', error);
      alert('Erreur lors de la suppression de l\'intervention');
    }
  };

  const resetForm = () => {
    setFormData({
      numero: '',
      client_id: '',
      titre: '',
      description: '',
      statut: 'planifie',
      priorite: 'normale',
      date_planifiee: '',
      date_debut: '',
      date_fin: '',
      technicien_assigne: '',
      notes: '',
    });
  };

  const getStatusBadge = (statut: string) => {
    const badges: Record<string, { label: string; className: string; icon: any }> = {
      planifie: { label: 'Planifié', className: 'bg-blue-100 text-blue-800', icon: Calendar },
      en_cours: { label: 'En cours', className: 'bg-yellow-100 text-yellow-800', icon: Clock },
      termine: { label: 'Terminé', className: 'bg-green-100 text-green-800', icon: CheckCircle },
      annule: { label: 'Annulé', className: 'bg-gray-100 text-gray-800', icon: AlertCircle },
    };
    const badge = badges[statut] || badges.planifie;
    const Icon = badge.icon;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${badge.className}`}>
        <Icon className="w-3 h-3" />
        {badge.label}
      </span>
    );
  };

  const getPriorityBadge = (priorite: string) => {
    const badges: Record<string, { label: string; className: string }> = {
      urgente: { label: 'Urgente', className: 'bg-red-100 text-red-800' },
      haute: { label: 'Haute', className: 'bg-orange-100 text-orange-800' },
      normale: { label: 'Normale', className: 'bg-blue-100 text-blue-800' },
      basse: { label: 'Basse', className: 'bg-gray-100 text-gray-800' },
    };
    const badge = badges[priorite] || badges.normale;
    return <span className={`px-2 py-1 text-xs font-medium rounded-full ${badge.className}`}>{badge.label}</span>;
  };

  const filteredInterventions = interventions.filter(intervention => {
    const matchesSearch =
      intervention.numero.toLowerCase().includes(searchTerm.toLowerCase()) ||
      intervention.titre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      intervention.clients?.nom_entreprise.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatut = filterStatut === 'tous' || intervention.statut === filterStatut;

    return matchesSearch && matchesStatut;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-4 flex-1 max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Rechercher une intervention..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
            />
          </div>
          <select
            value={filterStatut}
            onChange={(e) => setFilterStatut(e.target.value)}
            className="px-4 py-3 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-green-500 focus:border-transparent font-medium transition-all"
          >
            <option value="tous">Tous les statuts</option>
            <option value="planifie">Planifié</option>
            <option value="en_cours">En cours</option>
            <option value="termine">Terminé</option>
            <option value="annule">Annulé</option>
          </select>
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingIntervention(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-gradient-to-r from-green-800 to-green-700 text-white px-6 py-3 rounded-xl hover:shadow-lg hover:scale-105 transition-all duration-300 font-medium"
        >
          <Plus className="w-5 h-5" />
          Nouvelle intervention
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Numéro
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Client
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Titre
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Priorité
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Date planifiée
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Technicien
                </th>
                <th className="px-6 py-4 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {filteredInterventions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="bg-gray-100 p-4 rounded-full">
                        <Search className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-500 font-medium">Aucune intervention trouvée</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredInterventions.map((intervention, idx) => (
                  <tr
                    key={intervention.id}
                    className="hover:bg-gradient-to-r hover:from-green-50 hover:to-transparent transition-all duration-200"
                    style={{ animationDelay: `${idx * 50}ms` }}
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {intervention.numero}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {intervention.clients?.nom_entreprise || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {intervention.titre}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(intervention.statut)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getPriorityBadge(intervention.priorite)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {intervention.date_planifiee
                        ? new Date(intervention.date_planifiee).toLocaleDateString('fr-CH')
                        : 'Non planifiée'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {intervention.technicien_assigne || 'Non assigné'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleEdit(intervention)}
                          className="text-blue-600 hover:text-blue-800 p-2 hover:bg-blue-50 rounded-lg transition-all"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(intervention.id)}
                          className="text-red-600 hover:text-red-800 p-2 hover:bg-red-50 rounded-lg transition-all"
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
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingIntervention ? 'Modifier l\'intervention' : 'Nouvelle intervention'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Client *
                  </label>
                  <select
                    required
                    value={formData.client_id}
                    onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="">Sélectionner un client</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.nom_entreprise}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Titre *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.titre}
                    onChange={(e) => setFormData({ ...formData, titre: e.target.value })}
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
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Statut
                  </label>
                  <select
                    value={formData.statut}
                    onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="planifie">Planifié</option>
                    <option value="en_cours">En cours</option>
                    <option value="termine">Terminé</option>
                    <option value="annule">Annulé</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Priorité
                  </label>
                  <select
                    value={formData.priorite}
                    onChange={(e) => setFormData({ ...formData, priorite: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="basse">Basse</option>
                    <option value="normale">Normale</option>
                    <option value="haute">Haute</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date planifiée
                  </label>
                  <input
                    type="date"
                    value={formData.date_planifiee}
                    onChange={(e) => setFormData({ ...formData, date_planifiee: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date de début
                  </label>
                  <input
                    type="date"
                    value={formData.date_debut}
                    onChange={(e) => setFormData({ ...formData, date_debut: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date de fin
                  </label>
                  <input
                    type="date"
                    value={formData.date_fin}
                    onChange={(e) => setFormData({ ...formData, date_fin: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Technicien assigné
                  </label>
                  <input
                    type="text"
                    value={formData.technicien_assigne}
                    onChange={(e) => setFormData({ ...formData, technicien_assigne: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingIntervention(null);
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
                  {editingIntervention ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
