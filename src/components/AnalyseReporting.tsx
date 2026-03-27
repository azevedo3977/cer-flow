import { useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  CreditCard,
  Users,
  RefreshCw,
  Loader2,
  Calendar,
  FileSpreadsheet,
} from 'lucide-react';
import { useReportingData, type PeriodFilter } from '../hooks/useReportingData';
import { ReportingKPIs } from './reporting/ReportingKPIs';
import { ReportingCharts } from './reporting/ReportingCharts';
import { ReportingProjections } from './reporting/ReportingProjections';
import { ReportingFinancial } from './reporting/ReportingFinancial';
import { ReportingClients } from './reporting/ReportingClients';
import { ReportingExport } from './reporting/ReportingExport';
import { ExportComptable } from './reporting/ExportComptable';

type TabId = 'overview' | 'evolution' | 'projections' | 'financial' | 'clients';

const TABS: { id: TabId; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Vue d\'ensemble', icon: BarChart3 },
  { id: 'evolution', label: 'Evolution CA', icon: TrendingUp },
  { id: 'projections', label: 'Projections', icon: TrendingUp },
  { id: 'financial', label: 'Sante financiere', icon: CreditCard },
  { id: 'clients', label: 'Clients', icon: Users },
];

const PERIODS: { value: PeriodFilter; label: string }[] = [
  { value: 'mois', label: 'Ce mois' },
  { value: 'trimestre', label: 'Trimestre' },
  { value: 'semestre', label: 'Semestre' },
  { value: 'annee', label: 'Annee' },
  { value: '12mois', label: '12 mois' },
];

export function AnalyseReporting() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [period, setPeriod] = useState<PeriodFilter>('12mois');
  const [showExportComptable, setShowExportComptable] = useState(false);
  const { kpis, monthlyData, leadsPipeline, topClients, projections, loading, refresh } = useReportingData(period);

  if (loading || !kpis || !leadsPipeline) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Chargement des donnees...</p>
          <p className="text-gray-400 text-sm mt-1">Analyse en cours</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">Analyse & Reporting</h1>
          <p className="text-sm text-gray-500 mt-1">Pilotage d'entreprise et indicateurs de performance</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 bg-white rounded-xl border border-gray-200 p-1 shadow-sm">
            <Calendar className="w-4 h-4 text-gray-400 ml-2" />
            {PERIODS.map(p => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  period === p.value
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={refresh}
            disabled={loading}
            className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors shadow-sm"
            title="Rafraichir"
          >
            <RefreshCw className={`w-4 h-4 text-gray-600 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowExportComptable(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white text-teal-700 border border-teal-300 rounded-xl hover:bg-teal-50 transition-colors text-sm font-medium shadow-sm"
            title="Export comptable personnalise"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export comptable
          </button>
          <ReportingExport containerId="reporting-content" kpis={kpis} monthlyData={monthlyData} topClients={topClients} />
        </div>
      </div>

      <div className="flex items-center gap-1 bg-white rounded-xl border border-gray-200 p-1 shadow-sm overflow-x-auto">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div id="reporting-content">
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <ReportingKPIs kpis={kpis} />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-6 py-4 border-b border-gray-100">
                  <h3 className="text-base font-bold text-gray-900">Evolution du CA</h3>
                </div>
                <div className="p-4">
                  <div className="space-y-3">
                    {monthlyData.slice(-6).map((m, idx) => {
                      const maxCA = Math.max(...monthlyData.map(d => d.caFacture), 1);
                      const pct = (m.caFacture / maxCA) * 100;
                      const prevMonth = idx > 0 ? monthlyData.slice(-6)[idx - 1] : null;
                      const growth = prevMonth && prevMonth.caFacture > 0
                        ? ((m.caFacture - prevMonth.caFacture) / prevMonth.caFacture * 100)
                        : null;
                      return (
                        <div key={m.mois} className="flex items-center gap-3">
                          <span className="text-xs font-medium text-gray-500 w-16 text-right">{m.label}</span>
                          <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-700"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-gray-900 w-24 text-right">
                            {m.caFacture.toLocaleString('fr-CH')} CHF
                          </span>
                          {growth !== null && (
                            <span className={`text-xs font-semibold w-14 text-right ${growth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {growth >= 0 ? '+' : ''}{growth.toFixed(0)}%
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="bg-gradient-to-r from-blue-50 to-cyan-50 px-6 py-4 border-b border-gray-100">
                  <h3 className="text-base font-bold text-gray-900">Top 5 clients</h3>
                </div>
                <div className="p-4">
                  <div className="space-y-3">
                    {topClients.slice(0, 5).map((client, idx) => {
                      const maxCA = topClients[0]?.caTotal || 1;
                      const pct = (client.caTotal / maxCA) * 100;
                      return (
                        <div key={client.id} className="flex items-center gap-3">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 ${
                            idx === 0 ? 'bg-emerald-500' : idx === 1 ? 'bg-teal-500' : idx === 2 ? 'bg-cyan-500' : 'bg-gray-400'
                          }`}>
                            {idx + 1}
                          </div>
                          <span className="text-xs font-medium text-gray-700 w-28 truncate">{client.nom}</span>
                          <div className="flex-1 h-5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full transition-all duration-700"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-gray-900 w-24 text-right">
                            {client.caTotal.toLocaleString('fr-CH')} CHF
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'evolution' && <ReportingCharts monthlyData={monthlyData} />}

        {activeTab === 'projections' && (
          <ReportingProjections
            projections={projections}
            leadsPipeline={leadsPipeline}
            monthlyData={monthlyData}
            revenuRecurrent={kpis.revenuRecurrentMensuel}
          />
        )}

        {activeTab === 'financial' && <ReportingFinancial kpis={kpis} monthlyData={monthlyData} />}

        {activeTab === 'clients' && <ReportingClients topClients={topClients} kpis={kpis} />}
      </div>

      <ExportComptable open={showExportComptable} onClose={() => setShowExportComptable(false)} />
    </div>
  );
}
