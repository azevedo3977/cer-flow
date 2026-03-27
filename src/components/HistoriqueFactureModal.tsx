import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { X, History, Receipt, Undo2, ArrowRight } from 'lucide-react';

interface HistoriqueEntry {
  id: string;
  facture_id: string;
  action: string;
  details: Record<string, any>;
  created_at: string;
  created_by: string | null;
}

interface HistoriqueFactureModalProps {
  factureId: string;
  factureNumero: string;
  onClose: () => void;
}

const ACTION_CONFIG: Record<string, { label: string; icon: typeof Receipt; color: string }> = {
  creation_acompte: { label: 'Acompte cree', icon: Receipt, color: 'text-blue-600 bg-blue-50' },
  creation_solde: { label: 'Facture de solde creee', icon: ArrowRight, color: 'text-teal-600 bg-teal-50' },
  defaire_fractionnement: { label: 'Fractionnement annule', icon: Undo2, color: 'text-red-600 bg-red-50' },
};

export function HistoriqueFactureModal({ factureId, factureNumero, onClose }: HistoriqueFactureModalProps) {
  const [entries, setEntries] = useState<HistoriqueEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistorique();
  }, [factureId]);

  const loadHistorique = async () => {
    try {
      const { data, error } = await supabase
        .from('historique_factures')
        .select('*')
        .eq('facture_id', factureId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setEntries((data || []) as HistoriqueEntry[]);
    } catch (error) {
      console.error('Erreur chargement historique:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('fr-CH', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderDetails = (entry: HistoriqueEntry) => {
    const d = entry.details || {};

    if (entry.action === 'creation_acompte') {
      return (
        <div className="text-xs text-gray-600 mt-1 space-y-0.5">
          <p>{d.numero_facture} - Acompte n.{d.numero_acompte}</p>
          <p>{d.montant_ttc?.toFixed(2)} CHF ({d.pourcentage?.toFixed(1)}%){d.mode_saisie === 'montant' ? ' (montant libre)' : ''}</p>
        </div>
      );
    }

    if (entry.action === 'creation_solde') {
      return (
        <div className="text-xs text-gray-600 mt-1 space-y-0.5">
          <p>{d.numero_facture} - Solde: {d.montant_ttc?.toFixed(2)} CHF</p>
          {d.acomptes_deduits?.length > 0 && (
            <p>Acomptes deduits: {d.acomptes_deduits.map((a: any) => `n.${a.numero_acompte} (${a.montant_ttc?.toFixed(2)})`).join(', ')}</p>
          )}
        </div>
      );
    }

    if (entry.action === 'defaire_fractionnement') {
      const supprimees = d.factures_supprimees || [];
      return (
        <div className="text-xs text-gray-600 mt-1 space-y-0.5">
          <p>{supprimees.length} facture{supprimees.length > 1 ? 's' : ''} supprimee{supprimees.length > 1 ? 's' : ''} :</p>
          {supprimees.map((f: any, i: number) => (
            <p key={i} className="pl-2">
              {f.numero_facture} ({f.type}) - {f.montant_ttc?.toFixed(2)} CHF - {f.statut}
            </p>
          ))}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl max-h-[80vh] flex flex-col">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gray-100 rounded-lg">
              <History className="w-5 h-5 text-gray-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Historique</h2>
              <p className="text-sm text-gray-600">{factureNumero}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-700" />
            </div>
          ) : entries.length === 0 ? (
            <p className="text-center text-gray-500 py-8">Aucun historique pour cette facture</p>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => {
                const config = ACTION_CONFIG[entry.action] || { label: entry.action, icon: History, color: 'text-gray-600 bg-gray-50' };
                const Icon = config.icon;
                return (
                  <div key={entry.id} className="flex gap-3">
                    <div className={`p-1.5 rounded-lg flex-shrink-0 h-fit ${config.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-gray-900">{config.label}</span>
                        <span className="text-xs text-gray-400 flex-shrink-0">{formatDate(entry.created_at)}</span>
                      </div>
                      {renderDetails(entry)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-end flex-shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
