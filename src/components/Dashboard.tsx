import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  AlertCircle,
  CheckCircle,
  Clock,
  TrendingUp,
  Users,
  Wrench,
  Package,
  Euro
} from 'lucide-react';

interface Stats {
  interventionsEnCours: number;
  interventionsUrgentes: number;
  clientsActifs: number;
  piecesStockBas: number;
  devisEnAttente: number;
  facturesImpayees: number;
  chiffreAffaireMois: number;
  interventionsMois: number;
}

export function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    interventionsEnCours: 0,
    interventionsUrgentes: 0,
    clientsActifs: 0,
    piecesStockBas: 0,
    devisEnAttente: 0,
    facturesImpayees: 0,
    chiffreAffaireMois: 0,
    interventionsMois: 0,
  });
  const [recentInterventions, setRecentInterventions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const now = new Date();
      const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const [
        interventionsResult,
        urgentesResult,
        clientsResult,
        piecesResult,
        devisResult,
        facturesResult,
        interventionsMoisResult,
        recentResult
      ] = await Promise.all([
        supabase.from('interventions').select('id', { count: 'exact' }).in('statut', ['planifie', 'en_cours']),
        supabase.from('interventions').select('id', { count: 'exact' }).eq('priorite', 'urgente').in('statut', ['planifie', 'en_cours']),
        supabase.from('clients').select('id', { count: 'exact' }),
        supabase.from('pieces_detachees').select('id', { count: 'exact' }).filter('stock', 'lte', 'stock_minimum'),
        supabase.from('devis').select('id', { count: 'exact' }).eq('statut', 'envoye'),
        supabase.from('factures').select('id, montant_ttc', { count: 'exact' }).in('statut', ['envoyee', 'en_retard']).or('est_fractionnee.is.null,est_fractionnee.eq.false'),
        supabase.from('interventions').select('id', { count: 'exact' }).gte('created_at', firstDayOfMonth),
        supabase.from('interventions')
          .select('id, numero, titre, statut, priorite, date_planifiee, clients(nom_entreprise)')
          .order('created_at', { ascending: false })
          .limit(5)
      ]);

      const chiffreAffaire = facturesResult.data?.reduce((sum, f) => sum + (f.montant_ttc || 0), 0) || 0;

      setStats({
        interventionsEnCours: interventionsResult.count || 0,
        interventionsUrgentes: urgentesResult.count || 0,
        clientsActifs: clientsResult.count || 0,
        piecesStockBas: piecesResult.count || 0,
        devisEnAttente: devisResult.count || 0,
        facturesImpayees: facturesResult.count || 0,
        chiffreAffaireMois: chiffreAffaire,
        interventionsMois: interventionsMoisResult.count || 0,
      });

      setRecentInterventions(recentResult.data || []);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Interventions en cours',
      value: stats.interventionsEnCours,
      icon: Wrench,
      color: 'bg-blue-500',
      textColor: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Urgences',
      value: stats.interventionsUrgentes,
      icon: AlertCircle,
      color: 'bg-red-500',
      textColor: 'text-red-600',
      bgColor: 'bg-red-50'
    },
    {
      title: 'Clients actifs',
      value: stats.clientsActifs,
      icon: Users,
      color: 'bg-green-500',
      textColor: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Stock bas',
      value: stats.piecesStockBas,
      icon: Package,
      color: 'bg-orange-500',
      textColor: 'text-orange-600',
      bgColor: 'bg-orange-50'
    },
    {
      title: 'Devis en attente',
      value: stats.devisEnAttente,
      icon: Clock,
      color: 'bg-purple-500',
      textColor: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      title: 'Factures impayées',
      value: stats.facturesImpayees,
      icon: AlertCircle,
      color: 'bg-yellow-500',
      textColor: 'text-yellow-600',
      bgColor: 'bg-yellow-50'
    },
    {
      title: 'CA du mois',
      value: `CHF ${stats.chiffreAffaireMois.toFixed(2)}`,
      icon: Euro,
      color: 'bg-emerald-500',
      textColor: 'text-emerald-600',
      bgColor: 'bg-emerald-50'
    },
    {
      title: 'Interventions ce mois',
      value: stats.interventionsMois,
      icon: TrendingUp,
      color: 'bg-cyan-500',
      textColor: 'text-cyan-600',
      bgColor: 'bg-cyan-50'
    },
  ];

  const getStatusBadge = (statut: string) => {
    const badges: Record<string, { label: string; className: string }> = {
      planifie: { label: 'Planifié', className: 'bg-blue-100 text-blue-800' },
      en_cours: { label: 'En cours', className: 'bg-yellow-100 text-yellow-800' },
      termine: { label: 'Terminé', className: 'bg-green-100 text-green-800' },
      annule: { label: 'Annulé', className: 'bg-gray-100 text-gray-800' },
    };
    const badge = badges[statut] || badges.planifie;
    return <span className={`px-2 py-1 text-xs font-medium rounded-full ${badge.className}`}>{badge.label}</span>;
  };

  const getPriorityBadge = (priorite: string) => {
    const badges: Record<string, { label: string; className: string }> = {
      urgente: { label: 'Urgente', className: 'bg-red-100 text-red-800' },
      haute: { label: 'Haute', className: 'bg-orange-100 text-orange-800' },
      normale: { label: 'Normale', className: 'bg-blue-100 text-blue-800' },
      basse: { label: 'Basse', className: 'bg-gray-100 text-gray-800' },
    };
    const badge = badges[priorite] || badges.normale;
    return <span className={`px-2 py-1 text-xs font-medium rounded-full ${badge.className}`}>{badge.label}</span>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-800"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className="group relative bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 overflow-hidden"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className={`absolute top-0 right-0 w-32 h-32 ${stat.bgColor} opacity-10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500`}></div>

              <div className="relative flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-500 mb-2">{stat.title}</p>
                  <p className="text-3xl font-bold text-gray-900 tracking-tight">{stat.value}</p>
                </div>
                <div className={`${stat.bgColor} p-4 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-300`}>
                  <Icon className={`w-7 h-7 ${stat.textColor}`} />
                </div>
              </div>

              <div className={`absolute bottom-0 left-0 h-1 ${stat.color} w-0 group-hover:w-full transition-all duration-500`}></div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="bg-green-800 p-2 rounded-lg">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Interventions récentes</h3>
              <p className="text-sm text-gray-600">Dernières activités</p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Numéro
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Titre
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Client
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Priorité
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Date planifiée
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {recentInterventions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="bg-gray-100 p-4 rounded-full">
                        <Wrench className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-500 font-medium">Aucune intervention récente</p>
                    </div>
                  </td>
                </tr>
              ) : (
                recentInterventions.map((intervention, idx) => (
                  <tr
                    key={intervention.id}
                    className="hover:bg-gradient-to-r hover:from-green-50 hover:to-transparent transition-all duration-200"
                    style={{ animationDelay: `${idx * 100}ms` }}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-bold text-gray-900">{intervention.numero}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-medium text-gray-900">{intervention.titre}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">{intervention.clients?.nom_entreprise || 'N/A'}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(intervention.statut)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getPriorityBadge(intervention.priorite)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {intervention.date_planifiee
                        ? new Date(intervention.date_planifiee).toLocaleDateString('fr-CH')
                        : 'Non planifiée'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
