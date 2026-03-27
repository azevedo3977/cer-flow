import { useState } from 'react';
import { X, AlertTriangle, Trash2, Loader2 } from 'lucide-react';

interface ChildFacture {
  id: string;
  numero_facture: string;
  est_acompte: boolean;
  est_facture_solde: boolean;
  numero_acompte: number | null;
  montant_ttc: number;
  montant_paye: number;
  statut: string;
  devise: string;
}

interface UnsplitConfirmModalProps {
  parentNumero: string;
  parentMontantTTC: number;
  parentDevise: string;
  childFactures: ChildFacture[];
  emailsSent: number;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export function UnsplitConfirmModal({
  parentNumero,
  parentMontantTTC,
  parentDevise,
  childFactures,
  emailsSent,
  onConfirm,
  onClose,
}: UnsplitConfirmModalProps) {
  const [confirming, setConfirming] = useState(false);

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirm();
    } finally {
      setConfirming(false);
    }
  };

  const statusLabel = (statut: string) => {
    const map: Record<string, { label: string; color: string }> = {
      brouillon: { label: 'Brouillon', color: 'text-gray-600' },
      envoyee: { label: 'Envoyee', color: 'text-blue-600' },
      en_retard: { label: 'En retard', color: 'text-red-600' },
      partiellement_payee: { label: 'Partiel', color: 'text-orange-600' },
      payee: { label: 'Payee', color: 'text-green-600' },
      annulee: { label: 'Annulee', color: 'text-gray-400' },
    };
    return map[statut] || { label: statut, color: 'text-gray-600' };
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl">
        <div className="p-6 border-b border-gray-200 flex justify-between items-start">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-red-100 rounded-lg flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Defaire le fractionnement</h2>
              <p className="text-sm text-gray-600 mt-0.5">
                {parentNumero} - {parentMontantTTC.toFixed(2)} {parentDevise}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-700">
            Les factures enfants suivantes seront <span className="font-semibold text-red-700">definitivement supprimees</span> :
          </p>

          <div className="bg-gray-50 rounded-lg border border-gray-200 divide-y divide-gray-200">
            {childFactures.map((cf) => {
              const st = statusLabel(cf.statut);
              return (
                <div key={cf.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900 text-sm">{cf.numero_facture}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded bg-gray-200 text-gray-600 font-medium">
                        {cf.est_acompte ? `Acompte n.${cf.numero_acompte}` : cf.est_facture_solde ? 'Solde' : 'Enfant'}
                      </span>
                    </div>
                    <span className={`text-xs ${st.color}`}>{st.label}</span>
                  </div>
                  <span className="font-semibold text-sm text-gray-900">{cf.montant_ttc.toFixed(2)} {cf.devise}</span>
                </div>
              );
            })}
          </div>

          {emailsSent > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-amber-800">
                {emailsSent} email{emailsSent > 1 ? 's' : ''} {emailsSent > 1 ? 'ont' : 'a'} deja ete envoye{emailsSent > 1 ? 's' : ''} pour ces factures.
                Les destinataires ne seront pas notifies de cette suppression.
              </p>
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-xs text-blue-800">
              Une trace complete de ce fractionnement sera conservee dans l'historique de la facture.
              La facture parent redeviendra modifiable et pourra etre re-fractionnee.
            </p>
          </div>
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={confirming}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleConfirm}
            disabled={confirming}
            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {confirming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            {confirming ? 'Suppression...' : 'Confirmer la suppression'}
          </button>
        </div>
      </div>
    </div>
  );
}
