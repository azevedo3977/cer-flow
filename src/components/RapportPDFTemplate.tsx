import { forwardRef } from 'react';
import type { Database } from '../lib/database.types';
import { CONDITIONS_GENERALES } from '../constants/conditions';
import { calculateTravelFee, getTravelZoneDescription } from '../lib/travel-fees';
import { PAGE_STYLE, FOOTER_STYLE } from '../lib/pdf-utils';

type Rapport = Database['public']['Tables']['rapports_travail']['Row'];
type Client = Database['public']['Tables']['clients']['Row'];
type LigneTravail = Database['public']['Tables']['lignes_travail_rapport']['Row'];

interface LigneOption {
  titre_option: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  montant: number;
}

interface RapportPDFTemplateProps {
  rapport: Rapport & { rabais_type?: string; rabais_valeur?: number; rabais_description?: string };
  client: Client;
  lignesTravail: LigneTravail[];
  lignesOptions?: LigneOption[];
}

interface TableRow {
  key: string;
  designation: React.ReactNode;
  qte: string;
  pu: string;
  total: string;
}

const MAX_ROWS_FIRST_PAGE = 16;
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

export const RapportPDFTemplate = forwardRef<HTMLDivElement, RapportPDFTemplateProps>(
  ({ rapport, client, lignesTravail, lignesOptions = [] }, ref) => {
    const isDevis = rapport.type === 'devis';
    const heuresTravail = rapport.heures_travail || 0;
    const distanceKm = (rapport as any).distance_km || 0;
    const tarifTravail = rapport.tarif_horaire_travail || 0;
    const fraisDeplacement = (rapport as any).frais_deplacement || calculateTravelFee(distanceKm);

    const montantHeures = (heuresTravail * tarifTravail) + fraisDeplacement;
    const montantLignes = lignesTravail.reduce((sum, ligne) => sum + ligne.montant, 0);
    const sousTotal = montantHeures + montantLignes;

    const rabaisType = (rapport as any).rabais_type || '';
    const rabaisValeur = (rapport as any).rabais_valeur || 0;
    const rabaisDescription = (rapport as any).rabais_description || '';

    let montantRabais = 0;
    if (rabaisType === 'pourcentage' && rabaisValeur > 0) {
      montantRabais = sousTotal * (rabaisValeur / 100);
    } else if (rabaisType === 'montant' && rabaisValeur > 0) {
      montantRabais = rabaisValeur;
    }

    const montantTotal = sousTotal - montantRabais;

    const optionsGroupees = lignesOptions.reduce((acc, option) => {
      if (!acc[option.titre_option]) acc[option.titre_option] = [];
      acc[option.titre_option].push(option);
      return acc;
    }, {} as Record<string, LigneOption[]>);

    const allRows: TableRow[] = [];
    if (heuresTravail > 0) {
      allRows.push({
        key: 'heures',
        designation: 'Heures de travail',
        qte: `${heuresTravail}h`,
        pu: tarifTravail.toFixed(2),
        total: (heuresTravail * tarifTravail).toFixed(2),
      });
    }
    if (distanceKm > 0) {
      allRows.push({
        key: 'deplacement',
        designation: `Deplacement - ${getTravelZoneDescription(distanceKm)}`,
        qte: `${distanceKm} km`,
        pu: '-',
        total: fraisDeplacement.toFixed(2),
      });
    }
    lignesTravail.forEach((ligne) => {
      allRows.push({
        key: ligne.id,
        designation: <><span style={{ fontWeight: '500' }}>{ligne.type_travail}:</span> {ligne.designation}</>,
        qte: `${ligne.quantite}`,
        pu: ligne.prix_unitaire.toFixed(2),
        total: ligne.montant.toFixed(2),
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
    const totalPages = contentPageCount + 1;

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
              <td style={tdStyle({ textAlign: 'right', fontWeight: '500', color: '#111827' })}>{sousTotal.toFixed(2)}</td>
            </tr>
            <tr style={{ backgroundColor: '#fef2f2' }}>
              <td colSpan={3} style={tdStyle({ textAlign: 'right', color: '#dc2626' })}>
                Rabais {rabaisType === 'pourcentage' ? `(${rabaisValeur}%)` : ''} {rabaisDescription ? `- ${rabaisDescription}` : ''}
              </td>
              <td style={tdStyle({ textAlign: 'right', color: '#dc2626', fontWeight: '600' })}>-{montantRabais.toFixed(2)}</td>
            </tr>
          </>
        )}
        <tr style={{ backgroundColor: '#f0fdf4' }}>
          <td colSpan={3} style={tdStyle({ textAlign: 'right', fontWeight: 'bold', color: '#111827', fontSize: '11px' })}>TOTAL HT</td>
          <td style={tdStyle({ textAlign: 'right', fontWeight: 'bold', color: '#15803d', fontSize: '12px' })}>{montantTotal.toFixed(2)}</td>
        </tr>
        <tr style={{ backgroundColor: '#f9fafb' }}>
          <td colSpan={3} style={tdStyle({ textAlign: 'right' })}>TVA 8.1%</td>
          <td style={tdStyle({ textAlign: 'right', fontWeight: '500', color: '#111827' })}>{(montantTotal * 0.081).toFixed(2)}</td>
        </tr>
        <tr style={{ backgroundColor: '#dcfce7' }}>
          <td colSpan={3} style={{ textAlign: 'right', fontWeight: 'bold', color: '#111827', padding: '8px', border: '2px solid #16a34a', fontSize: '12px' }}>TOTAL TTC</td>
          <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#166534', fontSize: '14px', padding: '8px', border: '2px solid #16a34a' }}>{(montantTotal * 1.081).toFixed(2)}</td>
        </tr>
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
            <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '12px', marginBottom: '12px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 'bold', color: '#166534', marginBottom: '4px' }}>
                {isDevis ? 'DEVIS' : 'RAPPORT'}
              </h2>
              <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>N: {rapport.numero_rapport || 'N/A'}</p>
              <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>
                {new Date(rapport.date_intervention).toLocaleDateString('fr-CH')}
              </p>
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
                        <td style={{ color: '#374151', padding: '4px 6px', border: '1px solid #fcd34d', textAlign: 'right', width: '65px' }}>{option.prix_unitaire.toFixed(2)}</td>
                        <td style={{ color: '#92400e', fontWeight: '600', padding: '4px 6px', border: '1px solid #fcd34d', textAlign: 'right', width: '65px' }}>{option.montant.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}

        {!isDevis && rapport.problemes_rencontres && (
          <div style={{ marginBottom: '12px' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #16a34a', paddingBottom: '3px' }}>
              Problemes rencontres
            </h3>
            <p style={{ fontSize: '10px', color: '#374151', whiteSpace: 'pre-wrap' }}>{rapport.problemes_rencontres}</p>
          </div>
        )}

        {rapport.recommandations && (
          <div style={{ marginBottom: '12px' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #16a34a', paddingBottom: '3px' }}>
              Recommandations
            </h3>
            <p style={{ fontSize: '10px', color: '#374151', whiteSpace: 'pre-wrap' }}>{rapport.recommandations}</p>
          </div>
        )}

        {!isDevis && (rapport.signature_technicien || rapport.signature_client_data) && (
          <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #d1d5db' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '8px' }}>Signatures</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              {rapport.signature_technicien && (
                <div>
                  <p style={{ fontSize: '10px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Technicien</p>
                  <div style={{ border: '1px solid #d1d5db', borderRadius: '4px', padding: '6px', backgroundColor: '#f9fafb', height: '80px' }}>
                    <img src={rapport.signature_technicien} alt="Signature technicien" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                </div>
              )}
              {rapport.signature_client_data && (
                <div>
                  <p style={{ fontSize: '10px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Client</p>
                  {rapport.nom_client_signe && <p style={{ fontSize: '9px', color: '#4b5563', marginBottom: '3px' }}>{rapport.nom_client_signe}</p>}
                  <div style={{ border: '1px solid #d1d5db', borderRadius: '4px', padding: '6px', backgroundColor: '#f9fafb', height: '80px' }}>
                    <img src={rapport.signature_client_data} alt="Signature client" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </>
    );

    const renderFirstPage = (rows: TableRow[], isOnlyContentPage: boolean) => (
      <div style={PAGE_STYLE} data-page="main-1">
        {renderHeader()}

        <div style={{ borderTop: '1px solid #d1d5db', paddingTop: '12px', marginBottom: '12px' }}>
          <h3 style={{ fontSize: '12px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #16a34a', paddingBottom: '3px' }}>
            Description des travaux
          </h3>
          <p style={{ fontSize: '10px', color: '#374151', whiteSpace: 'pre-wrap' }}>{rapport.description_travaux}</p>
        </div>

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
          <h1 style={{ fontSize: '14px', fontWeight: 'bold', color: '#166534' }}>Certec Service</h1>
          <div style={{ textAlign: 'right', fontSize: '10px', color: '#4b5563' }}>
            <span style={{ fontWeight: '600' }}>{isDevis ? 'DEVIS' : 'RAPPORT'}</span> - {rapport.numero_rapport}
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

    const renderConditionsPage = () => (
      <div style={PAGE_STYLE} data-page="conditions">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '8px', borderBottom: '1px solid #e5e7eb' }}>
          <h1 style={{ fontSize: '14px', fontWeight: 'bold', color: '#166534' }}>Certec Service</h1>
          <span style={{ fontSize: '10px', color: '#4b5563' }}>{rapport.numero_rapport}</span>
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

        <PageFooter pageNum={totalPages} totalPages={totalPages} />
      </div>
    );

    return (
      <div ref={ref} className="bg-white" style={{ fontFamily: 'Arial, sans-serif', fontSize: '12px', width: '210mm' }} data-pdf-content>
        {renderFirstPage(chunks[0], chunks.length === 1)}
        {chunks.slice(1).map((chunk, idx) => renderContinuationPage(chunk, idx + 1, idx + 1 === chunks.length - 1))}
        {renderConditionsPage()}
      </div>
    );
  }
);

RapportPDFTemplate.displayName = 'RapportPDFTemplate';
