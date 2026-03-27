import { useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type { KpiData, MonthlyData, TopClient } from '../../hooks/useReportingData';

interface ReportingExportProps {
  containerId: string;
  kpis: KpiData;
  monthlyData: MonthlyData[];
  topClients: TopClient[];
}

function escapeCSV(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCSVContent(kpis: KpiData, monthlyData: MonthlyData[], topClients: TopClient[]): string {
  const lines: string[] = [];

  lines.push('=== INDICATEURS CLES ===');
  lines.push('Indicateur;Valeur');
  lines.push(`CA Total TTC;${kpis.caTotal.toFixed(2)}`);
  lines.push(`CA Total HT;${kpis.caTotalHT.toFixed(2)}`);
  lines.push(`Montant encaisse;${kpis.montantEncaisse.toFixed(2)}`);
  lines.push(`Montant en attente;${kpis.montantEnAttente.toFixed(2)}`);
  lines.push(`Revenu recurrent mensuel;${kpis.revenuRecurrentMensuel.toFixed(2)}`);
  lines.push(`Nombre de factures;${kpis.nbFactures}`);
  lines.push(`Factures payees;${kpis.nbFacturesPayees}`);
  lines.push(`Factures envoyees;${kpis.nbFacturesEnvoyees}`);
  lines.push(`Factures brouillon;${kpis.nbFacturesBrouillon}`);
  lines.push(`Factures en retard;${kpis.nbFacturesEnRetard}`);
  lines.push(`Nombre de rapports;${kpis.nbRapports}`);
  lines.push(`Nombre de devis;${kpis.nbDevis}`);
  lines.push(`Devis acceptes;${kpis.nbDevisAcceptes}`);
  lines.push(`Devis en attente;${kpis.nbDevisEnAttente}`);
  lines.push(`Devis refuses;${kpis.nbDevisRefuses}`);
  lines.push(`Taux conversion devis;${kpis.tauxConversionDevis.toFixed(1)}%`);
  lines.push(`Montant total devis;${kpis.montantDevisTotal.toFixed(2)}`);
  lines.push(`Nombre de clients;${kpis.nbClients}`);
  lines.push(`Nombre de leads;${kpis.nbLeads}`);
  lines.push(`Leads convertis;${kpis.nbLeadsConvertis}`);
  lines.push(`Abonnements actifs;${kpis.nbAbonnementsActifs}`);
  lines.push(`Total achats materiel;${kpis.totalAchats.toFixed(2)}`);

  lines.push('');
  lines.push('=== EVOLUTION MENSUELLE ===');
  lines.push('Mois;CA Facture;CA Encaisse;Nb Factures;Nb Rapports;Heures travaillees;Montant rapports;Achats');
  monthlyData.forEach(m => {
    lines.push([
      escapeCSV(m.label),
      m.caFacture.toFixed(2),
      m.caEncaisse.toFixed(2),
      m.nbFactures,
      m.nbRapports,
      m.heuresTravaillees.toFixed(1),
      m.montantRapports.toFixed(2),
      m.achats.toFixed(2),
    ].join(';'));
  });

  lines.push('');
  lines.push('=== TOP CLIENTS ===');
  lines.push('Rang;Client;CA Total;Nb Factures;Nb Rapports');
  topClients.forEach((c, idx) => {
    lines.push([
      idx + 1,
      escapeCSV(c.nom),
      c.caTotal.toFixed(2),
      c.nbFactures,
      c.nbRapports,
    ].join(';'));
  });

  return lines.join('\n');
}

export function ReportingExport({ containerId, kpis, monthlyData, topClients }: ReportingExportProps) {
  const [exporting, setExporting] = useState(false);

  const exportPDF = async () => {
    setExporting(true);
    try {
      const element = document.getElementById(containerId);
      if (!element) return;

      const canvas = await html2canvas(element, {
        scale: 1.5,
        useCORS: true,
        logging: false,
        backgroundColor: '#f9fafb',
        windowWidth: 1400,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.85);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableWidth = pageWidth - margin * 2;

      const imgWidth = usableWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = margin;
      let page = 0;

      while (heightLeft > 0) {
        if (page > 0) {
          pdf.addPage();
        }
        pdf.addImage(imgData, 'JPEG', margin, position - page * (pageHeight - margin * 2), imgWidth, imgHeight);
        heightLeft -= pageHeight - margin * 2;
        position -= pageHeight - margin * 2;
        page++;
      }

      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      pdf.save(`reporting-certec-${dateStr}.pdf`);
    } catch (error) {
      console.error('Erreur export PDF:', error);
    } finally {
      setExporting(false);
    }
  };

  const exportCSV = () => {
    const csvContent = buildCSVContent(kpis, monthlyData, topClients);
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const now = new Date();
    link.href = url;
    link.download = `reporting-certec-${now.toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={exportPDF}
        disabled={exporting}
        className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors text-sm font-medium shadow-md disabled:opacity-60"
      >
        {exporting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        {exporting ? 'Export...' : 'Export PDF'}
      </button>
      <button
        onClick={exportCSV}
        className="flex items-center gap-2 px-4 py-2.5 bg-white text-gray-700 border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium shadow-sm"
      >
        <FileText className="w-4 h-4" />
        Export CSV
      </button>
    </div>
  );
}
