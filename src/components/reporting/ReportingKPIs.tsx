import {
  Receipt,
  FileText,
  ClipboardList,
  Users,
  TrendingUp,
  DollarSign,
  CreditCard,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { formatCurrency } from '../../lib/currency';
import type { KpiData } from '../../hooks/useReportingData';

interface ReportingKPIsProps {
  kpis: KpiData;
}

export function ReportingKPIs({ kpis }: ReportingKPIsProps) {
  const mainCards = [
    {
      title: "Chiffre d'affaires TTC",
      value: formatCurrency(kpis.caTotal),
      subtitle: `HT: ${formatCurrency(kpis.caTotalHT)}`,
      icon: DollarSign,
      color: 'from-emerald-500 to-teal-600',
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
    },
    {
      title: 'Montant encaisse',
      value: formatCurrency(kpis.montantEncaisse),
      subtitle: `${kpis.caTotal > 0 ? ((kpis.montantEncaisse / kpis.caTotal) * 100).toFixed(0) : 0}% du CA`,
      icon: CreditCard,
      color: 'from-green-500 to-emerald-600',
      iconBg: 'bg-green-50',
      iconColor: 'text-green-600',
      trend: kpis.caTotal > 0 ? (kpis.montantEncaisse / kpis.caTotal) * 100 : 0,
      trendUp: true,
    },
    {
      title: 'En attente de paiement',
      value: formatCurrency(kpis.montantEnAttente),
      subtitle: `${kpis.nbFacturesEnvoyees + kpis.nbFacturesEnRetard} factures`,
      icon: Clock,
      color: 'from-amber-500 to-orange-600',
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
    },
    {
      title: 'Revenu recurrent/mois',
      value: formatCurrency(kpis.revenuRecurrentMensuel),
      subtitle: `${kpis.nbAbonnementsActifs} abonnements actifs`,
      icon: TrendingUp,
      color: 'from-cyan-500 to-blue-600',
      iconBg: 'bg-cyan-50',
      iconColor: 'text-cyan-600',
    },
  ];

  const secondaryCards = [
    {
      title: 'Factures',
      value: kpis.nbFactures,
      details: [
        { label: 'Payees', value: kpis.nbFacturesPayees, color: 'text-green-600' },
        { label: 'Envoyees', value: kpis.nbFacturesEnvoyees, color: 'text-blue-600' },
        { label: 'En retard', value: kpis.nbFacturesEnRetard, color: 'text-red-600' },
        { label: 'Brouillon', value: kpis.nbFacturesBrouillon, color: 'text-gray-500' },
      ],
      icon: Receipt,
      accentColor: 'border-emerald-500',
    },
    {
      title: 'Rapports de travail',
      value: kpis.nbRapports,
      details: [
        { label: 'Rapports', value: kpis.nbRapportsType.rapport, color: 'text-blue-600' },
        { label: 'Devis', value: kpis.nbRapportsType.devis, color: 'text-teal-600' },
        { label: 'Montant', value: formatCurrency(kpis.montantRapports), color: 'text-emerald-600' },
      ],
      icon: ClipboardList,
      accentColor: 'border-blue-500',
    },
    {
      title: 'Devis',
      value: kpis.nbDevis,
      details: [
        { label: 'Acceptes', value: kpis.nbDevisAcceptes, color: 'text-green-600' },
        { label: 'En attente', value: kpis.nbDevisEnAttente, color: 'text-amber-600' },
        { label: 'Refuses', value: kpis.nbDevisRefuses, color: 'text-red-600' },
        { label: 'Conversion', value: `${kpis.tauxConversionDevis.toFixed(0)}%`, color: 'text-emerald-600' },
      ],
      icon: FileText,
      accentColor: 'border-amber-500',
    },
    {
      title: 'Portefeuille',
      value: `${kpis.nbClients} clients`,
      details: [
        { label: 'Leads', value: kpis.nbLeads, color: 'text-blue-600' },
        { label: 'Convertis', value: kpis.nbLeadsConvertis, color: 'text-green-600' },
        { label: 'Achats', value: formatCurrency(kpis.totalAchats), color: 'text-orange-600' },
      ],
      icon: Users,
      accentColor: 'border-teal-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">
        {mainCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="relative bg-white rounded-2xl shadow-lg border border-gray-100 p-5 lg:p-6 hover:shadow-xl transition-all duration-300 overflow-hidden group"
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${card.color} opacity-0 group-hover:opacity-[0.03] transition-opacity duration-500`} />
              <div className="relative">
                <div className="flex items-start justify-between mb-3">
                  <div className={`${card.iconBg} p-2.5 rounded-xl`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                  {card.trend !== undefined && (
                    <div className={`flex items-center gap-0.5 text-xs font-semibold ${card.trendUp ? 'text-green-600' : 'text-red-600'}`}>
                      {card.trendUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                      {card.trend.toFixed(0)}%
                    </div>
                  )}
                </div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">{card.title}</p>
                <p className="text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight">{card.value}</p>
                <p className="text-xs text-gray-400 mt-1">{card.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">
        {secondaryCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`bg-white rounded-2xl shadow-md border border-gray-100 p-5 hover:shadow-lg transition-all duration-300 border-l-4 ${card.accentColor}`}
            >
              <div className="flex items-center gap-3 mb-4">
                <Icon className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="text-sm font-semibold text-gray-900">{card.title}</p>
                  <p className="text-xl font-bold text-gray-900">{card.value}</p>
                </div>
              </div>
              <div className="space-y-1.5">
                {card.details.map((detail, dIdx) => (
                  <div key={dIdx} className="flex justify-between items-center text-xs">
                    <span className="text-gray-500">{detail.label}</span>
                    <span className={`font-semibold ${detail.color}`}>{detail.value}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
