import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Users, Crown, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../../lib/currency';
import type { TopClient, KpiData } from '../../hooks/useReportingData';

interface ReportingClientsProps {
  topClients: TopClient[];
  kpis: KpiData;
}

const BAR_COLORS = [
  '#059669', '#0d9488', '#0891b2', '#0284c7', '#2563eb',
  '#4f46e5', '#7c3aed', '#9333ea', '#c026d3', '#e11d48',
];

export function ReportingClients({ topClients, kpis }: ReportingClientsProps) {
  const totalCAClients = topClients.reduce((s, c) => s + c.caTotal, 0);
  const top3CA = topClients.slice(0, 3).reduce((s, c) => s + c.caTotal, 0);
  const concentrationRisk = totalCAClients > 0 ? ((top3CA / totalCAClients) * 100).toFixed(0) : '0';

  const chartData = topClients.map(c => ({
    name: c.nom.length > 20 ? c.nom.substring(0, 20) + '...' : c.nom,
    fullName: c.nom,
    ca: c.caTotal,
    factures: c.nbFactures,
    rapports: c.nbRapports,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 border-l-4 border-l-emerald-500">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-emerald-600" />
            <p className="text-xs font-medium text-gray-500 uppercase">Clients actifs</p>
          </div>
          <p className="text-3xl font-bold text-gray-900">{kpis.nbClients}</p>
          <p className="text-xs text-gray-400 mt-1">{kpis.nbLeads} leads en pipeline</p>
        </div>
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 border-l-4 border-l-blue-500">
          <div className="flex items-center gap-2 mb-2">
            <Crown className="w-4 h-4 text-blue-600" />
            <p className="text-xs font-medium text-gray-500 uppercase">Top 3 clients</p>
          </div>
          <p className="text-3xl font-bold text-gray-900">{concentrationRisk}%</p>
          <p className="text-xs text-gray-400 mt-1">du CA total ({formatCurrency(top3CA)})</p>
        </div>
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 border-l-4 border-l-teal-500">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-teal-600" />
            <p className="text-xs font-medium text-gray-500 uppercase">CA moyen / client</p>
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {formatCurrency(kpis.nbClients > 0 ? totalCAClients / topClients.length : 0)}
          </p>
          <p className="text-xs text-gray-400 mt-1">Top 10 clients factures</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-600 p-2 rounded-lg">
                <Crown className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Top 10 clients par CA</h3>
                <p className="text-xs text-gray-500">Chiffre d'affaires facture</p>
              </div>
            </div>
          </div>
          <div className="p-4 lg:p-6">
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: '#6b7280' }} width={130} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(label: string) => {
                    const item = chartData.find(d => d.name === label);
                    return item?.fullName || label;
                  }}
                />
                <Bar dataKey="ca" name="CA Total" radius={[0, 6, 6, 0]} barSize={24}>
                  {chartData.map((_, index) => (
                    <Cell key={index} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-50 to-cyan-50 px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Users className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Detail clients</h3>
                <p className="text-xs text-gray-500">Classement par chiffre d'affaires</p>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase">#</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase">Client</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-gray-600 uppercase">CA</th>
                  <th className="px-4 py-3 text-center text-xs font-bold text-gray-600 uppercase">Factures</th>
                  <th className="px-4 py-3 text-center text-xs font-bold text-gray-600 uppercase">Rapports</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-gray-600 uppercase">% CA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {topClients.map((client, idx) => {
                  const pctCA = totalCAClients > 0 ? ((client.caTotal / totalCAClients) * 100).toFixed(1) : '0';
                  return (
                    <tr key={client.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${idx < 3 ? 'bg-emerald-500' : 'bg-gray-400'}`}>
                          {idx + 1}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-semibold text-gray-900 truncate max-w-[200px]">{client.nom}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="text-sm font-bold text-gray-900">{formatCurrency(client.caTotal)}</p>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm text-gray-600">{client.nbFactures}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-sm text-gray-600">{client.nbRapports}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(Number(pctCA), 100)}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-gray-600 w-10 text-right">{pctCA}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
