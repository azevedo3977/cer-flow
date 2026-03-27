import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface KpiData {
  caTotal: number;
  caTotalHT: number;
  montantEncaisse: number;
  montantEnAttente: number;
  nbFactures: number;
  nbFacturesPayees: number;
  nbFacturesEnvoyees: number;
  nbFacturesBrouillon: number;
  nbFacturesEnRetard: number;
  nbRapports: number;
  nbRapportsType: { rapport: number; devis: number };
  montantRapports: number;
  nbDevis: number;
  nbDevisAcceptes: number;
  nbDevisEnAttente: number;
  nbDevisRefuses: number;
  montantDevisTotal: number;
  tauxConversionDevis: number;
  nbClients: number;
  nbLeads: number;
  nbLeadsConvertis: number;
  revenuRecurrentMensuel: number;
  nbAbonnementsActifs: number;
  totalAchats: number;
  nbAchats: number;
}

export interface MonthlyData {
  mois: string;
  label: string;
  caFacture: number;
  caEncaisse: number;
  nbFactures: number;
  nbRapports: number;
  heuresTravaillees: number;
  montantRapports: number;
  achats: number;
}

export interface LeadsPipeline {
  nouveau: number;
  contacte: number;
  qualifie: number;
  proposition: number;
  converti: number;
  perdu: number;
}

export interface TopClient {
  id: string;
  nom: string;
  caTotal: number;
  nbFactures: number;
  nbRapports: number;
}

export interface ProjectionData {
  mois: string;
  label: string;
  projection: number;
  projectionBasse: number;
  projectionHaute: number;
}

export type PeriodFilter = 'mois' | 'trimestre' | 'semestre' | 'annee' | '12mois';

function getDateRange(period: PeriodFilter): { start: Date; end: Date } {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  let start: Date;

  switch (period) {
    case 'mois':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'trimestre':
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      break;
    case 'semestre':
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      break;
    case 'annee':
      start = new Date(now.getFullYear(), 0, 1);
      break;
    case '12mois':
    default:
      start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      break;
  }

  return { start, end };
}

function getMonthLabel(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('fr-CH', { month: 'short', year: '2-digit' });
}

