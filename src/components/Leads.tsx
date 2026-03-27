import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Search, Edit, Trash2, Phone, Mail, Users, TrendingUp, Calendar, MessageSquare, CheckCircle, Clock, X } from 'lucide-react';
import type { Database } from '../lib/database.types';
import { formatCurrency, CURRENCIES, type Currency } from '../lib/currency';
import { useAuth } from '../contexts/AuthContext';

type Lead = Database['public']['Tables']['leads']['Row'];
type HistoriqueContact = Database['public']['Tables']['historique_contacts']['Row'];

interface LeadWithHistory extends Lead {
  historique_contacts?: HistoriqueContact[];
}

export function Leads() {
  const { user } = useAuth();
  const [leads, setLeads] = useState<LeadWithHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [selectedLead, setSelectedLead] = useState<LeadWithHistory | null>(null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [filterStatut, setFilterStatut] = useState<string>('tous');

  const [formData, setFormData] = useState({
    nom: '',
    entreprise: '',
    email: '',
    telephone: '',
    adresse: '',
    ville: '',
    code_postal: '',
    pays: 'Suisse',
    statut: 'nouveau',
    source: '',
    notes: '',
    date_prochain_rappel: '',
    potentiel_ca: '',
    devise: 'CHF' as Currency,
  });

  const [contactFormData, setContactFormData] = useState({
    type_contact: 'appel',
    date_contact: new Date().toISOString().split('T')[0],
    notes: '',
    resultat: '',
  });

  useEffect(() => {
    loadLeads();
  }, []);

  const loadLeads = async () => {
    try {
      const { data, error } = await supabase
        .from('leads')
        .select(`
          *,
          historique_contacts(*)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLeads(data || []);
    } catch (error) {
      console.error('Erreur chargement leads:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const leadData = {
        ...formData,
        potentiel_ca: formData.potentiel_ca ? parseFloat(formData.potentiel_ca) : null,
        created_by: user?.id,
      };

      if (editingLead) {
        const { error } = await supabase
          .from('leads')
          .update({ ...leadData, updated_at: new Date().toISOString() })
          .eq('id', editingLead.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('leads')
          .insert([leadData]);

        if (error) throw error;
      }

      setShowModal(false);
      setEditingLead(null);
      resetForm();
      loadLeads();
    } catch (error) {
      console.error('Erreur sauvegarde lead:', error);
      alert('Erreur lors de la sauvegarde du lead');
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedLead) return;

    try {
      const { error } = await supabase
        .from('historique_contacts')
        .insert([{
          lead_id: selectedLead.id,
          ...contactFormData,
          created_by: user?.id,
        }]);

      if (error) throw error;

      setShowContactModal(false);
      resetContactForm();
      loadLeads();

      const updatedLead = leads.find(l => l.id === selectedLead.id);
      if (updatedLead) {
        const { data } = await supabase
          .from('leads')
          .select(`
            *,
            historique_contacts(*)
          `)
          .eq('id', selectedLead.id)
          .single();

        if (data) setSelectedLead(data);
      }
    } catch (error) {
      console.error('Erreur ajout contact:', error);
      alert('Erreur lors de l\'ajout du contact');
    }
  };

  const handleEdit = (lead: Lead) => {
    setEditingLead(lead);
    setFormData({
      nom: lead.nom,
      entreprise: lead.entreprise || '',
      email: lead.email || '',
      telephone: lead.telephone || '',
      adresse: lead.adresse || '',
      ville: lead.ville || '',
      code_postal: lead.code_postal || '',
      pays: lead.pays || 'Suisse',
      statut: lead.statut,
      source: lead.source || '',
      notes: lead.notes || '',
      date_prochain_rappel: lead.date_prochain_rappel || '',
      potentiel_ca: lead.potentiel_ca?.toString() || '',
      devise: (lead.devise as Currency) || 'CHF',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce lead ?')) return;

    try {
      const { error } = await supabase
        .from('leads')
        .delete()
        .eq('id', id);

      if (error) throw error;
      loadLeads();
    } catch (error) {
      console.error('Erreur suppression lead:', error);
      alert('Erreur lors de la suppression du lead');
    }
  };

  const resetForm = () => {
    setFormData({
      nom: '',
      entreprise: '',
      email: '',
      telephone: '',
      adresse: '',
      ville: '',
      code_postal: '',
      pays: 'Suisse',
      statut: 'nouveau',
      source: '',
      notes: '',
      date_prochain_rappel: '',
      potentiel_ca: '',
      devise: 'CHF',
    });
  };

  const resetContactForm = () => {
    setContactFormData({
      type_contact: 'appel',
      date_contact: new Date().toISOString().split('T')[0],
      notes: '',
      resultat: '',
    });
  };

  const getStatutColor = (statut: string) => {
    switch (statut) {
      case 'nouveau': return 'bg-blue-100 text-blue-800';
      case 'contacte': return 'bg-yellow-100 text-yellow-800';
      case 'qualifie': return 'bg-purple-100 text-purple-800';
      case 'negocie': return 'bg-orange-100 text-orange-800';
      case 'gagne': return 'bg-green-100 text-green-800';
      case 'perdu': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredLeads = leads.filter(lead => {
    const matchesSearch = lead.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.entreprise?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.email?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatut = filterStatut === 'tous' || lead.statut === filterStatut;

    return matchesSearch && matchesStatut;
  });

  const prochainRappels = leads.filter(lead =>
    lead.date_prochain_rappel &&
    new Date(lead.date_prochain_rappel) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-2 sm:p-0">
      {prochainRappels.length > 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3 rounded-lg">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-yellow-600 shrink-0" />
            <h3 className="font-semibold text-yellow-800 text-sm">Rappels a venir</h3>
          </div>
          <ul className="mt-2 space-y-1">
            {prochainRappels.slice(0, 3).map(lead => (
              <li key={lead.id} className="text-xs text-yellow-700 truncate">
                {lead.nom} - {new Date(lead.date_prochain_rappel!).toLocaleDateString('fr-FR')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Rechercher..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={filterStatut}
            onChange={(e) => setFilterStatut(e.target.value)}
            className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 text-sm"
          >
            <option value="tous">Tous</option>
            <option value="nouveau">Nouveau</option>
            <option value="contacte">Contacte</option>
            <option value="qualifie">Qualifie</option>
            <option value="negocie">Negocie</option>
            <option value="gagne">Gagne</option>
            <option value="perdu">Perdu</option>
          </select>

          <button
            onClick={() => {
              resetForm();
              setEditingLead(null);
              setShowModal(true);
            }}
            className="flex items-center justify-center gap-2 bg-green-700 text-white px-4 py-3 rounded-xl hover:bg-green-800 transition-colors font-medium whitespace-nowrap"
          >
            <Plus className="w-5 h-5" />
            <span>Nouveau</span>
          </button>
        </div>
      </div>

      {filteredLeads.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-xl">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-500">Aucun lead</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLeads.map((lead) => (
            <div
              key={lead.id}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-4"
            >
              <div className="flex justify-between items-start gap-2 mb-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate">{lead.nom}</h3>
                  {lead.entreprise && (
                    <p className="text-sm text-gray-600 truncate">{lead.entreprise}</p>
                  )}
                  <span className={`inline-block mt-1 px-2 py-0.5 text-xs font-medium rounded-full ${getStatutColor(lead.statut)}`}>
                    {lead.statut}
                  </span>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => handleEdit(lead)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                  >
                    <Edit className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleDelete(lead.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 border-t border-gray-100 pt-3">
                {lead.telephone && (
                  <a href={`tel:${lead.telephone}`} className="flex items-center gap-2 text-sm text-gray-600 hover:text-green-700">
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{lead.telephone}</span>
                  </a>
                )}

                {lead.email && (
                  <a href={`mailto:${lead.email}`} className="flex items-center gap-2 text-sm text-gray-600 hover:text-green-700">
                    <Mail className="w-4 h-4 shrink-0" />
                    <span className="truncate">{lead.email}</span>
                  </a>
                )}

                {lead.potentiel_ca && (
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp className="w-4 h-4 text-green-700 shrink-0" />
                    <span className="font-semibold text-green-800">
                      {formatCurrency(lead.potentiel_ca, lead.devise as Currency)}
                    </span>
                  </div>
                )}

                {lead.date_prochain_rappel && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="w-4 h-4 text-orange-600 shrink-0" />
                    <span>Rappel: {new Date(lead.date_prochain_rappel).toLocaleDateString('fr-FR')}</span>
                  </div>
                )}

                <button
                  onClick={() => setSelectedLead(lead)}
                  className="mt-2 w-full flex items-center justify-center gap-2 bg-green-700 text-white px-4 py-2.5 rounded-xl hover:bg-green-800 transition-colors font-medium text-sm"
                >
                  <MessageSquare className="w-4 h-4" />
                  Historique ({lead.historique_contacts?.length || 0})
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg my-4 shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-green-50 rounded-t-2xl">
              <h2 className="text-lg font-bold text-gray-900">
                {editingLead ? 'Modifier' : 'Nouveau lead'}
              </h2>
              <button
                onClick={() => {
                  setShowModal(false);
                  setEditingLead(null);
                  resetForm();
                }}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom *</label>
                <input
                  type="text"
                  required
                  value={formData.nom}
                  onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Entreprise</label>
                <input
                  type="text"
                  value={formData.entreprise}
                  onChange={(e) => setFormData({ ...formData, entreprise: e.target.value })}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telephone</label>
                  <input
                    type="tel"
                    value={formData.telephone}
                    onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
                  <select
                    value={formData.statut}
                    onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="nouveau">Nouveau</option>
                    <option value="contacte">Contacte</option>
                    <option value="qualifie">Qualifie</option>
                    <option value="negocie">Negocie</option>
                    <option value="gagne">Gagne</option>
                    <option value="perdu">Perdu</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Source</label>
                  <input
                    type="text"
                    value={formData.source}
                    onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                    placeholder="Site web..."
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rappel</label>
                  <input
                    type="date"
                    value={formData.date_prochain_rappel}
                    onChange={(e) => setFormData({ ...formData, date_prochain_rappel: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Potentiel CA</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.potentiel_ca}
                    onChange={(e) => setFormData({ ...formData, potentiel_ca: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Devise</label>
                  <select
                    value={formData.devise}
                    onChange={(e) => setFormData({ ...formData, devise: e.target.value as Currency })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    {Object.entries(CURRENCIES).map(([code, info]) => (
                      <option key={code} value={code}>
                        {code} ({info.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pays</label>
                  <input
                    type="text"
                    value={formData.pays}
                    onChange={(e) => setFormData({ ...formData, pays: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
            </form>

            <div className="flex gap-3 p-4 border-t border-gray-200">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingLead(null);
                  resetForm();
                }}
                className="flex-1 px-4 py-3 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleSubmit}
                className="flex-1 px-4 py-3 bg-green-700 text-white rounded-xl hover:bg-green-800 font-medium transition-colors"
              >
                {editingLead ? 'Modifier' : 'Creer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedLead && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg my-4 shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-green-50 rounded-t-2xl">
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-gray-900 truncate">{selectedLead.nom}</h2>
                {selectedLead.entreprise && (
                  <p className="text-sm text-gray-600 truncate">{selectedLead.entreprise}</p>
                )}
              </div>
              <button
                onClick={() => setSelectedLead(null)}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg ml-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-gray-900">Historique</h3>
                <button
                  onClick={() => setShowContactModal(true)}
                  className="flex items-center gap-1 bg-green-700 text-white px-3 py-2 rounded-lg hover:bg-green-800 transition-colors text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter
                </button>
              </div>

              <div className="space-y-3 max-h-[50vh] overflow-y-auto">
                {selectedLead.historique_contacts && selectedLead.historique_contacts.length > 0 ? (
                  selectedLead.historique_contacts
                    .sort((a, b) => new Date(b.date_contact).getTime() - new Date(a.date_contact).getTime())
                    .map((contact) => (
                      <div key={contact.id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                            {contact.type_contact}
                          </span>
                          <span className="text-xs text-gray-500">
                            {new Date(contact.date_contact).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                        {contact.notes && (
                          <p className="text-sm text-gray-700 mb-2">{contact.notes}</p>
                        )}
                        {contact.resultat && (
                          <div className="flex items-center gap-2 text-xs">
                            <CheckCircle className="w-3 h-3 text-green-600" />
                            <span className="text-green-700 font-medium">{contact.resultat}</span>
                          </div>
                        )}
                      </div>
                    ))
                ) : (
                  <p className="text-center text-gray-500 py-8 text-sm">Aucun contact</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showContactModal && selectedLead && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-[60] p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md my-4 shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-green-50 rounded-t-2xl">
              <h3 className="font-bold text-gray-900">Ajouter contact</h3>
              <button
                onClick={() => {
                  setShowContactModal(false);
                  resetContactForm();
                }}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleContactSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                  <select
                    value={contactFormData.type_contact}
                    onChange={(e) => setContactFormData({ ...contactFormData, type_contact: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500"
                  >
                    <option value="appel">Appel</option>
                    <option value="email">Email</option>
                    <option value="visite">Visite</option>
                    <option value="reunion">Reunion</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={contactFormData.date_contact}
                    onChange={(e) => setContactFormData({ ...contactFormData, date_contact: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={contactFormData.notes}
                  onChange={(e) => setContactFormData({ ...contactFormData, notes: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Resultat</label>
                <input
                  type="text"
                  value={contactFormData.resultat}
                  onChange={(e) => setContactFormData({ ...contactFormData, resultat: e.target.value })}
                  placeholder="RDV fixe, Devis envoye..."
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowContactModal(false);
                    resetContactForm();
                  }}
                  className="flex-1 px-4 py-3 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl font-medium transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-green-700 text-white rounded-xl hover:bg-green-800 font-medium transition-colors"
                >
                  Ajouter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
