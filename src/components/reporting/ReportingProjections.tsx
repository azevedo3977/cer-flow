import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { TrendingUp, Target, ArrowRight } from 'lucide-react';
import { formatCurrency } from '../../lib/currency';
import type { LeadsPipeline, ProjectionData, MonthlyData } from '../../hooks/useReportingData';

interface ReportingProjectionsProps {
  projections: ProjectionData[];
  leadsPipeline: LeadsPipeline;
  monthlyData: MonthlyData[];
  revenuRecurrent: number;
}

const PIPELINE_STAGES = [
  { key: 'nouveau', label: 'Nouveaux', color: '#6366f1' },
  { key: 'contacte', label: 'Contactes', color: '#3b82f6' },
  { key: 'qualifie', label: 'Qualifies', color: '#0ea5e9' },
  { key: 'proposition', label: 'Proposition', color: '#14b8a6' },
  { key: 'converti', label: 'Convertis', color: '#22c55e' },
  { key: 'perdu', label: 'Perdus', color: '#ef4444' },
] as const;

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl shadow-xl border border-gray-200 p-4 min-w-[200px]">
      <p className="text-sm font-bold text-gray-900 mb-2 border-b border-gray-100 pb-2">{label}</p>
      {payload.map((entry: any, idx: number) => (
        <div key={idx} className="flex justify-between items-center gap-4 py-1">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-xs text-gray-600">{entry.name}</span>
          </div>
          <span className="text-xs font-semibold text-gray-900">
            {typeof entry.value === 'number' ? `${entry.value.toLocaleString('fr-CH')} CHF` : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ReportingProjections({ projections, leadsPipeline, monthlyData, revenuRecurrent }: ReportingProjectionsProps) {
  const pipelineData = PIPELINE_STAGES.map(stage => ({
    name: stage.label,
    value: leadsPipeline[stage.key as keyof LeadsPipeline],
    color: stage.color,
  }));

  const totalLeads = Object.values(leadsPipeline).reduce((s, v) => s + v, 0);
  const tauxConversion = totalLeads > 0 ? ((leadsPipeline.converti / totalLeads) * 100).toFixed(0) : '0';

  const combinedData = [
    ...monthlyData.map(m => ({
      label: m.label,
      ca: m.caFacture,
      type: 'reel',
    })),
    ...projections.map(p => ({
      label: p.label,
      projection: p.projection,
      projectionBasse: p.projectionBasse,
      projectionHaute: p.projectionHaute,
      type: 'projection',
    })),
  ];

  const recentMonths = monthlyData.slice(-3);
  const avgCA = recentMonths.length > 0
    ? recentMonths.reduce((s, m) => s + m.caFacture, 0) / recentMonths.length
    : 0;

  const projCA3Mois = projections.slice(0, 3).reduce((s, p) => s + p.projection, 0);
  const projCA6Mois = projections.reduce((s, p) => s + p.projection, 0);
  const revenuAnnuel = revenuRecurrent * 12;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-5 text-white shadow-lg">
          <p className="text-xs font-medium text-emerald-100 uppercase tracking-wider">CA moyen / mois</p>
          <p className="text-2xl font-bold mt-1">{formatCurrency(avgCA)}</p>
          <p className="text-xs text-emerald-200 mt-1">Moyenne 3 derniers mois</p>
        </div>
        <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl p-5 text-white shadow-lg">
          <p className="text-xs font-medium text-blue-100 uppercase tracking-wider">Projection 3 mois</p>
          <p className="text-2xl font-bold mt-1">{formatCurrency(projCA3Mois)}</p>
          <p className="text-xs text-blue-200 mt-1">Court terme</p>
        </div>
        <div className="bg-gradient-to-br from-teal-500 to-green-600 rounded-2xl p-5 text-white shadow-lg">
          <p className="text-xs font-medium text-teal-100 uppercase tracking-wider">Projection 6 mois</p>
          <p className="text-2xl font-bold mt-1">{formatCurrency(projCA6Mois)}</p>
          <p className="text-xs text-teal-200 mt-1">Moyen terme</p>
        </div>
        <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl p-5 text-white shadow-lg">
          <p className="text-xs font-medium text-green-100 uppercase tracking-wider">Abonnements / an</p>
          <p className="text-2xl font-bold mt-1">{formatCurrency(revenuAnnuel)}</p>
          <p className="text-xs text-green-200 mt-1">{formatCurrency(revenuRecurrent)}/mois recurrent</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-600 p-2 rounded-lg">
                <TrendingUp className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Projections de CA</h3>
                <p className="text-xs text-gray-500">Historique + previsionnel 6 mois</p>
              </div>
            </div>
          </div>
          <div className="p-4 lg:p-6">
            <ResponsiveContainer width="100%" height={340}>
              <AreaChart data={combinedData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="gradReel" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradProj" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradRange" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6b7280' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area dataKey="ca" name="CA reel" type="monotone" stroke="#059669" fill="url(#gradReel)" strokeWidth={2.5} connectNulls={false} />
                <Area dataKey="projectionHaute" name="Projection haute" type="monotone" stroke="transparent" fill="url(#gradRange)" />
                <Area dataKey="projection" name="Projection" type="monotone" stroke="#0ea5e9" fill="url(#gradProj)" strokeWidth={2} strokeDasharray="6 3" />
                <Area dataKey="projectionBasse" name="Projection basse" type="monotone" stroke="#94a3b8" fill="transparent" strokeWidth={1} strokeDasharray="4 2" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-50 to-cyan-50 px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Target className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Pipeline commercial</h3>
                <p className="text-xs text-gray-500">{totalLeads} leads - Taux de conversion: {tauxConversion}%</p>
              </div>
            </div>
          </div>
          <div className="p-4 lg:p-6">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={pipelineData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#6b7280' }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: '#6b7280' }} width={85} />
                <Tooltip />
                <Bar dataKey="value" name="Leads" radius={[0, 6, 6, 0]} barSize={28}>
                  {pipelineData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-gray-500">
              {PIPELINE_STAGES.slice(0, -1).map((stage, idx) => (
                <div key={idx} className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: stage.color }} />
                  <span>{stage.label}</span>
                  {idx < PIPELINE_STAGES.length - 2 && <ArrowRight className="w-3 h-3 text-gray-300" />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
