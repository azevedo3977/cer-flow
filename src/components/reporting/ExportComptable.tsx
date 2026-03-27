import { useState } from 'react';
import { X, FileSpreadsheet, Check, CheckSquare, Square, Loader2, Download } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface ExportComptableProps {
  open: boolean;
  onClose: () => void;
}

interface FieldDef {
  key: string;
  label: string;
  defaultChecked: boolean;
}

const FACTURE_FIELDS: FieldDef[] = [
  { key: 'numero_facture', label: 'Numero de facture', defaultChecked: true },
  { key: 'date_emission', label: 'Date emission', defaultChecked: true },
  { key: 'date_echeance', label: 'Date echeance', defaultChecked: false },
  { key: 'date_paiement', label: 'Date paiement', defaultChecked: false },
  { key: 'client', label: 'Client', defaultChecked: true },
  { key: 'description_travaux', label: 'Description travaux', defaultChecked: false },
  { key: 'montant_ht', label: 'Montant HT', defaultChecked: true },
  { key: 'tva', label: 'Taux TVA (%)', defaultChecked: true },
  { key: 'montant_ttc', label: 'Montant TTC', defaultChecked: true },
  { key: 'montant_total', label: 'Montant total', defaultChecked: false },
  { key: 'montant_paye', label: 'Montant paye', defaultChecked: true },
  { key: 'reste_du', label: 'Reste du', defaultChecked: true },
  { key: 'statut', label: 'Statut', defaultChecked: true },
  { key: 'type_facture', label: 'Type (acompte/solde/normale)', defaultChecked: false },
  { key: 'heures_travail', label: 'Heures travail', defaultChecked: false },
  { key: 'tarif_horaire', label: 'Tarif horaire', defaultChecked: false },
  { key: 'distance_km', label: 'Distance (km)', defaultChecked: false },
  { key: 'frais_deplacement', label: 'Frais deplacement', defaultChecked: false },
  { key: 'devise', label: 'Devise', defaultChecked: false },
  { key: 'source_type', label: 'Source', defaultChecked: false },
  { key: 'notes', label: 'Notes', defaultChecked: false },
];

const ACHAT_FIELDS: FieldDef[] = [
  { key: 'date_achat', label: 'Date achat', defaultChecked: true },
  { key: 'fournisseur', label: 'Fournisseur', defaultChecked: true },
  { key: 'designation', label: 'Designation', defaultChecked: true },
  { key: 'reference', label: 'Reference', defaultChecked: true },
  { key: 'categorie', label: 'Categorie', defaultChecked: true },
  { key: 'quantite', label: 'Quantite', defaultChecked: true },
  { key: 'prix_unitaire', label: 'Prix unitaire', defaultChecked: true },
  { key: 'montant_total', label: 'Montant total', defaultChecked: true },
  { key: 'numero_facture_fournisseur', label: 'No facture fournisseur', defaultChecked: true },
  { key: 'notes', label: 'Notes', defaultChecked: false },
];

function getDefaultChecked(fields: FieldDef[]): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  fields.forEach(f => { result[f.key] = f.defaultChecked; });
  return result;
}

