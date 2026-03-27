import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function calculateProrata(
  montantMensuel: number,
  startDate: Date,
  endDate: Date,
  billingYear: number,
  billingMonth: number
): { montant: number; isProrata: boolean; joursFactures: number; joursTotaux: number } {
  const joursTotaux = getDaysInMonth(billingYear, billingMonth);
  const monthStart = new Date(billingYear, billingMonth, 1);
  const monthEnd = new Date(billingYear, billingMonth, joursTotaux);

  let periodStart = monthStart;
  let periodEnd = monthEnd;
  let isProrata = false;

  if (startDate > monthStart && startDate <= monthEnd) {
    periodStart = startDate;
    isProrata = true;
  }

  if (endDate && endDate >= monthStart && endDate < monthEnd) {
    periodEnd = endDate;
    isProrata = true;
  }

  const joursFactures = Math.ceil((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const ratio = joursFactures / joursTotaux;
  const montant = Math.round(montantMensuel * ratio * 100) / 100;

  return { montant, isProrata, joursFactures, joursTotaux };
}

function getNextBillingDate(currentDate: Date, modeFacturation: string): Date {
  const next = new Date(currentDate);

  switch (modeFacturation) {
    case 'trimestriel':
      next.setMonth(next.getMonth() + 3);
      break;
    case 'semestriel':
      next.setMonth(next.getMonth() + 6);
      break;
    case 'annuel':
      next.setFullYear(next.getFullYear() + 1);
      break;
    case 'mensuel':
    default:
      next.setMonth(next.getMonth() + 1);
      break;
  }

  next.setDate(1);
  return next;
}

function getBillingMultiplier(modeFacturation: string): number {
  switch (modeFacturation) {
    case 'trimestriel':
      return 3;
    case 'semestriel':
      return 6;
    case 'annuel':
      return 12;
    case 'mensuel':
    default:
      return 1;
  }
}

function getPeriodLabel(modeFacturation: string): string {
  switch (modeFacturation) {
    case 'trimestriel':
      return 'trimestrielle';
    case 'semestriel':
      return 'semestrielle';
    case 'annuel':
      return 'annuelle';
    case 'mensuel':
    default:
      return 'mensuelle';
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();

    const { data: abonnements, error: abonnementsError } = await supabase
      .from('abonnements')
      .select('*, clients(*)')
      .eq('statut', 'actif')
      .eq('facturation_automatique', true)
      .lte('prochaine_facture_date', todayStr);

    if (abonnementsError) throw abonnementsError;

    const results = [];

    for (const abonnement of abonnements || []) {
      try {
        if (abonnement.mois_gratuits_restants > 0) {
          const modeFacturation = abonnement.mode_facturation || 'mensuel';
          const nextDate = getNextBillingDate(new Date(abonnement.prochaine_facture_date), modeFacturation);

          await supabase
            .from('abonnements')
            .update({
              mois_gratuits_restants: abonnement.mois_gratuits_restants - 1,
              prochaine_facture_date: nextDate.toISOString().split('T')[0],
              derniere_facture_date: todayStr,
            })
            .eq('id', abonnement.id);

          results.push({
            abonnement_id: abonnement.id,
            status: 'skipped',
            reason: 'free_month',
            mois_gratuits_restants: abonnement.mois_gratuits_restants - 1,
          });
          continue;
        }

        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        const numeroFacture = `FAC-${year}${month}-${random}`;

        const dateEmission = todayStr;
        const echeanceDate = new Date(today);
        echeanceDate.setDate(echeanceDate.getDate() + 30);
        const dateEcheance = echeanceDate.toISOString().split('T')[0];

        const montantMensuel = parseFloat(abonnement.montant_mensuel || 0);
        const modeFacturation = abonnement.mode_facturation || 'mensuel';
        const multiplier = getBillingMultiplier(modeFacturation);

        const dateDebut = abonnement.date_debut ? new Date(abonnement.date_debut) : null;
        const dateFin = abonnement.date_fin ? new Date(abonnement.date_fin) : null;

        let montantBase = montantMensuel * multiplier;
        let isProrata = false;
        let prorataDetails = '';
        let periodStart = new Date(currentYear, currentMonth, 1);
        let periodEnd = new Date(currentYear, currentMonth + multiplier, 0);

        if (dateDebut && dateDebut.getFullYear() === currentYear && dateDebut.getMonth() === currentMonth) {
          const prorata = calculateProrata(montantMensuel, dateDebut, dateFin!, currentYear, currentMonth);
          if (prorata.isProrata) {
            montantBase = prorata.montant * (multiplier > 1 ? 1 : 1);
            if (multiplier > 1) {
              montantBase = prorata.montant + (montantMensuel * (multiplier - 1));
            }
            isProrata = true;
            prorataDetails = ` (prorata: ${prorata.joursFactures}/${prorata.joursTotaux} jours)`;
            periodStart = dateDebut;
          }
        }

        if (dateFin) {
          const finYear = dateFin.getFullYear();
          const finMonth = dateFin.getMonth();

          if (finYear === currentYear && finMonth >= currentMonth && finMonth < currentMonth + multiplier) {
            const prorata = calculateProrata(montantMensuel, dateDebut || periodStart, dateFin, finYear, finMonth);
            if (prorata.isProrata && !isProrata) {
              const fullMonths = finMonth - currentMonth;
              montantBase = (montantMensuel * fullMonths) + prorata.montant;
              isProrata = true;
              prorataDetails = ` (prorata dernier mois: ${prorata.joursFactures}/${prorata.joursTotaux} jours)`;
            }
            periodEnd = dateFin;
          }
        }

        const tva = 8.1;
        const montantHT = montantBase;
        const montantTVA = montantHT * (tva / 100);
        const montantTTC = montantHT + montantTVA;

        const periodLabel = getPeriodLabel(modeFacturation);
        const periodStartStr = periodStart.toLocaleDateString('fr-CH');
        const periodEndStr = periodEnd.toLocaleDateString('fr-CH');

        const { data: facture, error: factureError } = await supabase
          .from('factures')
          .insert([{
            numero_facture: numeroFacture,
            client_id: abonnement.client_id,
            abonnement_id: abonnement.id,
            date_emission: dateEmission,
            date_echeance: dateEcheance,
            statut: 'envoyee',
            montant_ht: montantHT,
            tva: tva,
            montant_ttc: montantTTC,
            montant_total: montantTTC,
            description_travaux: `Facture ${periodLabel} abonnement ${abonnement.type_abonnement} - Periode du ${periodStartStr} au ${periodEndStr}${prorataDetails}`,
            conditions_paiement: 'Payable a 30 jours',
            source_type: 'abonnement',
            source_id: abonnement.id,
            devise: abonnement.clients?.devise || 'CHF',
            is_subscription_invoice: true,
            subscription_period_start: periodStart.toISOString().split('T')[0],
            subscription_period_end: periodEnd.toISOString().split('T')[0],
          }])
          .select()
          .single();

        if (factureError) throw factureError;

        const nextBillingDate = getNextBillingDate(new Date(abonnement.prochaine_facture_date), modeFacturation);

        await supabase
          .from('abonnements')
          .update({
            prochaine_facture_date: nextBillingDate.toISOString().split('T')[0],
            derniere_facture_date: todayStr,
          })
          .eq('id', abonnement.id);

        results.push({
          abonnement_id: abonnement.id,
          facture_id: facture.id,
          numero_facture: numeroFacture,
          montant: montantTTC,
          is_prorata: isProrata,
          prorata_details: prorataDetails,
          mode_facturation: modeFacturation,
          status: 'created',
        });
      } catch (error: any) {
        results.push({
          abonnement_id: abonnement.id,
          status: 'error',
          error: error.message,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: results.length,
        results,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
