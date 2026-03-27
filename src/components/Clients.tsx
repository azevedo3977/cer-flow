import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, Edit, Trash2, Phone, Mail, Users, Eye, ShieldCheck, ShieldOff } from 'lucide-react';
import type { Database } from '../lib/database.types';
import { ClientDetails } from './ClientDetails';

type Client = Database['public']['Tables']['clients']['Row'];

interface ClientWithSubscription extends Client {
  hasActiveSubscription?: boolean;
}

export function Clients() {
  const [clients, setClients] = useState<ClientWithSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    nom_entreprise: '',
    contact_nom: '',
    contact_prenom: '',
    civilite: 'Monsieur',
    email: '',
    telephone: '',
    adresse: '',
    code_postal: '',
    ville: '',
    canton: 'VS',
    type_etablissement: 'Restaurant',
    notes: '',
    devise: 'CHF',
    pays: 'Suisse',
    numero_fiscal: '',
    numero_tva_etranger: '',
  });

  useEffect(() => {
    loadClients();
  }, []);

  const loadClients = async () => {
    try {
      const { data: clientsData, error: clientsError } = await supabase
        .from('clients')
        .select('*')
        .order('nom_entreprise', { ascending: true });

      if (clientsError) throw clientsError;

      const { data: abonnementsData } = await supabase
        .from('abonnements')
        .select('client_id')
        .eq('statut', 'actif');

      const activeSubscriptionClientIds = new Set(
        abonnementsData?.map(a => a.client_id) || []
      );

      const clientsWithSubscription = (clientsData || []).map(client => ({
        ...client,
        hasActiveSubscription: activeSubscriptionClientIds.has(client.id),
      }));

      setClients(clientsWithSubscription);
    } catch (error) {
      console.error('Erreur chargement clients:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingClient) {
        const { error } = await supabase
          .from('clients')
          .update({ ...formData, updated_at: new Date().toISOString() })
          .eq('id', editingClient.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('clients')
          .insert([formData]);

        if (error) throw error;
      }

      setShowModal(false);
      setEditingClient(null);
      resetForm();
      loadClients();
    } catch (error) {
      console.error('Erreur sauvegarde client:', error);
      alert('Erreur lors de la sauvegarde du client');
    }
  };

  const handleEdit = (client: Client & { civilite?: string | null }) => {
    setEditingClient(client);
    setFormData({
      nom_entreprise: client.nom_entreprise,
      contact_nom: client.contact_nom,
      contact_prenom: client.contact_prenom || '',
      civilite: client.civilite || 'Monsieur',
      email: client.email || '',
      telephone: client.telephone,
      adresse: client.adresse || '',
      code_postal: client.code_postal || '',
      ville: client.ville || '',
      canton: client.canton || 'VS',
      type_etablissement: client.type_etablissement || 'Restaurant',
      notes: client.notes || '',
      devise: client.devise || 'CHF',
      pays: client.pays || 'Suisse',
      numero_fiscal: client.numero_fiscal || '',
      numero_tva_etranger: client.numero_tva_etranger || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce client ?')) return;

    try {
      const { error } = await supabase
        .from('clients')
        .delete()
        .eq('id', id);

      if (error) throw error;
      loadClients();
    } catch (error) {
      console.error('Erreur suppression client:', error);
      alert('Erreur lors de la suppression du client');
    }
  };

  const resetForm = () => {
    setFormData({
      nom_entreprise: '',
      contact_nom: '',
      contact_prenom: '',
      civilite: 'Monsieur',
      email: '',
      telephone: '',
      adresse: '',
      code_postal: '',
      ville: '',
      canton: 'VS',
      type_etablissement: 'Restaurant',
      notes: '',
      devise: 'CHF',
      pays: 'Suisse',
      numero_fiscal: '',
      numero_tva_etranger: '',
    });
  };

  const filteredClients = clients.filter(client =>
    client.nom_entreprise.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.contact_nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.ville?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const groupedClients = filteredClients.reduce<Record<string, ClientWithSubscription[]>>((groups, client) => {
    const firstChar = client.nom_entreprise.charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(firstChar) ? firstChar : '#';
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(client);
    return groups;
  }, {});

  const sortedLetters = Object.keys(groupedClients).sort((a, b) => {
    if (a === '#') return 1;
    if (b === '#') return -1;
    return a.localeCompare(b);
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-800"></div>
      </div>
    );
  }

  return (
    <>
      {selectedClientId && (
        <ClientDetails
          clientId={selectedClientId}
          onClose={() => {
            setSelectedClientId(null);
            loadClients();
          }}
        />
      )}
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Rechercher un client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
          />
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingClient(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-gradient-to-r from-green-800 to-green-700 text-white px-6 py-3 rounded-xl hover:shadow-lg hover:scale-105 transition-all duration-300 font-medium"
        >
          <Plus className="w-5 h-5" />
          Nouveau client
        </button>
      </div>

      {filteredClients.length === 0 && (
        <div className="text-center py-16 text-gray-500">
          <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
          <p className="font-medium">Aucun client trouv{searchTerm ? ' pour cette recherche' : ''}</p>
        </div>
      )}

      <div className="flex gap-3 flex-wrap">
        {sortedLetters.map(letter => (
          <a
            key={letter}
            href={`#letter-${letter}`}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-sm font-bold bg-white border border-gray-200 text-gray-700 hover:bg-green-800 hover:text-white hover:border-green-800 transition-all duration-200 shadow-sm"
          >
            {letter}
          </a>
        ))}
      </div>

      <div className="space-y-8">
        {sortedLetters.map(letter => (
          <div key={letter} id={`letter-${letter}`} className="scroll-mt-4">
            <div className="flex items-center gap-3 mb-4">
              <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-green-800 text-white font-bold text-lg shadow-md">
                {letter}
              </span>
              <div className="flex-1 h-px bg-gradient-to-r from-green-200 to-transparent"></div>
              <span className="text-sm text-gray-400 font-medium">
                {groupedClients[letter].length} client{groupedClients[letter].length > 1 ? 's' : ''}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {groupedClients[letter].map((client) => (
                <div
                  key={client.id}
                  className="group bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 overflow-hidden relative"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-green-50 opacity-20 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500"></div>

                  <div className="relative flex justify-between items-start mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <div
                          className={`flex-shrink-0 p-1.5 rounded-lg ${client.hasActiveSubscription ? 'bg-green-100' : 'bg-gray-100'}`}
                          title={client.hasActiveSubscription ? 'Abonnement actif' : 'Pas d\'abonnement'}
                        >
                          {client.hasActiveSubscription ? (
                            <ShieldCheck className="w-4 h-4 text-green-700" />
                          ) : (
                            <ShieldOff className="w-4 h-4 text-gray-400" />
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 truncate">{client.nom_entreprise}</h3>
                      </div>
                      <span className="inline-block px-3 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                        {client.type_etablissement}
                      </span>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button
                        onClick={() => handleEdit(client)}
                        className="text-blue-600 hover:text-blue-800 p-2 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(client.id)}
                        className="text-red-600 hover:text-red-800 p-2 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="relative space-y-3 border-t border-gray-100 pt-4">
                    <p className="font-semibold text-gray-900">{client.contact_prenom} {client.contact_nom}</p>

                    {client.telephone && (
                      <div className="flex items-center gap-3 text-sm text-gray-600 group/phone">
                        <div className="bg-green-50 p-2 rounded-lg group-hover/phone:bg-green-100 transition-colors">
                          <Phone className="w-4 h-4 text-green-700" />
                        </div>
                        <a href={`tel:${client.telephone}`} className="hover:text-green-800 font-medium">
                          {client.telephone}
                        </a>
                      </div>
                    )}

                    {client.email && (
                      <div className="flex items-center gap-3 text-sm text-gray-600 group/mail">
                        <div className="bg-blue-50 p-2 rounded-lg group-hover/mail:bg-blue-100 transition-colors">
                          <Mail className="w-4 h-4 text-blue-700" />
                        </div>
                        <a href={`mailto:${client.email}`} className="hover:text-blue-800 font-medium truncate">
                          {client.email}
                        </a>
                      </div>
                    )}

                    {(client.ville || client.canton) && (
                      <p className="text-sm text-gray-600 mt-3 font-medium">
                        {client.code_postal} {client.ville}, {client.canton}
                      </p>
                    )}

                    <button
                      onClick={() => setSelectedClientId(client.id)}
                      className="mt-4 w-full flex items-center justify-center gap-2 bg-gradient-to-r from-green-700 to-green-600 text-white px-4 py-2.5 rounded-xl hover:shadow-lg hover:scale-105 transition-all duration-300 font-medium"
                    >
                      <Eye className="w-4 h-4" />
                      Voir details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 pt-8 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full my-8 shadow-2xl animate-slide-in-right">
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="bg-green-800 p-2 rounded-lg">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingClient ? 'Modifier le client' : 'Nouveau client'}
                  </h2>
                  <p className="text-sm text-gray-600">
                    {editingClient ? 'Mettez à jour les informations du client' : 'Ajoutez un nouveau client au système'}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Nom de l'entreprise *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.nom_entreprise}
                    onChange={(e) => setFormData({ ...formData, nom_entreprise: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Civilité
                  </label>
                  <select
                    value={formData.civilite}
                    onChange={(e) => setFormData({ ...formData, civilite: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="Monsieur">Monsieur</option>
                    <option value="Madame">Madame</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Nom du contact *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.contact_nom}
                    onChange={(e) => setFormData({ ...formData, contact_nom: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Prénom du contact
                  </label>
                  <input
                    type="text"
                    value={formData.contact_prenom}
                    onChange={(e) => setFormData({ ...formData, contact_prenom: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Téléphone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.telephone}
                    onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Type d'établissement
                  </label>
                  <select
                    value={formData.type_etablissement}
                    onChange={(e) => setFormData({ ...formData, type_etablissement: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option>Restaurant</option>
                    <option>Boulangerie</option>
                    <option>Pâtisserie</option>
                    <option>Hôtel</option>
                    <option>Café</option>
                    <option>Autre</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Adresse
                  </label>
                  <input
                    type="text"
                    value={formData.adresse}
                    onChange={(e) => setFormData({ ...formData, adresse: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Code postal
                  </label>
                  <input
                    type="text"
                    value={formData.code_postal}
                    onChange={(e) => setFormData({ ...formData, code_postal: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Ville
                  </label>
                  <input
                    type="text"
                    value={formData.ville}
                    onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Canton
                  </label>
                  <select
                    value={formData.canton}
                    onChange={(e) => setFormData({ ...formData, canton: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="VS">VS - Valais</option>
                    <option value="VD">VD - Vaud</option>
                    <option value="GE">GE - Genève</option>
                    <option value="FR">FR - Fribourg</option>
                    <option value="BE">BE - Berne</option>
                  </select>
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Pays
                  </label>
                  <input
                    type="text"
                    value={formData.pays}
                    onChange={(e) => setFormData({ ...formData, pays: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Numéro fiscal / TVA
                  </label>
                  <input
                    type="text"
                    value={formData.numero_fiscal}
                    onChange={(e) => setFormData({ ...formData, numero_fiscal: e.target.value })}
                    placeholder="Ex: CHE-123.456.789 TVA"
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Devise
                  </label>
                  <select
                    value={formData.devise}
                    onChange={(e) => setFormData({ ...formData, devise: e.target.value })}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="CHF">CHF</option>
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Numéro TVA étranger
                  </label>
                  <input
                    type="text"
                    value={formData.numero_tva_etranger}
                    onChange={(e) => setFormData({ ...formData, numero_tva_etranger: e.target.value })}
                    placeholder="Pour clients internationaux"
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-base font-semibold text-gray-900 mb-2">
                    Notes
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 text-base border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingClient(null);
                    resetForm();
                  }}
                  className="px-6 py-2.5 text-gray-700 hover:bg-gray-100 rounded-xl transition-all font-medium border border-gray-200"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-gradient-to-r from-green-800 to-green-700 text-white rounded-xl hover:shadow-lg hover:scale-105 transition-all duration-300 font-medium"
                >
                  {editingClient ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
