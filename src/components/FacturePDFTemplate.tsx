import { forwardRef, useState, useEffect } from 'react';
import type { Database } from '../lib/database.types';
import { CONDITIONS_GENERALES } from '../constants/conditions';
import { generateSwissQRCode } from '../lib/swissqr';
import { calculateTravelFee, getTravelZoneDescription } from '../lib/travel-fees';
import { PAGE_STYLE, FOOTER_STYLE } from '../lib/pdf-utils';

type Facture = Database['public']['Tables']['factures']['Row'];
type Client = Database['public']['Tables']['clients']['Row'];
type LigneTravailFacture = {
  id: string;
  facture_id: string;
  type_travail: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  montant: number;
  rabais_ligne?: number;
};

interface LigneOption {
  titre_option: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  montant: number;
}

interface AcompteInfo {
  numero_facture: string;
  montant_ttc: number;
  statut: string;
}

interface FacturePDFTemplateProps {
  facture: Facture & { rabais_type?: string; rabais_valeur?: number; rabais_description?: string; est_acompte?: boolean; est_facture_solde?: boolean; pourcentage_acompte?: number | null; numero_acompte?: number | null };
  client: Client;
  lignesTravail: LigneTravailFacture[];
  lignesOptions?: LigneOption[];
  factureParent?: { numero_facture: string } | null;
  acomptesPayes?: AcompteInfo[];
}

interface TableRow {
  key: string;
  designation: React.ReactNode;
  qte: string;
  pu: string;
  total: string;
  isBold?: boolean;
}

const MAX_ROWS_FIRST_PAGE = 18;
const MAX_ROWS_CONTINUATION = 28;

const thStyle = (extra?: React.CSSProperties): React.CSSProperties => ({
  textAlign: 'left', fontWeight: '600', color: '#374151', padding: '6px 8px',
  border: '1px solid #d1d5db', fontSize: '10px', ...extra,
});

const tdStyle = (extra?: React.CSSProperties): React.CSSProperties => ({
  color: '#374151', padding: '6px 8px', border: '1px solid #d1d5db', fontSize: '10px', ...extra,
});

const PageFooter = ({ pageNum, totalPages }: { pageNum: number; totalPages: number }) => (
  <div style={FOOTER_STYLE}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span>CERTEC Service Sarl - Route du Moulin 73, 3977 Granges - TVA: CHE-195.047.590</span>
      <span>Page {pageNum}/{totalPages}</span>
    </div>
  </div>
);