function escapeCSV(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ExportComptable({ open, onClose }: ExportComptableProps) {
  const currentYear = new Date().getFullYear();
  const [dateDebut, setDateDebut] = useState(`${currentYear}-01-01`);
  const [dateFin, setDateFin] = useState(new Date().toISOString().split('T')[0]);
  const [includeFactures, setIncludeFactures] = useState(true);
  const [includeAchats, setIncludeAchats] = useState(true);
  const [includeResume, setIncludeResume] = useState(true);
  const [factureFields, setFactureFields] = useState<Record<string, boolean>>(getDefaultChecked(FACTURE_FIELDS));
  const [achatFields, setAchatFields] = useState<Record<string, boolean>>(getDefaultChecked(ACHAT_FIELDS));
  const [exporting, setExporting] = useState(false);

  if (!open) return null;

  const toggleFactureField = (key: string) => {
    setFactureFields(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAchatField = (key: string) => {
    setAchatFields(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const selectAllFactures = () => {
    const allChecked = FACTURE_FIELDS.every(f => factureFields[f.key]);
    const newState: Record<string, boolean> = {};
    FACTURE_FIELDS.forEach(f => { newState[f.key] = !allChecked; });
    setFactureFields(newState);
  };

  const selectAllAchats = () => {
    const allChecked = ACHAT_FIELDS.every(f => achatFields[f.key]);
    const newState: Record<string, boolean> = {};
    ACHAT_FIELDS.forEach(f => { newState[f.key] = !allChecked; });
    setAchatFields(newState);
  };

  const getFactureType = (f: Record<string, unknown>): string => {
    if (f.est_acompte) return 'Acompte';
    if (f.est_facture_solde) return 'Solde';
    return 'Normale';
  };

  const getFactureValue = (facture: Record<string, unknown>, key: string): string | number => {
    switch (key) {
      case 'numero_facture': return facture.numero_facture as string || '';
      case 'date_emission': return facture.date_emission as string || '';
      case 'date_echeance': return facture.date_echeance as string || '';
      case 'date_paiement': return facture.date_paiement as string || '';
      case 'client': {
        const client = facture.clients as Record<string, unknown> | null;
        return client?.nom_entreprise as string || '';
      }
      case 'description_travaux': return facture.description_travaux as string || '';
      case 'montant_ht': return Number(facture.montant_ht || 0).toFixed(2);
      case 'tva': return Number(facture.tva || 0).toFixed(1);
      case 'montant_ttc': return Number(facture.montant_ttc || 0).toFixed(2);
      case 'montant_total': return Number(facture.montant_total || 0).toFixed(2);
      case 'montant_paye': return Number(facture.montant_paye || 0).toFixed(2);
      case 'reste_du': return (Number(facture.montant_total || 0) - Number(facture.montant_paye || 0)).toFixed(2);
      case 'statut': return facture.statut as string || '';
      case 'type_facture': return getFactureType(facture);
      case 'heures_travail': return facture.heures_travail ? Number(facture.heures_travail).toFixed(1) : '';
      case 'tarif_horaire': return facture.tarif_horaire_travail ? Number(facture.tarif_horaire_travail).toFixed(2) : '';
      case 'distance_km': return facture.distance_km ? Number(facture.distance_km).toFixed(1) : '';
      case 'frais_deplacement': return facture.frais_deplacement ? Number(facture.frais_deplacement).toFixed(2) : '';
      case 'devise': return facture.devise as string || 'CHF';
      case 'source_type': return facture.source_type as string || 'manuel';
      case 'notes': return facture.notes as string || '';
      default: return '';
    }
  };

  const getAchatValue = (achat: Record<string, unknown>, key: string): string | number => {
    switch (key) {
      case 'date_achat': return achat.date_achat as string || '';
      case 'fournisseur': return achat.fournisseur as string || '';
      case 'designation': return achat.designation as string || '';
      case 'reference': return achat.reference as string || '';
      case 'categorie': return achat.categorie as string || '';
      case 'quantite': return Number(achat.quantite || 0);
      case 'prix_unitaire': return Number(achat.prix_unitaire || 0).toFixed(2);
      case 'montant_total': return Number(achat.montant_total || 0).toFixed(2);
      case 'numero_facture_fournisseur': return achat.numero_facture_fournisseur as string || '';
      case 'notes': return achat.notes as string || '';
      default: return '';
    }
  };

  const handleExport = async () => {
    if (!includeFactures && !includeAchats) return;
    setExporting(true);

    try {
      const lines: string[] = [];
      let totalFacture = 0;
      let totalEncaisse = 0;
      let totalAchats = 0;

      if (includeFactures) {
        const selectedFields = FACTURE_FIELDS.filter(f => factureFields[f.key]);
        if (selectedFields.length > 0) {
          const { data: factures } = await supabase
            .from('factures')
            .select('*, clients(nom_entreprise)')
            .gte('date_emission', dateDebut)
            .lte('date_emission', dateFin)
            .eq('archive', false)
            .order('date_emission', { ascending: true });

          lines.push('=== FACTURES ===');
          lines.push(selectedFields.map(f => escapeCSV(f.label)).join(';'));

          (factures || []).forEach((f: Record<string, unknown>) => {
            const row = selectedFields.map(field => escapeCSV(getFactureValue(f, field.key)));
            lines.push(row.join(';'));
            totalFacture += Number(f.montant_total || 0);
            totalEncaisse += Number(f.montant_paye || 0);
          });

          lines.push('');
        }
      }

      if (includeAchats) {
        const selectedFields = ACHAT_FIELDS.filter(f => achatFields[f.key]);
        if (selectedFields.length > 0) {
          const { data: achats } = await supabase
            .from('achats_materiel')
            .select('*')
            .gte('date_achat', dateDebut)
            .lte('date_achat', dateFin)
            .order('date_achat', { ascending: true });

          lines.push('=== ACHATS MATERIEL ===');
          lines.push(selectedFields.map(f => escapeCSV(f.label)).join(';'));

          (achats || []).forEach((a: Record<string, unknown>) => {
            const row = selectedFields.map(field => escapeCSV(getAchatValue(a, field.key)));
            lines.push(row.join(';'));
            totalAchats += Number(a.montant_total || 0);
          });

          lines.push('');
        }
      }

      if (includeResume) {
        lines.push('=== RESUME ===');
        lines.push('Indicateur;Montant');
        lines.push(`Total facture (TTC);${totalFacture.toFixed(2)}`);
        lines.push(`Total encaisse;${totalEncaisse.toFixed(2)}`);
        lines.push(`Total achats materiel;${totalAchats.toFixed(2)}`);
        lines.push(`Benefice (encaisse - achats);${(totalEncaisse - totalAchats).toFixed(2)}`);
      }

      const csvContent = lines.join('\n');
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `export-comptable-certec-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onClose();
    } catch (error) {
      console.error('Erreur export comptable:', error);
    } finally {
      setExporting(false);
    }
  };

  const allFacturesChecked = FACTURE_FIELDS.every(f => factureFields[f.key]);
  const allAchatsChecked = ACHAT_FIELDS.every(f => achatFields[f.key]);
  const hasSelection = (includeFactures && FACTURE_FIELDS.some(f => factureFields[f.key]))
    || (includeAchats && ACHAT_FIELDS.some(f => achatFields[f.key]));

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Export comptable</h2>
              <p className="text-xs text-gray-500">Choisissez les champs a exporter</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Date debut</label>
              <input
                type="date"
                value={dateDebut}
                onChange={e => setDateDebut(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Date fin</label>
              <input
                type="date"
                value={dateFin}
                onChange={e => setDateFin(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeFactures}
                onChange={() => setIncludeFactures(!includeFactures)}
                className="sr-only"
              />
              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${includeFactures ? 'bg-emerald-600 border-emerald-600' : 'border-gray-300'}`}>
                {includeFactures && <Check className="w-3.5 h-3.5 text-white" />}
              </div>
              <span className="text-sm font-medium text-gray-700">Inclure les factures</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeAchats}
                onChange={() => setIncludeAchats(!includeAchats)}
                className="sr-only"
              />
              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${includeAchats ? 'bg-emerald-600 border-emerald-600' : 'border-gray-300'}`}>
                {includeAchats && <Check className="w-3.5 h-3.5 text-white" />}
              </div>
              <span className="text-sm font-medium text-gray-700">Inclure les achats</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeResume}
                onChange={() => setIncludeResume(!includeResume)}
                className="sr-only"
              />
              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${includeResume ? 'bg-emerald-600 border-emerald-600' : 'border-gray-300'}`}>
                {includeResume && <Check className="w-3.5 h-3.5 text-white" />}
              </div>
              <span className="text-sm font-medium text-gray-700">Resume benefice</span>
            </label>
          </div>

          {includeFactures && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-800">Champs factures</h3>
                <button
                  onClick={selectAllFactures}
                  className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:text-emerald-700 transition-colors"
                >
                  {allFacturesChecked ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                  {allFacturesChecked ? 'Tout deselectionner' : 'Tout selectionner'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {FACTURE_FIELDS.map(field => (
                  <button
                    key={field.key}
                    onClick={() => toggleFactureField(field.key)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left ${
                      factureFields[field.key]
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-gray-50 text-gray-500 border border-transparent hover:border-gray-200'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center ${
                      factureFields[field.key] ? 'bg-emerald-600 border-emerald-600' : 'border-gray-300'
                    }`}>
                      {factureFields[field.key] && <Check className="w-3 h-3 text-white" />}
                    </div>
                    {field.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {includeAchats && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-800">Champs achats materiel</h3>
                <button
                  onClick={selectAllAchats}
                  className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:text-emerald-700 transition-colors"
                >
                  {allAchatsChecked ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                  {allAchatsChecked ? 'Tout deselectionner' : 'Tout selectionner'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {ACHAT_FIELDS.map(field => (
                  <button
                    key={field.key}
                    onClick={() => toggleAchatField(field.key)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left ${
                      achatFields[field.key]
                        ? 'bg-teal-50 text-teal-800 border border-teal-200'
                        : 'bg-gray-50 text-gray-500 border border-transparent hover:border-gray-200'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center ${
                      achatFields[field.key] ? 'bg-teal-600 border-teal-600' : 'border-gray-300'
                    }`}>
                      {achatFields[field.key] && <Check className="w-3 h-3 text-white" />}
                    </div>
                    {field.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
          <p className="text-xs text-gray-400">
            Periode: {new Date(dateDebut).toLocaleDateString('fr-CH')} - {new Date(dateFin).toLocaleDateString('fr-CH')}
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
            >
              Annuler
            </button>
            <button
              onClick={handleExport}
              disabled={exporting || !hasSelection}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 text-white rounded-xl text-sm font-medium hover:from-teal-700 hover:to-emerald-700 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {exporting ? 'Export en cours...' : 'Exporter CSV'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
