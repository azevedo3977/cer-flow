import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { X, Plus, ArrowRight, Percent, DollarSign } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const roundToSwissCentime = (value: number): number => Math.ceil(value * 20) / 20;

interface AcompteExistant {
  id: string;
  numero_facture?: string;
  pourcentage_acompte: number;
  montant_ttc: number;
  statut: string;
  numero_acompte: number;
  montant_paye: number;
  montant_acompte_libre?: number | null;
}

interface AcompteModalProps {
  facture: {
    id: string;
    numero_facture?: string;
    client_id: string;
    montant_ht: number;
    montant_ttc: number;
    tva: number;
    devise: string;
    date_echeance: string;
    heures_travail?: number;
    tarif_horaire_travail?: number;
    distance_km?: number;
    frais_deplacement?: number;
    description_travaux?: string;
    conditions_paiement?: string;
    rabais_type?: string;
    rabais_valeur?: number;
    rabais_description?: string;
    taux_change?: number | null;
    clients?: { nom_entreprise: string } | null;
  };
  mode: 'acompte' | 'solde';
  onClose: () => void;
  onCreated: () => void;
}

export function AcompteModal({ facture, mode, onClose, onCreated }: AcompteModalProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [acomptesExistants, setAcomptesExistants] = useState<AcompteExistant[]>([]);
  const [saisieMode, setSaisieMode] = useState<'pourcentage' | 'montant'>('pourcentage');
  const [pourcentage, setPourcentage] = useState('50');
  const [montantLibre, setMontantLibre] = useState('');
  const [dateEcheance, setDateEcheance] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });

  useEffect(() => {
    loadAcomptes();
  }, [facture.id]);

  const loadAcomptes = async () => {
    try {
      const { data, error } = await supabase
        .from('factures')
        .select('id, numero_facture, pourcentage_acompte, montant_ttc, statut, numero_acompte, montant_paye, montant_acompte_libre')
        .eq('facture_parent_id', facture.id)
        .eq('est_acompte', true)
        .order('numero_acompte', { ascending: true });
      if (error) throw error;
      setAcomptesExistants((data || []) as AcompteExistant[]);
    } catch (error) {
      console.error('Erreur chargement acomptes:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalMontantUtilise = acomptesExistants.reduce((sum, a) => sum + a.montant_ttc, 0);
  const montantRestant = roundToSwissCentime(facture.montant_ttc - totalMontantUtilise);
  const pourcentageRestant = facture.montant_ttc > 0 ? Math.round((montantRestant / facture.montant_ttc) * 10000) / 100 : 0;
  const totalAcomptesPaye = acomptesExistants
    .filter(a => a.montant_paye >= a.montant_ttc)
    .reduce((sum, a) => sum + a.montant_ttc, 0);

  const montantAcompteFromPct = roundToSwissCentime(facture.montant_ttc * (parseFloat(pourcentage) || 0) / 100);
  const montantAcompteFromLibre = roundToSwissCentime(parseFloat(montantLibre) || 0);
  const montantAcompte = saisieMode === 'pourcentage' ? montantAcompteFromPct : montantAcompteFromLibre;
  const pourcentageCalcule = saisieMode === 'montant' && facture.montant_ttc > 0
    ? Math.round((montantAcompteFromLibre / facture.montant_ttc) * 10000) / 100
    : parseFloat(pourcentage) || 0;

  const montantSolde = roundToSwissCentime(facture.montant_ttc - totalAcomptesPaye);

  const generateNumero = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `FAC-${year}${month}-${random}`;
  };

  const copyLignesFromParent = async (newFactureId: string) => {
    const [lignesRes, optionsRes] = await Promise.all([
      supabase.from('lignes_travail_facture').select('*').eq('facture_id', facture.id).order('ordre'),
      supabase.from('lignes_options_facture').select('*').eq('facture_id', facture.id).order('ordre'),
    ]);

    if (lignesRes.data && lignesRes.data.length > 0) {
      await supabase.from('lignes_travail_facture').insert(
        lignesRes.data.map((l: any, i: number) => ({
          facture_id: newFactureId, type_travail: l.type_travail, designation: l.designation,
          quantite: l.quantite, prix_unitaire: l.prix_unitaire, montant: l.montant, ordre: i,
        }))
      );
    }
    if (optionsRes.data && optionsRes.data.length > 0) {
      await supabase.from('lignes_options_facture').insert(
        optionsRes.data.map((o: any, i: number) => ({
          facture_id: newFactureId, titre_option: o.titre_option, designation: o.designation,
          quantite: o.quantite, prix_unitaire: o.prix_unitaire, montant: o.montant, ordre: i,
        }))
      );
    }
  };

  const isValidAcompte = () => {
    if (saisieMode === 'pourcentage') {
      const pct = parseFloat(pourcentage);
      return pct > 0 && montantAcompte <= montantRestant + 0.05;
    } else {
      const m = parseFloat(montantLibre);
      return m > 0 && m <= montantRestant + 0.05;
    }
  };

  const handleCreateAcompte = async () => {
    if (!isValidAcompte()) {
      alert(`Le montant ne peut pas depasser ${montantRestant.toFixed(2)} CHF`);
      return;
    }
    setSaving(true);
    try {
      const nextNumero = acomptesExistants.length + 1;
      const montantHT = roundToSwissCentime(facture.montant_ht * (montantAcompte / facture.montant_ttc));
      const montantTTC = montantAcompte;

      const { data: newFacture, error } = await supabase.from('factures').insert({
        numero_facture: generateNumero(), client_id: facture.client_id,
        date_emission: new Date().toISOString().split('T')[0], date_echeance: dateEcheance,
        statut: 'brouillon', heures_travail: facture.heures_travail || 0,
        distance_km: facture.distance_km || 0, frais_deplacement: facture.frais_deplacement || 0,
        tarif_horaire_travail: facture.tarif_horaire_travail || 0,
        montant_ht: montantHT, tva: facture.tva, montant_ttc: montantTTC, montant_total: montantTTC,
        montant_paye: 0, description_travaux: facture.description_travaux || null,
        conditions_paiement: facture.conditions_paiement || null,
        devise: facture.devise || 'CHF', taux_change: facture.taux_change || null,
        rabais_type: facture.rabais_type || null, rabais_valeur: facture.rabais_valeur || 0,
        rabais_description: facture.rabais_description || null,
        est_acompte: true, facture_parent_id: facture.id,
        pourcentage_acompte: pourcentageCalcule, numero_acompte: nextNumero,
        est_facture_solde: false, created_by: user?.id || null,
        montant_acompte_libre: saisieMode === 'montant' ? montantTTC : null,
      }).select().single();
      if (error) throw error;

      await supabase.from('factures').update({ est_fractionnee: true }).eq('id', facture.id);

      await copyLignesFromParent(newFacture.id);

      await supabase.from('historique_factures').insert({
        facture_id: facture.id,
        action: 'creation_acompte',
        details: {
          acompte_id: newFacture.id,
          numero_facture: newFacture.numero_facture,
          numero_acompte: nextNumero,
          pourcentage: pourcentageCalcule,
          montant_ttc: montantTTC,
          mode_saisie: saisieMode,
        },
        created_by: user?.id || null,
      });

      onCreated();
    } catch (error) {
      console.error('Erreur creation acompte:', error);
      alert('Erreur lors de la creation de l\'acompte');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSolde = async () => {
    setSaving(true);
    try {
      const montantHTSolde = roundToSwissCentime(
        facture.montant_ht - acomptesExistants
          .filter(a => a.montant_paye >= a.montant_ttc)
          .reduce((sum, a) => sum + roundToSwissCentime(facture.montant_ht * (a.montant_ttc / facture.montant_ttc)), 0)
      );

      const { data: newFacture, error } = await supabase.from('factures').insert({
        numero_facture: generateNumero(), client_id: facture.client_id,
        date_emission: new Date().toISOString().split('T')[0], date_echeance: dateEcheance,
        statut: 'brouillon', heures_travail: facture.heures_travail || 0,
        distance_km: facture.distance_km || 0, frais_deplacement: facture.frais_deplacement || 0,
        tarif_horaire_travail: facture.tarif_horaire_travail || 0,
        montant_ht: montantHTSolde, tva: facture.tva, montant_ttc: montantSolde, montant_total: montantSolde,
        montant_paye: 0, description_travaux: facture.description_travaux || null,
        conditions_paiement: facture.conditions_paiement || null,
        devise: facture.devise || 'CHF', taux_change: facture.taux_change || null,
        rabais_type: facture.rabais_type || null, rabais_valeur: facture.rabais_valeur || 0,
        rabais_description: facture.rabais_description || null,
        est_acompte: false, facture_parent_id: facture.id,
        pourcentage_acompte: null, numero_acompte: null,
        est_facture_solde: true, created_by: user?.id || null,
      }).select().single();
      if (error) throw error;

      await copyLignesFromParent(newFacture.id);

      await supabase.from('historique_factures').insert({
        facture_id: facture.id,
        action: 'creation_solde',
        details: {
          solde_id: newFacture.id,
          numero_facture: newFacture.numero_facture,
          montant_ttc: montantSolde,
          acomptes_deduits: acomptesExistants
            .filter(a => a.montant_paye >= a.montant_ttc)
            .map(a => ({ numero_acompte: a.numero_acompte, montant_ttc: a.montant_ttc })),
        },
        created_by: user?.id || null,
      });

      onCreated();
    } catch (error) {
      console.error('Erreur creation facture solde:', error);
      alert('Erreur lors de la creation de la facture de solde');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-700 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-lg w-full">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {mode === 'acompte' ? 'Generer un acompte' : 'Generer la facture de solde'}
            </h2>
            <p className="text-sm text-gray-600 mt-1">{facture.numero_facture} - {facture.clients?.nom_entreprise}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Total facture de base</span>
              <span className="font-bold text-gray-900">{facture.montant_ttc.toFixed(2)} CHF</span>
            </div>
            {acomptesExistants.length > 0 && (
              <>
                <div className="border-t border-gray-200 pt-2 space-y-1">
                  {acomptesExistants.map((a) => (
                    <div key={a.id} className="flex justify-between text-sm">
                      <span className="text-gray-600">
                        Acompte n.{a.numero_acompte}
                        {a.montant_acompte_libre
                          ? ` (${a.montant_ttc.toFixed(2)} CHF)`
                          : ` (${a.pourcentage_acompte}%)`
                        }
                        {a.montant_paye >= a.montant_ttc
                          ? <span className="ml-1 text-green-600 font-medium">paye</span>
                          : <span className="ml-1 text-orange-600 font-medium">en attente</span>}
                      </span>
                      <span className="font-medium text-gray-700">{a.montant_ttc.toFixed(2)} CHF</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-sm border-t border-gray-200 pt-2">
                  <span className="text-gray-600">Reste a repartir</span>
                  <span className="font-bold text-orange-700">{montantRestant.toFixed(2)} CHF ({pourcentageRestant.toFixed(1)}%)</span>
                </div>
              </>
            )}
          </div>

          {mode === 'acompte' ? (
            <>
              <div>
                <div className="flex border border-gray-300 rounded-lg overflow-hidden mb-4">
                  <button
                    type="button"
                    onClick={() => setSaisieMode('pourcentage')}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium transition-colors ${saisieMode === 'pourcentage' ? 'bg-green-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
                  >
                    <Percent className="w-4 h-4" />
                    Pourcentage
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaisieMode('montant')}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium transition-colors ${saisieMode === 'montant' ? 'bg-green-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
                  >
                    <DollarSign className="w-4 h-4" />
                    Montant libre
                  </button>
                </div>

                {saisieMode === 'pourcentage' ? (
                  <>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Pourcentage de l'acompte</label>
                    <div className="flex gap-2 mb-3">
                      {[30, 50, 70].filter(v => roundToSwissCentime(facture.montant_ttc * v / 100) <= montantRestant + 0.05).map((val) => (
                        <button key={val} type="button" onClick={() => setPourcentage(val.toString())}
                          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${pourcentage === val.toString() ? 'bg-green-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                          {val}%
                        </button>
                      ))}
                      {pourcentageRestant > 0 && (
                        <button type="button" onClick={() => setPourcentage(pourcentageRestant.toFixed(1))}
                          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors bg-gray-100 text-gray-700 hover:bg-gray-200`}>
                          Reste ({pourcentageRestant.toFixed(1)}%)
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="number" min="1" max={pourcentageRestant} step="0.1" value={pourcentage}
                        onChange={(e) => setPourcentage(e.target.value)}
                        className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm" />
                      <span className="text-sm text-gray-600">% (max {pourcentageRestant.toFixed(1)}%)</span>
                    </div>
                  </>
                ) : (
                  <>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Montant de l'acompte (CHF)</label>
                    <div className="flex gap-2 mb-3">
                      {[
                        { label: '1/3', value: roundToSwissCentime(facture.montant_ttc / 3) },
                        { label: '1/2', value: roundToSwissCentime(facture.montant_ttc / 2) },
                        { label: 'Reste', value: montantRestant },
                      ].filter(v => v.value <= montantRestant + 0.05 && v.value > 0).map((btn) => (
                        <button key={btn.label} type="button" onClick={() => setMontantLibre(btn.value.toFixed(2))}
                          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${montantLibre === btn.value.toFixed(2) ? 'bg-green-700 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                          {btn.label} ({btn.value.toFixed(0)})
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="number" min="0.05" max={montantRestant} step="0.05" value={montantLibre}
                        onChange={(e) => setMontantLibre(e.target.value)}
                        className="w-36 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                        placeholder="0.00" />
                      <span className="text-sm text-gray-600">CHF (max {montantRestant.toFixed(2)})</span>
                    </div>
                    {montantAcompteFromLibre > 0 && (
                      <p className="text-xs text-gray-500 mt-1">= {pourcentageCalcule.toFixed(1)}% du total</p>
                    )}
                  </>
                )}
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Date d'echeance</label>
                <input type="date" value={dateEcheance} onChange={(e) => setDateEcheance(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm" />
              </div>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="text-green-800 font-semibold">Montant de l'acompte</span>
                  <span className="text-2xl font-bold text-green-700">{montantAcompte.toFixed(2)} CHF</span>
                </div>
                <p className="text-xs text-green-600 mt-1">
                  {saisieMode === 'pourcentage'
                    ? `${pourcentage}% de ${facture.montant_ttc.toFixed(2)} CHF TTC`
                    : `${pourcentageCalcule.toFixed(1)}% de ${facture.montant_ttc.toFixed(2)} CHF TTC`
                  }
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Date d'echeance</label>
                <input type="date" value={dateEcheance} onChange={(e) => setDateEcheance(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm" />
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
                {acomptesExistants.filter(a => a.montant_paye >= a.montant_ttc).map((a) => (
                  <div key={a.id} className="flex justify-between text-sm">
                    <span className="text-amber-800">Deduction acompte n.{a.numero_acompte} ({a.numero_facture})</span>
                    <span className="text-amber-800 font-medium">-{a.montant_ttc.toFixed(2)} CHF</span>
                  </div>
                ))}
                <div className="flex justify-between items-center border-t border-amber-300 pt-2">
                  <span className="text-amber-900 font-semibold">Solde a facturer</span>
                  <span className="text-2xl font-bold text-amber-700">{montantSolde.toFixed(2)} CHF</span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Annuler</button>
          <button onClick={mode === 'acompte' ? handleCreateAcompte : handleCreateSolde}
            disabled={saving || (mode === 'acompte' && !isValidAcompte())}
            className="flex items-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {mode === 'acompte' ? <Plus className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            {saving ? 'Creation...' : mode === 'acompte' ? 'Creer l\'acompte' : 'Creer la facture de solde'}
          </button>
        </div>
      </div>
    </div>
  );
}
