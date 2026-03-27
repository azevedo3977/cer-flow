import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { CreditCard, Clock, TrendingDown, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '../../lib/currency';
import type { KpiData, MonthlyData } from '../../hooks/useReportingData';

interface ReportingFinancialProps {
  kpis: KpiData;
  monthlyData: MonthlyData[];
}

const FACTURE_COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#94a3b8'];

function CustomPieTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl shadow-xl border border-gray-200 p-3">
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: payload[0].payload.fill }} />
        <span className="text-sm font-semibold text-gray-900">{payload[0].name}</span>
      </div>
      <p className="text-sm text-gray-600 mt-1">{payload[0].value} factures</p>
    </div>
  );
}

export function ReportingFinancial({ kpis, monthlyData }: ReportingFinancialProps) {
  const factureStatusData = [
    { name: 'Payees', value: kpis.nbFacturesPayees, fill: FACTURE_COLORS[0] },
    { name: 'Envoyees', value: kpis.nbFacturesEnvoyees, fill: FACTURE_COLORS[1] },
    { name: 'En attente', value: kpis.nbFacturesBrouillon, fill: FACTURE_COLORS[2] },
    { name: 'En retard', value: kpis.nbFacturesEnRetard, fill: FACTURE_COLORS[3] },
  ].filter(d => d.value > 0);

  const tauxRecouvrement = kpis.caTotal > 0
    ? ((kpis.montantEncaisse / kpis.caTotal) * 100).toFixed(1)
    : '0';

  const margeBrute = kpis.caTotal - kpis.totalAchats;
  const tauxMarge = kpis.caTotal > 0 ? ((margeBrute / kpis.caTotal) * 100).toFixed(1) : '0';

  const panierMoyen = kpis.nbFactures > 0 ? kpis.caTotal / kpis.nbFactures : 0;

  const margeData = monthlyData.map(m => ({
    label: m.label,
    marge: m.caFacture - m.achats,
    ca: m.caFacture,
    achats: m.achats,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 border-l-4 border-l-green-500">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-4 h-4 text-green-600" />
            <p className="text-xs font-medium text-gray-500 uppercase">Taux de recouvrement</p>
          </div>
          <p className="text-3xl font-bold text-gray-900">{tauxRecouvrement}%</p>
          <p className="text-xs text-gray-400 mt-1">{formatCurrency(kpis.montantEncaisse)} encaisses sur {formatCurrency(kpis.caTotal)}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 border-l-4 border-l-emerald-500">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown className="w-4 h-4 text-emerald-600" />
            <p className="text-xs font-medium text-gray-500 uppercase">Marge brute</p>
          </div>
          <p className="text-3xl font-bold text-gray-900">{tauxMarge}%</p>
          <p className="text-xs text-gray-400 mt-1">{formatCurrency(margeBrute)} (CA - Achats)</p>
        </div>
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 border-l-4 border-l-blue-500">
          <div className="flex items-center gap-2 mb-2">
            <CreditCard className="w-4 h-4 text-blue-600" />
            <p className="text-xs font-medium text-gray-500 uppercase">Panier moyen</p>
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatCurrency(panierMoyen)}</p>
          <p className="text-xs text-gray-400 mt-1">Par facture ({kpis.nbFactures} factures)</p>
        </div>
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 border-l-4 border-l-amber-500">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <p className="text-xs font-medium text-gray-500 uppercase">Total achats</p>
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatCurrency(kpis.totalAchats)}</p>
          <p className="text-xs text-gray-400 mt-1">{kpis.nbAchats} achats materiel</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="bg-green-600 p-2 rounded-lg">
                <CreditCard className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Repartition des factures</h3>
                <p className="text-xs text-gray-500">Par statut de paiement</p>
              </div>
            </div>
          </div>
          <div className="p-4 lg:p-6 flex items-center justify-center">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={factureStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={110}
                  paddingAngle={3}
                  dataKey="value"
                  strokeWidth={2}
                  stroke="#fff"
                >
                  {factureStatusData.map((entry, index) => (
                    <Cell key={index} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-600 p-2 rounded-lg">
                <TrendingDown className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Evolution de la marge</h3>
                <p className="text-xs text-gray-500">CA facture vs achats par mois</p>
              </div>
            </div>
          </div>
          <div className="p-4 lg:p-6">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={margeData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelStyle={{ fontWeight: 'bold' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="marge" name="Marge brute" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="achats" name="Achats" fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