export function useReportingData(period: PeriodFilter = '12mois') {
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [leadsPipeline, setLeadsPipeline] = useState<LeadsPipeline | null>(null);
  const [topClients, setTopClients] = useState<TopClient[]>([]);
  const [projections, setProjections] = useState<ProjectionData[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { start, end } = getDateRange(period);
      const startStr = start.toISOString().split('T')[0];
      const endStr = end.toISOString().split('T')[0];

      const [
        facturesRes,
        rapportsRes,
        devisRes,
        clientsRes,
        leadsRes,
        abonnementsRes,
        achatsRes,
      ] = await Promise.all([
        supabase.from('factures').select('*').gte('date_emission', startStr).lte('date_emission', endStr),
        supabase.from('rapports_travail').select('*').gte('date_intervention', start.toISOString()).lte('date_intervention', end.toISOString()),
        supabase.from('devis').select('*'),
        supabase.from('clients').select('id, nom_entreprise'),
        supabase.from('leads').select('*'),
        supabase.from('abonnements').select('*').eq('statut', 'actif'),
        supabase.from('achats_materiel').select('*').gte('date_achat', startStr).lte('date_achat', endStr),
      ]);

      const factures = facturesRes.data || [];
      const rapports = rapportsRes.data || [];
      const devis = devisRes.data || [];
      const clients = clientsRes.data || [];
      const leads = leadsRes.data || [];
      const abonnements = abonnementsRes.data || [];
      const achats = achatsRes.data || [];

      const allFacturesRes = await supabase.from('factures').select('id, client_id, montant_total, montant_paye, date_emission, statut');
      const allFactures = allFacturesRes.data || [];

      const allRapportsRes = await supabase.from('rapports_travail').select('id, client_id, montant_total, date_intervention, type');
      const allRapports = allRapportsRes.data || [];

      const caTotal = factures.reduce((s, f) => s + Number(f.montant_total || 0), 0);
      const caTotalHT = factures.reduce((s, f) => s + Number(f.montant_ht || 0), 0);
      const montantEncaisse = factures.reduce((s, f) => s + Number(f.montant_paye || 0), 0);
      const montantEnAttente = factures
        .filter(f => f.statut !== 'payee' && f.statut !== 'brouillon')
        .reduce((s, f) => s + Number(f.montant_total || 0) - Number(f.montant_paye || 0), 0);

      const nbFacturesPayees = factures.filter(f => f.statut === 'payee').length;
      const nbFacturesEnvoyees = factures.filter(f => f.statut === 'envoyee').length;
      const nbFacturesBrouillon = factures.filter(f => f.statut === 'brouillon').length;
      const nbFacturesEnRetard = factures.filter(f => f.statut === 'en_retard').length;

      const rapportsTypeRapport = rapports.filter(r => r.type === 'rapport').length;
      const rapportsTypeDevis = rapports.filter(r => r.type === 'devis').length;
      const montantRapports = rapports.reduce((s, r) => s + Number(r.montant_total || 0), 0);

      const nbDevisAcceptes = devis.filter(d => d.statut === 'accepte').length;
      const nbDevisEnAttente = devis.filter(d => d.statut === 'envoye' || d.statut === 'brouillon').length;
      const nbDevisRefuses = devis.filter(d => d.statut === 'refuse').length;
      const montantDevisTotal = devis.reduce((s, d) => s + Number(d.montant_ttc || 0), 0);
      const tauxConversion = devis.length > 0 ? (nbDevisAcceptes / devis.length) * 100 : 0;

      const revenuRecurrent = abonnements.reduce((s, a) => s + Number(a.montant_mensuel || 0), 0);
      const totalAchats = achats.reduce((s, a) => s + Number(a.montant_total || 0), 0);
      const nbLeadsConvertis = leads.filter(l => l.converti_client_id !== null).length;

      setKpis({
        caTotal,
        caTotalHT,
        montantEncaisse,
        montantEnAttente,
        nbFactures: factures.length,
        nbFacturesPayees,
        nbFacturesEnvoyees,
        nbFacturesBrouillon,
        nbFacturesEnRetard,
        nbRapports: rapports.length,
        nbRapportsType: { rapport: rapportsTypeRapport, devis: rapportsTypeDevis },
        montantRapports,
        nbDevis: devis.length,
        nbDevisAcceptes,
        nbDevisEnAttente,
        nbDevisRefuses,
        montantDevisTotal,
        tauxConversionDevis: tauxConversion,
        nbClients: clients.length,
        nbLeads: leads.length,
        nbLeadsConvertis,
        revenuRecurrentMensuel: revenuRecurrent,
        nbAbonnementsActifs: abonnements.length,
        totalAchats,
        nbAchats: achats.length,
      });

      const monthMap = new Map<string, MonthlyData>();
      const monthCount = period === 'mois' ? 1 : period === 'trimestre' ? 3 : period === 'semestre' ? 6 : 12;
      const now = new Date();
      for (let i = monthCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthMap.set(key, {
          mois: key,
          label: getMonthLabel(d.toISOString()),
          caFacture: 0,
          caEncaisse: 0,
          nbFactures: 0,
          nbRapports: 0,
          heuresTravaillees: 0,
          montantRapports: 0,
          achats: 0,
        });
      }

      factures.forEach(f => {
        const d = new Date(f.date_emission);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const entry = monthMap.get(key);
        if (entry) {
          entry.caFacture += Number(f.montant_total || 0);
          entry.caEncaisse += Number(f.montant_paye || 0);
          entry.nbFactures += 1;
        }
      });

      rapports.forEach(r => {
        const d = new Date(r.date_intervention);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const entry = monthMap.get(key);
        if (entry) {
          entry.nbRapports += 1;
          entry.heuresTravaillees += Number(r.heures_travail || 0);
          entry.montantRapports += Number(r.montant_total || 0);
        }
      });

      achats.forEach(a => {
        const d = new Date(a.date_achat);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const entry = monthMap.get(key);
        if (entry) {
          entry.achats += Number(a.montant_total || 0);
        }
      });

      const monthly = Array.from(monthMap.values()).sort((a, b) => a.mois.localeCompare(b.mois));
      setMonthlyData(monthly);

      const pipelineData: LeadsPipeline = {
        nouveau: leads.filter(l => l.statut === 'nouveau').length,
        contacte: leads.filter(l => l.statut === 'contacte').length,
        qualifie: leads.filter(l => l.statut === 'qualifie').length,
        proposition: leads.filter(l => l.statut === 'proposition').length,
        converti: leads.filter(l => l.statut === 'converti' || l.converti_client_id !== null).length,
        perdu: leads.filter(l => l.statut === 'perdu').length,
      };
      setLeadsPipeline(pipelineData);

      const clientCAMap = new Map<string, { ca: number; nbF: number; nbR: number }>();
      allFactures.forEach(f => {
        if (!f.client_id) return;
        const existing = clientCAMap.get(f.client_id) || { ca: 0, nbF: 0, nbR: 0 };
        existing.ca += Number(f.montant_total || 0);
        existing.nbF += 1;
        clientCAMap.set(f.client_id, existing);
      });
      allRapports.forEach(r => {
        if (!r.client_id) return;
        const existing = clientCAMap.get(r.client_id) || { ca: 0, nbF: 0, nbR: 0 };
        existing.nbR += 1;
        clientCAMap.set(r.client_id, existing);
      });

      const topClientsList: TopClient[] = Array.from(clientCAMap.entries())
        .map(([id, data]) => ({
          id,
          nom: clients.find(c => c.id === id)?.nom_entreprise || 'Client inconnu',
          caTotal: data.ca,
          nbFactures: data.nbF,
          nbRapports: data.nbR,
        }))
        .sort((a, b) => b.caTotal - a.caTotal)
        .slice(0, 10);
      setTopClients(topClientsList);

      const recentMonths = monthly.slice(-3);
      const avgCA = recentMonths.length > 0
        ? recentMonths.reduce((s, m) => s + m.caFacture, 0) / recentMonths.length
        : 0;
      const growth = recentMonths.length >= 2 && recentMonths[0].caFacture > 0
        ? (recentMonths[recentMonths.length - 1].caFacture - recentMonths[0].caFacture) / recentMonths[0].caFacture
        : 0;

      const projData: ProjectionData[] = [];
      for (let i = 1; i <= 6; i++) {
        const futureDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const projected = avgCA * (1 + growth * 0.3 * i / 6) + revenuRecurrent;
        projData.push({
          mois: `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(2, '0')}`,
          label: getMonthLabel(futureDate.toISOString()),
          projection: Math.round(projected),
          projectionBasse: Math.round(projected * 0.75),
          projectionHaute: Math.round(projected * 1.25),
        });
      }
      setProjections(projData);

    } catch (error) {
      console.error('Erreur chargement reporting:', error);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    kpis,
    monthlyData,
    leadsPipeline,
    topClients,
    projections,
    loading,
    refresh: loadData,
  };
}
