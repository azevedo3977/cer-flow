import { useState, useEffect } from 'react';
import { Users, Plus, Search, Edit2, Trash2, Mail, Phone, Building2, MapPin, X, Eye, ShieldCheck, ShieldOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ClientDetails } from './ClientDetails';

interface Client {
  id: string;
  nom_entreprise: string;
  contact_nom: string;
  contact_prenom: string;
  email: string;
  telephone: string;
  rue: string;
  etage: string;
  npa: string;
  ville: string;
  canton: string;
  informations_speciales_adresse: string;
  remarque: string;
  created_at: string;
}

interface ClientWithSubscription extends Client {
  hasActiveSubscription: boolean;
}

export function ClientDatabase() {
  const [clients, setClients] = useState<ClientWithSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    nom_entreprise: '',
    contact_nom: '',
    contact_prenom: '',
    email: '',
    telephone: '',
    rue: '',
    etage: '',
    npa: '',
    ville: '',
    canton: 'VS',
    informations_speciales_adresse: '',
    remarque: '',
  });

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .order('nom_entreprise', { ascending: true });

      if (error) throw error;

      const { data: abonnementsData } = await supabase
        .from('abonnements')
        .select('client_id')
        .eq('statut', 'actif');

      const activeIds = new Set(abonnementsData?.map(a => a.client_id) || []);

      setClients((data || []).map(c => ({
        ...c,
        hasActiveSubscription: activeIds.has(c.id),
      })));
    } catch (error) {
      console.error('Erreur lors du chargement des clients:', error);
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
          .update(formData)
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
      setFormData({
        nom_entreprise: '',
        contact_nom: '',
        contact_prenom: '',
        email: '',
        telephone: '',
        rue: '',
        etage: '',
        npa: '',
        ville: '',
        canton: 'VS',
        informations_speciales_adresse: '',
        remarque: '',
      });
      fetchClients();
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
    }
  };

  const handleEdit = (client: Client) => {
    setEditingClient(client);
    setFormData({
      nom_entreprise: client.nom_entreprise,
      contact_nom: client.contact_nom,
      contact_prenom: client.contact_prenom || '',
      email: client.email,
      telephone: client.telephone,
      rue: client.rue || '',
      etage: client.etage || '',
      npa: client.npa || '',
      ville: client.ville || '',
      canton: client.canton || 'VS',
      informations_speciales_adresse: client.informations_speciales_adresse || '',
      remarque: client.remarque || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce client ?')) {
      try {
        const { error } = await supabase
          .from('clients')
          .delete()
          .eq('id', id);

        if (error) throw error;
        fetchClients();
      } catch (error) {
        console.error('Erreur lors de la suppression:', error);
      }
    }
  };

  const handleNewClient = () => {
    setEditingClient(null);
    setFormData({
      nom_entreprise: '',
      contact_nom: '',
      contact_prenom: '',
      email: '',
      telephone: '',
      rue: '',
      etage: '',
      npa: '',
      ville: '',
      canton: 'VS',
      informations_speciales_adresse: '',
      remarque: '',
    });
    setShowModal(true);
  };

  const filteredClients = clients.filter(client =>
    client.nom_entreprise.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.contact_nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (client.contact_prenom && client.contact_prenom.toLowerCase().includes(searchTerm.toLowerCase())) ||
    client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.telephone.includes(searchTerm)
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
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl p-4 sm:p-6 text-white shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="bg-white/20 p-2 sm:p-3 rounded-lg backdrop-blur-sm flex-shrink-0">
              <Users className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold truncate">Clients</h2>
              <p className="text-emerald-50 mt-1 text-xs sm:text-sm hidden sm:block">Gerer tous vos clients</p>
            </div>
          </div>
          <button
            onClick={handleNewClient}
            className="bg-white text-emerald-600 px-3 sm:px-6 py-2 sm:py-3 rounded-lg font-semibold hover:bg-emerald-50 transition-colors shadow-lg flex items-center gap-2 flex-shrink-0 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="hidden sm:inline">Nouveau Client</span>
            <span className="sm:hidden">Nouveau</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-3 sm:p-4 border-b border-gray-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 sm:w-5 sm:h-5" />
            <input
              type="text"
              placeholder="Rechercher un client..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 sm:pl-10 pr-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
            />
          </div>
        </div>

        {sortedLetters.length > 0 && (
          <div className="px-4 py-3 border-b border-gray-200 flex gap-1.5 flex-wrap">
            {sortedLetters.map(letter => (
              <a
                key={letter}
                href={`#letter-${letter}`}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold bg-gray-50 border border-gray-200 text-gray-600 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-all duration-200"
              >
                {letter}
              </a>
            ))}
          </div>
        )}

        {filteredClients.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">Aucun client trouve</p>
            <p className="text-gray-400 text-sm mt-1">
              {searchTerm ? 'Essayez une autre recherche' : 'Commencez par ajouter votre premier client'}
            </p>
          </div>
        ) : (
          <div>
            {sortedLetters.map(letter => (
              <div key={letter} id={`letter-${letter}`} className="scroll-mt-4">
                <div className="sticky top-0 z-10 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 sm:px-6 py-2.5 border-b border-emerald-100 flex items-center gap-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-600 text-white font-bold text-sm shadow-sm">
                    {letter}
                  </span>
                  <div className="flex-1 h-px bg-emerald-200/50"></div>
                  <span className="text-xs text-emerald-600 font-semibold">
                    {groupedClients[letter].length} client{groupedClients[letter].length > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="hidden md:block">
                  <table className="w-full">
                    <tbody className="divide-y divide-gray-100">
                      {groupedClients[letter].map((client) => (
                        <tr key={client.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`p-2 rounded-lg ${client.hasActiveSubscription ? 'bg-emerald-100' : 'bg-gray-100'}`}
                                  title={client.hasActiveSubscription ? 'Abonnement actif' : 'Pas d\'abonnement'}
                                >
                                  {client.hasActiveSubscription ? (
                                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                                  ) : (
                                    <Building2 className="w-5 h-5 text-gray-400" />
                                  )}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="font-semibold text-gray-900">{client.nom_entreprise}</p>
                                    {client.hasActiveSubscription && (
                                      <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded-full uppercase tracking-wide">
                                        Abonne
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => setSelectedClientId(client.id)}
                                  className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                  title="Voir details"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleEdit(client)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Modifier"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(client.id)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Supprimer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-gray-900">{client.contact_nom} {client.contact_prenom}</p>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-gray-600">
                              <Mail className="w-4 h-4 flex-shrink-0" />
                              <span className="text-sm truncate">{client.email}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-gray-600">
                              <Phone className="w-4 h-4 flex-shrink-0" />
                              <span className="text-sm">{client.telephone}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-gray-600">
                              <MapPin className="w-4 h-4 flex-shrink-0" />
                              <span className="text-sm">
                                {client.rue && `${client.rue}${client.etage ? `, ${client.etage}` : ''}, `}
                                {client.npa} {client.ville}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-gray-100">
                  {groupedClients[letter].map((client) => (
                    <div key={client.id} className="p-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div
                            className={`p-2 rounded-lg flex-shrink-0 ${client.hasActiveSubscription ? 'bg-emerald-100' : 'bg-gray-100'}`}
                            title={client.hasActiveSubscription ? 'Abonnement actif' : 'Pas d\'abonnement'}
                          >
                            {client.hasActiveSubscription ? (
                              <ShieldCheck className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <Building2 className="w-5 h-5 text-gray-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-gray-900 truncate">{client.nom_entreprise}</p>
                              {client.hasActiveSubscription && (
                                <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold bg-emerald-100 text-emerald-700 rounded-full flex-shrink-0">
                                  ABO
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600 truncate">{client.contact_nom} {client.contact_prenom}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => setSelectedClientId(client.id)}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Voir details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(client)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Modifier"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(client.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2 text-gray-600">
                          <Mail className="w-4 h-4 flex-shrink-0" />
                          <span className="truncate">{client.email}</span>
                        </div>
                        <div className="flex items-center gap-2 text-gray-600">
                          <Phone className="w-4 h-4 flex-shrink-0" />
                          <span>{client.telephone}</span>
                        </div>
                        <div className="flex items-start gap-2 text-gray-600">
                          <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" />
                          <span className="text-xs">
                            {client.rue && `${client.rue}${client.etage ? `, ${client.etage}` : ''}, `}
                            {client.npa} {client.ville}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-gray-50 border-t border-gray-200">
          <p className="text-xs sm:text-sm text-gray-600">
            Total: <span className="font-semibold">{filteredClients.length}</span> client(s)
            {searchTerm && ` sur ${clients.length}`}
          </p>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-2 sm:p-4 pt-4 sm:pt-8 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-xl sm:rounded-2xl max-w-2xl w-full my-4 sm:my-8 shadow-2xl animate-slide-in-right">
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 sm:p-6 border-b border-gray-200">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="bg-emerald-600 p-2 rounded-lg flex-shrink-0">
                    <Users className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-gray-900 truncate">
                      {editingClient ? 'Modifier le client' : 'Nouveau client'}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 hidden sm:block">
                      {editingClient ? 'Mettez à jour les informations du client' : 'Ajoutez un nouveau client'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5">
              <div>
                <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                  Nom de l'entreprise *
                </label>
                <input
                  type="text"
                  required
                  value={formData.nom_entreprise}
                  onChange={(e) => setFormData({ ...formData, nom_entreprise: e.target.value })}
                  className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                  placeholder="Ex: Entreprise SA"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                    Nom du contact *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.contact_nom}
                    onChange={(e) => setFormData({ ...formData, contact_nom: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                    placeholder="Dupont"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                    Prénom du contact
                  </label>
                  <input
                    type="text"
                    value={formData.contact_prenom}
                    onChange={(e) => setFormData({ ...formData, contact_prenom: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                    placeholder="Jean"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                    placeholder="contact@entreprise.ch"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                    Téléphone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.telephone}
                    onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                    placeholder="+41 XX XXX XX XX"
                  />
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Adresse</h3>

                <div className="space-y-3 sm:space-y-4">
                  <div>
                    <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                      Rue et numéro *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.rue}
                      onChange={(e) => setFormData({ ...formData, rue: e.target.value })}
                      className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                      placeholder="Rue de la Gare 12"
                    />
                  </div>

                  <div>
                    <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                      Étage
                    </label>
                    <input
                      type="text"
                      value={formData.etage}
                      onChange={(e) => setFormData({ ...formData, etage: e.target.value })}
                      className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                      placeholder="2ème étage, porte droite"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                        NPA *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.npa}
                        onChange={(e) => setFormData({ ...formData, npa: e.target.value })}
                        className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                        placeholder="1950"
                      />
                    </div>
                    <div>
                      <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                        Ville *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.ville}
                        onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
                        className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                        placeholder="Sion"
                      />
                    </div>
                    <div>
                      <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                        Canton *
                      </label>
                      <select
                        required
                        value={formData.canton}
                        onChange={(e) => setFormData({ ...formData, canton: e.target.value })}
                        className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base"
                      >
                        <option value="VS">VS</option>
                        <option value="GE">GE</option>
                        <option value="VD">VD</option>
                        <option value="BE">BE</option>
                        <option value="FR">FR</option>
                        <option value="NE">NE</option>
                        <option value="JU">JU</option>
                        <option value="ZH">ZH</option>
                        <option value="BS">BS</option>
                        <option value="BL">BL</option>
                        <option value="AG">AG</option>
                        <option value="LU">LU</option>
                        <option value="TI">TI</option>
                        <option value="GR">GR</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                      Informations spéciales pour l'adresse
                    </label>
                    <textarea
                      value={formData.informations_speciales_adresse}
                      onChange={(e) => setFormData({ ...formData, informations_speciales_adresse: e.target.value })}
                      className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base resize-none"
                      rows={2}
                      placeholder="Code d'accès, instructions particulières, etc."
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm sm:text-base font-semibold text-gray-900 mb-2">
                  Remarques
                </label>
                <textarea
                  value={formData.remarque}
                  onChange={(e) => setFormData({ ...formData, remarque: e.target.value })}
                  className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm sm:text-base resize-none"
                  rows={3}
                  placeholder="Notes supplémentaires sur le client"
                />
              </div>

              <div className="flex gap-2 sm:gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 sm:px-6 py-2.5 sm:py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-colors text-sm sm:text-base"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 sm:px-6 py-2.5 sm:py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-semibold transition-colors shadow-lg text-sm sm:text-base"
                >
                  {editingClient ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedClientId && (
        <ClientDetails
          clientId={selectedClientId}
          onClose={() => setSelectedClientId(null)}
        />
      )}
    </div>
  );
}
