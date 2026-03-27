import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { X, CreditCard, Banknote, Trash2, DollarSign } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface Paiement {
  id: string;
  facture_id: string;
  montant: number;
  date_paiement: string;
  type_paiement: string;
  methode: string;
  notes: string | null;
  created_at: string;
}

interface PaymentModalProps {
  facture: {
    id: string;
    numero_facture?: string;
    montant_ttc: number;
    montant_paye: number;
    clients?: { nom_entreprise: string } | null;
  };
  onClose: () => void;
  onPaymentSaved: () => void;
}

export function PaymentModal({ facture, onClose, onPaymentSaved }: PaymentModalProps) {
  const { user } = useAuth();
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    montant: '',
    date_paiement: new Date().toISOString().split('T')[0],
    methode: 'virement',
    notes: '',
  });

  const soldeRestant = facture.montant_ttc - paiements.reduce((sum, p) => sum + p.montant, 0);

  useEffect(() => {
    loadPaiements();
  }, [facture.id]);

  const loadPaiements = async () => {
    try {
      const { data, error } = await supabase
        .from('paiements')
        .select('*')
        .eq('facture_id', facture.id)
        .order('date_paiement', { ascending: true });
      if (error) throw error;
      setPaiements(data || []);
    } catch (error) {
      console.error('Erreur chargement paiements:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const montant = parseFloat(formData.montant);
    if (!montant || montant <= 0) return;

    setSaving(true);
    try {
      const totalApresAjout = paiements.reduce((sum, p) => sum + p.montant, 0) + montant;
      const typePaiement = totalApresAjout >= facture.montant_ttc ? 'integral' : 'partiel';

      const { error: insertError } = await supabase.from('paiements').insert({
        facture_id: facture.id,
        montant,
        date_paiement: formData.date_paiement,
        type_paiement: typePaiement,
        methode: formData.methode,
        notes: formData.notes || null,
        created_by: user?.id || null,
      });
      if (insertError) throw insertError;

      const newStatut = totalApresAjout >= facture.montant_ttc ? 'payee' : 'partiellement_payee';
      const { error: updateError } = await supabase.from('factures').update({
        montant_paye: totalApresAjout,
        statut: newStatut,
        updated_at: new Date().toISOString(),
      }).eq('id', facture.id);
      if (updateError) throw updateError;

      setFormData({ montant: '', date_paiement: new Date().toISOString().split('T')[0], methode: 'virement', notes: '' });
      await loadPaiements();
      onPaymentSaved();
    } catch (error) {
      console.error('Erreur enregistrement paiement:', error);
      alert('Erreur lors de l\'enregistrement du paiement');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePaiement = async (paiementId: string) => {
    if (!confirm('Supprimer ce paiement ?')) return;
    try {
      const { error: deleteError } = await supabase.from('paiements').delete().eq('id', paiementId);
      if (deleteError) throw deleteError;

      const remaining = paiements.filter(p => p.id !== paiementId);
      const newTotal = remaining.reduce((sum, p) => sum + p.montant, 0);
      let newStatut = 'envoyee';
      if (newTotal >= facture.montant_ttc) newStatut = 'payee';
      else if (newTotal > 0) newStatut = 'partiellement_payee';

      const { error: updateError } = await supabase.from('factures').update({
        montant_paye: newTotal,
        statut: newStatut,
        updated_at: new Date().toISOString(),
      }).eq('id', facture.id);
      if (updateError) throw updateError;

      await loadPaiements();
      onPaymentSaved();
    } catch (error) {
      console.error('Erreur suppression paiement:', error);
      alert('Erreur lors de la suppression du paiement');
    }
  };

  const totalPaye = paiements.reduce((sum, p) => sum + p.montant, 0);
  const progressPercent = facture.montant_ttc > 0 ? Math.min((totalPaye / facture.montant_ttc) * 100, 100) : 0;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Enregistrer un paiement</h2>
            <p className="text-sm text-gray-600 mt-1">{facture.numero_facture} - {facture.clients?.nom_entreprise}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm text-gray-600">Progression du paiement</span>
              <span className="text-sm font-semibold text-gray-900">{progressPercent.toFixed(0)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 mb-3">
              <div className="bg-green-600 h-3 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
            </div>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-500 block">Total TTC</span>
                <span className="font-bold text-gray-900">{facture.montant_ttc.toFixed(2)} CHF</span>
              </div>
              <div>
                <span className="text-green-600 block">Paye</span>
                <span className="font-bold text-green-700">{totalPaye.toFixed(2)} CHF</span>
              </div>
              <div>
                <span className="text-orange-600 block">Reste</span>
                <span className="font-bold text-orange-700">{Math.max(0, soldeRestant).toFixed(2)} CHF</span>
              </div>
            </div>
          </div>

          {paiements.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Historique des paiements</h3>
              <div className="space-y-2">
                {paiements.map((p) => (
                  <div key={p.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      {p.methode === 'especes' ? <Banknote className="w-4 h-4 text-green-600" /> : <CreditCard className="w-4 h-4 text-blue-600" />}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">{p.montant.toFixed(2)} CHF</span>
                          <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{p.methode === 'especes' ? 'Especes' : 'Virement'}</span>
                        </div>
                        <span className="text-xs text-gray-500">{new Date(p.date_paiement).toLocaleDateString('fr-CH')}{p.notes && ` - ${p.notes}`}</span>
                      </div>
                    </div>
                    <button onClick={() => handleDeletePaiement(p.id)} className="text-red-400 hover:text-red-600 p-1" title="Supprimer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {soldeRestant > 0 && (
            <form onSubmit={handleSubmit} className="border-t border-gray-200 pt-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Nouveau paiement</h3>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Montant (CHF) *</label>
                  <div className="flex gap-2">
                    <input type="number" step="0.01" min="0.01" max={soldeRestant} required value={formData.montant} onChange={(e) => setFormData({ ...formData, montant: e.target.value })} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm" placeholder="0.00" />
                    <button type="button" onClick={() => setFormData({ ...formData, montant: soldeRestant.toFixed(2) })} className="px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 text-xs font-semibold whitespace-nowrap">Tout</button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <input type="date" required value={formData.date_paiement} onChange={(e) => setFormData({ ...formData, date_paiement: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Methode</label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setFormData({ ...formData, methode: 'virement' })} className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${formData.methode === 'virement' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                      <CreditCard className="w-4 h-4" />Virement
                    </button>
                    <button type="button" onClick={() => setFormData({ ...formData, methode: 'especes' })} className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${formData.methode === 'especes' ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                      <Banknote className="w-4 h-4" />Especes
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                  <input type="text" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm" placeholder="Ref. virement, remarques..." />
                </div>
              </div>
              <button type="submit" disabled={saving || !formData.montant} className="w-full flex items-center justify-center gap-2 bg-green-700 text-white px-4 py-2.5 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                <DollarSign className="w-4 h-4" />{saving ? 'Enregistrement...' : 'Enregistrer le paiement'}
              </button>
            </form>
          )}

          {soldeRestant <= 0 && (
            <div className="text-center py-4 bg-green-50 rounded-lg border border-green-200">
              <p className="text-green-700 font-semibold">Facture entierement payee</p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Fermer</button>
        </div>
      </div>
    </div>
  );
}