export const FacturePDFTemplate = forwardRef<HTMLDivElement, FacturePDFTemplateProps>(
  ({ facture, client, lignesTravail, lignesOptions = [], factureParent, acomptesPayes = [] }, ref) => {
    const [qrCodeUrl, setQrCodeUrl] = useState<string>('');

    const rabaisType = (facture as any).rabais_type || '';
    const rabaisValeur = (facture as any).rabais_valeur || 0;
    const rabaisDescription = (facture as any).rabais_description || '';
    const deviseFacture = (facture as any).devise || 'CHF';
    const tauxChange = (facture as any).taux_change || 1;
    const showCHFConversion = deviseFacture !== 'CHF';

    const qrAmount = facture.est_facture_solde
      ? Math.max(0, facture.montant_ttc - facture.montant_paye)
      : facture.montant_ttc - facture.montant_paye > 0
        ? facture.montant_ttc - facture.montant_paye
        : facture.montant_ttc;

    useEffect(() => {
      const generateQR = async () => {
        const montantCHF = showCHFConversion
          ? (qrAmount * tauxChange).toFixed(2)
          : qrAmount.toFixed(2);
        const qrUrl = await generateSwissQRCode({
          amount: montantCHF,
          currency: 'CHF',
          debtorName: client.nom_entreprise || '',
          debtorAddress: client.rue || '',
          debtorPostalCode: client.npa || '',
          debtorCity: client.ville || '',
          reference: `Facture ${facture.numero_facture}`,
        });
        setQrCodeUrl(qrUrl);
      };
      generateQR();
    }, [facture, client, showCHFConversion, tauxChange]);

    const getCurrencySymbol = (devise: string) => {
      switch (devise) {
        case 'EUR': return 'EUR';
        case 'USD': return 'USD';
        case 'GBP': return 'GBP';
        case 'CHF': return 'CHF';
        default: return devise;
      }
    };

    const formatPrice = (amount: number) =>
      `${amount.toFixed(2)} ${getCurrencySymbol(deviseFacture)}`;

    const formatPriceCHF = (amount: number) =>
      `${(amount * tauxChange).toFixed(2)} CHF`;

    const distanceKm = (facture as any).distance_km || 0;
    const fraisDeplacement = (facture as any).frais_deplacement || calculateTravelFee(distanceKm);
    const montantHeures = (facture.heures_travail * facture.tarif_horaire_travail) + fraisDeplacement;
    const montantLignes = lignesTravail.reduce((sum, ligne) => sum + ligne.montant, 0);
    const sousTotal = montantHeures + montantLignes;

    let montantRabais = 0;
    if (rabaisType === 'pourcentage' && rabaisValeur > 0) {
      montantRabais = sousTotal * (rabaisValeur / 100);
    } else if (rabaisType === 'montant' && rabaisValeur > 0) {
      montantRabais = rabaisValeur;
    }

    const totalAcomptesPayes = acomptesPayes
      .filter(a => a.statut === 'payee')
      .reduce((sum, a) => sum + a.montant_ttc, 0);
    const montantAPayer = Math.max(0, facture.montant_ttc - facture.montant_paye - totalAcomptesPayes);

    const optionsGroupees = lignesOptions.reduce((acc, option) => {
      if (!acc[option.titre_option]) acc[option.titre_option] = [];
      acc[option.titre_option].push(option);
      return acc;
    }, {} as Record<string, LigneOption[]>);

    const allRows: TableRow[] = [];
    if (facture.heures_travail > 0) {
      allRows.push({
        key: 'heures',
        designation: 'Heures de travail',
        qte: `${facture.heures_travail}h`,
        pu: formatPrice(facture.tarif_horaire_travail),
        total: formatPrice(facture.heures_travail * facture.tarif_horaire_travail),
      });
    }
    if (distanceKm > 0) {
      allRows.push({
        key: 'deplacement',
        designation: `Deplacement - ${getTravelZoneDescription(distanceKm)}`,
        qte: `${distanceKm} km`,
        pu: '-',
        total: formatPrice(fraisDeplacement),
      });
    }
    lignesTravail.forEach((ligne) => {
      const rabais = ligne.rabais_ligne || 0;
      allRows.push({
        key: ligne.id,
        designation: (
          <>
            <span style={{ fontWeight: '500' }}>{ligne.type_travail}:</span> {ligne.designation}
            {rabais > 0 && <span style={{ color: '#dc2626', fontSize: '9px', marginLeft: '4px' }}>(-{rabais}%)</span>}
          </>
        ),
        qte: `${ligne.quantite}`,
        pu: formatPrice(ligne.prix_unitaire),
        total: formatPrice(ligne.montant),
      });
    });

    const chunks: TableRow[][] = [];
    if (allRows.length <= MAX_ROWS_FIRST_PAGE) {
      chunks.push(allRows);
    } else {
      chunks.push(allRows.slice(0, MAX_ROWS_FIRST_PAGE));
      let remaining = allRows.slice(MAX_ROWS_FIRST_PAGE);
      while (remaining.length > 0) {
        chunks.push(remaining.slice(0, MAX_ROWS_CONTINUATION));
        remaining = remaining.slice(MAX_ROWS_CONTINUATION);
      }
    }

    const hasOptions = Object.keys(optionsGroupees).length > 0;
    const contentPageCount = chunks.length;
    const totalPages = contentPageCount + 1 + 1;

    const renderTableHeader = () => (
      <thead>
        <tr style={{ backgroundColor: '#f3f4f6' }}>
          <th style={thStyle()}>Designation</th>
          <th style={thStyle({ textAlign: 'right', width: '55px' })}>Qte</th>
          <th style={thStyle({ textAlign: 'right', width: '75px' })}>P.U.</th>
          <th style={thStyle({ textAlign: 'right', width: '75px' })}>Total</th>
        </tr>
      </thead>
    );

    const renderRows = (rows: TableRow[]) => (
      <tbody>
        {rows.map((row) => (
          <tr key={row.key}>
            <td style={tdStyle()}>{row.designation}</td>
            <td style={tdStyle({ textAlign: 'right' })}>{row.qte}</td>
            <td style={tdStyle({ textAlign: 'right' })}>{row.pu}</td>
            <td style={tdStyle({ textAlign: 'right', fontWeight: '600', color: '#111827' })}>{row.total}</td>
          </tr>
        ))}
      </tbody>
    );

    const renderTotalsFooter = () => (
      <tfoot>
        {montantRabais > 0 && (
          <>
            <tr style={{ backgroundColor: '#f9fafb' }}>
              <td colSpan={3} style={tdStyle({ textAlign: 'right' })}>Sous-total</td>
              <td style={tdStyle({ textAlign: 'right', fontWeight: '500', color: '#111827' })}>{formatPrice(sousTotal)}</td>
            </tr>
            <tr style={{ backgroundColor: '#fef2f2' }}>
              <td colSpan={3} style={tdStyle({ textAlign: 'right', color: '#dc2626' })}>
                Rabais {rabaisType === 'pourcentage' ? `(${rabaisValeur}%)` : ''} {rabaisDescription ? `- ${rabaisDescription}` : ''}
              </td>
              <td style={tdStyle({ textAlign: 'right', color: '#dc2626', fontWeight: '600' })}>-{formatPrice(montantRabais)}</td>
            </tr>
          </>
        )}
        <tr style={{ backgroundColor: '#f0fdf4' }}>
          <td colSpan={3} style={tdStyle({ textAlign: 'right', fontWeight: 'bold', color: '#111827', fontSize: '11px' })}>TOTAL HT</td>
          <td style={tdStyle({ textAlign: 'right', fontWeight: 'bold', color: '#15803d', fontSize: '12px' })}>
            {formatPrice(facture.montant_ht)}
            {showCHFConversion && <div style={{ fontSize: '9px', color: '#6b7280' }}>({formatPriceCHF(facture.montant_ht)})</div>}
          </td>
        </tr>
        <tr style={{ backgroundColor: '#f9fafb' }}>
          <td colSpan={3} style={tdStyle({ textAlign: 'right' })}>TVA {facture.tva}%</td>
          <td style={tdStyle({ textAlign: 'right', fontWeight: '500', color: '#111827' })}>{formatPrice(facture.montant_ttc - facture.montant_ht)}</td>
        </tr>
        <tr style={{ backgroundColor: '#dcfce7' }}>
          <td colSpan={3} style={{ textAlign: 'right', fontWeight: 'bold', color: '#111827', padding: '8px', border: '2px solid #16a34a', fontSize: '12px' }}>TOTAL TTC</td>
          <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#166534', fontSize: '14px', padding: '8px', border: '2px solid #16a34a' }}>
            {formatPrice(facture.montant_ttc)}
            {showCHFConversion && <div style={{ fontSize: '10px', color: '#15803d', fontWeight: '600' }}>({formatPriceCHF(facture.montant_ttc)})</div>}
          </td>
        </tr>
        {facture.est_acompte && facture.pourcentage_acompte && (
          <tr style={{ backgroundColor: '#eff6ff' }}>
            <td colSpan={3} style={tdStyle({ textAlign: 'right', color: '#1e40af' })}>Acompte ({facture.pourcentage_acompte}%)</td>
            <td style={tdStyle({ textAlign: 'right', color: '#1e40af', fontWeight: '600' })}>{formatPrice(facture.montant_ttc)}</td>
          </tr>
        )}
        {acomptesPayes.length > 0 && facture.est_facture_solde && (
          <>
            {acomptesPayes.filter(a => a.statut === 'payee').map((acompte, idx) => (
              <tr key={idx} style={{ backgroundColor: '#f0fdfa' }}>
                <td colSpan={3} style={tdStyle({ textAlign: 'right', color: '#0f766e' })}>Acompte paye ({acompte.numero_facture})</td>
                <td style={tdStyle({ textAlign: 'right', color: '#0f766e', fontWeight: '600' })}>-{formatPrice(acompte.montant_ttc)}</td>
              </tr>
            ))}
            <tr style={{ backgroundColor: '#f0fdfa', borderTop: '2px solid #0f766e' }}>
              <td colSpan={3} style={{ textAlign: 'right', fontWeight: 'bold', color: '#0f766e', padding: '8px', border: '1px solid #d1d5db', fontSize: '12px' }}>SOLDE A PAYER</td>
              <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#0f766e', fontSize: '14px', padding: '8px', border: '2px solid #0f766e' }}>{formatPrice(montantAPayer)}</td>
            </tr>
          </>
        )}
        {facture.montant_paye > 0 && (
          <>
            <tr style={{ backgroundColor: '#f9fafb' }}>
              <td colSpan={3} style={tdStyle({ textAlign: 'right', color: '#16a34a' })}>Montant paye</td>
              <td style={tdStyle({ textAlign: 'right', color: '#16a34a', fontWeight: '600' })}>-{formatPrice(facture.montant_paye)}</td>
            </tr>
            <tr style={{ backgroundColor: '#fef3c7' }}>
              <td colSpan={3} style={{ textAlign: 'right', fontWeight: 'bold', color: '#92400e', padding: '8px', border: '2px solid #f59e0b', fontSize: '12px' }}>SOLDE DU</td>
              <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#92400e', fontSize: '14px', padding: '8px', border: '2px solid #f59e0b' }}>
                {formatPrice(facture.montant_ttc - facture.montant_paye)}
                {showCHFConversion && <div style={{ fontSize: '10px', color: '#92400e', fontWeight: '600' }}>({formatPriceCHF(facture.montant_ttc - facture.montant_paye)})</div>}
              </td>
            </tr>
          </>
        )}
      </tfoot>
    );

    const renderHeader = () => (
      <div style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: 'bold', color: '#166534', marginBottom: '4px' }}>Certec Service</h1>
            <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>Route du Moulin 73</p>
            <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>3977 Granges, Valais</p>
            <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>+41 76 542 57 83</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{
              backgroundColor: facture.est_acompte ? '#eff6ff' : facture.est_facture_solde ? '#f0fdfa' : '#f0fdf4',
              border: `1px solid ${facture.est_acompte ? '#bfdbfe' : facture.est_facture_solde ? '#99f6e4' : '#bbf7d0'}`,
              borderRadius: '8px', padding: '12px', marginBottom: '12px'
            }}>
              <h2 style={{
                fontSize: '18px', fontWeight: 'bold',
                color: facture.est_acompte ? '#1e40af' : facture.est_facture_solde ? '#0f766e' : '#166534',
                marginBottom: '4px'
              }}>
                {facture.est_acompte ? `FACTURE D'ACOMPTE N.${facture.numero_acompte || ''}` : facture.est_facture_solde ? 'FACTURE DE SOLDE' : 'FACTURE'}
              </h2>
              <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>N: {facture.numero_facture || 'N/A'}</p>
              <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>{new Date(facture.date_emission).toLocaleDateString('fr-CH')}</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontWeight: '600', color: '#111827', fontSize: '14px' }}>{client.nom_entreprise}</p>
              {client.contact_nom && (
                <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>{client.contact_nom} {client.contact_prenom || ''}</p>
              )}
              {client.rue && <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>{client.rue}</p>}
              {client.npa && client.ville && (
                <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>{client.npa} {client.ville}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    );

    const renderFirstPage = (rows: TableRow[], isOnlyContentPage: boolean) => (
      <div style={PAGE_STYLE} data-page="main-1">
        {renderHeader()}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', paddingTop: '4px' }}>
          <div style={{ fontSize: '11px', color: '#4b5563' }}>
            <span style={{ fontWeight: '600' }}>Echeance:</span> {new Date(facture.date_echeance).toLocaleDateString('fr-CH')}
          </div>
          <div style={{ fontSize: '11px', color: '#4b5563' }}>
            <span style={{ fontWeight: '600' }}>Conditions:</span> {facture.conditions_paiement || 'Net 10 jours'}
          </div>
        </div>

        {facture.description_travaux && (
          <div style={{ borderTop: '1px solid #d1d5db', paddingTop: '12px', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #16a34a', paddingBottom: '3px' }}>
              Description des travaux
            </h3>
            <p style={{ fontSize: '10px', color: '#374151', whiteSpace: 'pre-wrap' }}>{facture.description_travaux}</p>
          </div>
        )}

        <div style={{ marginBottom: '12px' }}>
          <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #16a34a', paddingBottom: '3px' }}>
            Detail des prestations
          </h3>
          <table style={{ width: '100%', fontSize: '10px', borderCollapse: 'collapse' }}>
            {renderTableHeader()}
            {renderRows(rows)}
            {isOnlyContentPage && renderTotalsFooter()}
          </table>
        </div>

        {isOnlyContentPage && renderBottomSections()}

        <PageFooter pageNum={1} totalPages={totalPages} />
      </div>
    );

    const renderContinuationPage = (rows: TableRow[], pageIdx: number, isLastContentPage: boolean) => (
      <div key={`content-${pageIdx}`} style={PAGE_STYLE} data-page={`main-${pageIdx + 1}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid #e5e7eb' }}>
          <div>
            <h1 style={{ fontSize: '14px', fontWeight: 'bold', color: '#166534' }}>Certec Service</h1>
          </div>
          <div style={{ textAlign: 'right', fontSize: '10px', color: '#4b5563' }}>
            <span style={{ fontWeight: '600' }}>
              {facture.est_acompte ? `FACTURE D'ACOMPTE` : facture.est_facture_solde ? 'FACTURE DE SOLDE' : 'FACTURE'}
            </span> - {facture.numero_facture}
          </div>
        </div>

        <div style={{ marginBottom: '12px' }}>
          <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #16a34a', paddingBottom: '3px' }}>
            Detail des prestations (suite)
          </h3>
          <table style={{ width: '100%', fontSize: '10px', borderCollapse: 'collapse' }}>
            {renderTableHeader()}
            {renderRows(rows)}
            {isLastContentPage && renderTotalsFooter()}
          </table>
        </div>

        {isLastContentPage && renderBottomSections()}

        <PageFooter pageNum={pageIdx + 1} totalPages={totalPages} />
      </div>
    );

    const renderBottomSections = () => (
      <>
        {hasOptions && (
          <div style={{ marginTop: '12px', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #ea580c', paddingBottom: '3px' }}>
              Options / Alternatives (non inclus dans le total)
            </h3>
            {Object.entries(optionsGroupees).map(([titre, options]) => (
              <div key={titre} style={{ marginBottom: '8px' }}>
                <p style={{ fontSize: '10px', fontWeight: '600', color: '#ea580c', marginBottom: '4px', backgroundColor: '#fff7ed', padding: '3px 6px', borderRadius: '3px' }}>
                  {titre}
                </p>
                <table style={{ width: '100%', fontSize: '9px', borderCollapse: 'collapse' }}>
                  <tbody>
                    {options.map((option, idx) => (
                      <tr key={idx} style={{ backgroundColor: '#fffbeb' }}>
                        <td style={{ color: '#374151', padding: '4px 6px', border: '1px solid #fcd34d' }}>{option.designation}</td>
                        <td style={{ color: '#374151', padding: '4px 6px', border: '1px solid #fcd34d', textAlign: 'right', width: '50px' }}>{option.quantite}</td>
                        <td style={{ color: '#374151', padding: '4px 6px', border: '1px solid #fcd34d', textAlign: 'right', width: '65px' }}>{formatPrice(option.prix_unitaire)}</td>
                        <td style={{ color: '#92400e', fontWeight: '600', padding: '4px 6px', border: '1px solid #fcd34d', textAlign: 'right', width: '65px' }}>{formatPrice(option.montant)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}

        {facture.notes && (
          <div style={{ marginBottom: '12px' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #16a34a', paddingBottom: '3px' }}>Notes</h3>
            <p style={{ fontSize: '10px', color: '#374151', whiteSpace: 'pre-wrap' }}>{facture.notes}</p>
          </div>
        )}

        {facture.est_acompte && factureParent && (
          <div style={{ marginBottom: '12px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '8px 10px' }}>
            <p style={{ fontSize: '10px', color: '#1e40af', fontWeight: '600', marginBottom: '3px' }}>Information acompte</p>
            <p style={{ fontSize: '9px', color: '#1e3a5f' }}>
              Ce document constitue une facture d'acompte de {facture.pourcentage_acompte}% relative a la facture {factureParent.numero_facture}. Le solde restant sera facture a la fin des travaux.
            </p>
          </div>
        )}

        {facture.est_facture_solde && factureParent && (
          <div style={{ marginBottom: '12px', backgroundColor: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '6px', padding: '8px 10px' }}>
            <p style={{ fontSize: '10px', color: '#0f766e', fontWeight: '600', marginBottom: '3px' }}>Facture de solde</p>
            <p style={{ fontSize: '9px', color: '#134e4a' }}>
              Ce document constitue la facture de solde relative a la facture {factureParent.numero_facture}. Les acomptes deja regles ont ete deduits du montant total.
            </p>
          </div>
        )}

        {(facture.signature_entreprise || facture.signature_client) && (
          <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #d1d5db' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '8px' }}>Signatures</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              {facture.signature_entreprise && (
                <div>
                  <p style={{ fontSize: '10px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Certec Service</p>
                  <div style={{ border: '1px solid #d1d5db', borderRadius: '4px', padding: '6px', backgroundColor: '#f9fafb', height: '80px' }}>
                    <img src={facture.signature_entreprise} alt="Signature entreprise" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                </div>
              )}
              {facture.signature_client && (
                <div>
                  <p style={{ fontSize: '10px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Client</p>
                  {facture.nom_client_signe && <p style={{ fontSize: '9px', color: '#4b5563', marginBottom: '3px' }}>{facture.nom_client_signe}</p>}
                  <div style={{ border: '1px solid #d1d5db', borderRadius: '4px', padding: '6px', backgroundColor: '#f9fafb', height: '80px' }}>
                    <img src={facture.signature_client} alt="Signature client" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </>
    );

    const renderConditionsPage = () => (
      <div style={PAGE_STYLE} data-page="conditions">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '8px', borderBottom: '1px solid #e5e7eb' }}>
          <h1 style={{ fontSize: '14px', fontWeight: 'bold', color: '#166534' }}>Certec Service</h1>
          <span style={{ fontSize: '10px', color: '#4b5563' }}>{facture.numero_facture}</span>
        </div>

        <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827', marginBottom: '12px', paddingBottom: '8px', borderBottom: '2px solid #16a34a' }}>
          Conditions generales
        </h3>
        <div style={{ fontSize: '9px', color: '#374151', lineHeight: '1.4', whiteSpace: 'pre-line' }}>
          {CONDITIONS_GENERALES}
        </div>

        <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '2px solid #e5e7eb', textAlign: 'center' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', color: '#166534', marginBottom: '10px' }}>
            Merci de votre confiance
          </h2>
          <p style={{ fontSize: '10px', color: '#374151', lineHeight: '1.5', marginBottom: '8px', maxWidth: '90%', marginLeft: 'auto', marginRight: 'auto' }}>
            Nous vous remercions de nous avoir fait confiance pour cette intervention.
            Chez Certec Service, votre satisfaction est notre priorite et nous avons mis tous nos efforts
            pour vous offrir un service de qualite et professionnel.
          </p>
          <p style={{ fontSize: '10px', color: '#374151', lineHeight: '1.5', maxWidth: '90%', marginLeft: 'auto', marginRight: 'auto' }}>
            Nous restons a votre entiere disposition pour tout travail futur ou pour repondre a vos questions.
            N'hesitez pas a nous contacter pour vos prochains besoins en maintenance et intervention technique.
          </p>
        </div>

        <PageFooter pageNum={contentPageCount + 1} totalPages={totalPages} />
      </div>
    );

    const qrDisplayAmount = showCHFConversion
      ? (qrAmount * tauxChange).toFixed(2)
      : qrAmount.toFixed(2);

    const renderQRPage = () => (
      <div style={PAGE_STYLE} data-page="qr-payment">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '8px', borderBottom: '1px solid #e5e7eb' }}>
          <h1 style={{ fontSize: '14px', fontWeight: 'bold', color: '#166534' }}>Certec Service</h1>
          <span style={{ fontSize: '10px', color: '#4b5563' }}>{facture.numero_facture}</span>
        </div>

        <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827', marginBottom: '16px', paddingBottom: '8px', borderBottom: '2px solid #16a34a' }}>
          Bulletin de versement
        </h3>

        <div style={{ border: '1px solid #000', backgroundColor: '#fff' }}>
          <div style={{ display: 'flex' }}>
            <div style={{ width: '62mm', padding: '5mm', borderRight: '1px dashed #000', fontSize: '8pt' }}>
              <p style={{ fontSize: '11pt', fontWeight: 'bold', marginBottom: '3mm' }}>Recepisse</p>
              <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Compte / Payable a</p>
              <p style={{ fontSize: '8pt', lineHeight: '1.4', marginBottom: '3mm' }}>
                CH60 8080 8006 9215 8350 1<br/>Certec Service Sarl<br/>Route du moulin 73<br/>3977 Granges
              </p>
              <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Payable par (nom/adresse)</p>
              <div style={{ border: '1px solid #000', padding: '2mm', minHeight: '20mm', marginBottom: '3mm', fontSize: '8pt' }}>
                {client.nom_entreprise}<br/>
                {client.contact_nom && <>{client.contact_nom} {client.contact_prenom || ''}<br/></>}
                {client.rue}<br/>
                {client.npa} {client.ville}
              </div>
              <div style={{ display: 'flex', gap: '3mm' }}>
                <div>
                  <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Monnaie</p>
                  <p style={{ fontSize: '8pt' }}>CHF</p>
                </div>
                <div>
                  <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Montant</p>
                  <p style={{ fontSize: '10pt', fontWeight: 'bold' }}>{qrDisplayAmount}</p>
                </div>
              </div>
              <div style={{ marginTop: '5mm', borderTop: '1px solid #000', paddingTop: '2mm' }}>
                <p style={{ fontSize: '6pt', textAlign: 'center' }}>Point de depot</p>
              </div>
            </div>

            <div style={{ flex: 1, padding: '5mm', fontSize: '8pt' }}>
              <p style={{ fontSize: '11pt', fontWeight: 'bold', marginBottom: '3mm' }}>Section paiement</p>
              <div style={{ display: 'flex', gap: '5mm' }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Compte / Payable a</p>
                  <p style={{ fontSize: '8pt', lineHeight: '1.4', marginBottom: '3mm' }}>
                    CH60 8080 8006 9215 8350 1<br/>Certec Service Sarl<br/>Route du moulin 73<br/>3977 Granges
                  </p>
                  <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Informations supplementaires</p>
                  <p style={{ fontSize: '8pt', marginBottom: '3mm' }}>Facture {facture.numero_facture}</p>
                  <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Payable par (nom/adresse)</p>
                  <div style={{ border: '1px solid #000', padding: '2mm', minHeight: '20mm', marginBottom: '3mm', fontSize: '8pt' }}>
                    {client.nom_entreprise}<br/>
                    {client.contact_nom && <>{client.contact_nom} {client.contact_prenom || ''}<br/></>}
                    {client.rue}<br/>
                    {client.npa} {client.ville}
                  </div>
                  <div style={{ display: 'flex', gap: '5mm' }}>
                    <div>
                      <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Monnaie</p>
                      <p style={{ fontSize: '10pt' }}>CHF</p>
                    </div>
                    <div>
                      <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Montant</p>
                      <p style={{ fontSize: '12pt', fontWeight: 'bold' }}>{qrDisplayAmount}</p>
                    </div>
                  </div>
                </div>
                <div style={{ width: '46mm', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {qrCodeUrl ? (
                    <img src={qrCodeUrl} alt="QR Code de paiement" style={{ width: '46mm', height: '46mm', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ width: '46mm', height: '46mm', border: '1px solid #ccc', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '8pt', textAlign: 'center', backgroundColor: '#f9fafb' }}>
                      QR Code
                    </div>
                  )}
                  <p style={{ fontSize: '6pt', marginTop: '2mm', textAlign: 'center' }}>Swiss QR Code</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <PageFooter pageNum={totalPages} totalPages={totalPages} />
      </div>
    );

    return (
      <div ref={ref} className="bg-white" style={{ fontFamily: 'Arial, sans-serif', fontSize: '12px', width: '210mm' }} data-pdf-content>
        {renderFirstPage(chunks[0], chunks.length === 1)}
        {chunks.slice(1).map((chunk, idx) => renderContinuationPage(chunk, idx + 1, idx + 1 === chunks.length - 1))}
        {renderConditionsPage()}
        {renderQRPage()}
      </div>
    );
  }
);

FacturePDFTemplate.displayName = 'FacturePDFTemplate';
