import { forwardRef, useState, useEffect } from 'react';
import type { Database } from '../lib/database.types';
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
};

interface ChildFactureInfo {
  id: string;
  numero_facture: string;
  montant_ttc: number;
  montant_paye: number;
  statut: string;
  est_acompte?: boolean;
  est_facture_solde?: boolean;
  numero_acompte?: number | null;
  pourcentage_acompte?: number | null;
  date_emission: string;
}

interface PaiementInfo {
  facture_id: string;
  montant: number;
  date_paiement: string;
  methode: string;
}

interface FactureRecapPDFTemplateProps {
  facture: Facture & { rabais_type?: string; rabais_valeur?: number; rabais_description?: string };
  client: Client;
  lignesTravail: LigneTravailFacture[];
  childFactures: ChildFactureInfo[];
  paiements: PaiementInfo[];
}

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

const METHODE_LABELS: Record<string, string> = {
  virement: 'Virement',
  especes: 'Especes',
  carte: 'Carte',
  cheque: 'Cheque',
  twint: 'TWINT',
};

export const FactureRecapPDFTemplate = forwardRef<HTMLDivElement, FactureRecapPDFTemplateProps>(
  ({ facture, client, lignesTravail, childFactures, paiements }, ref) => {
    const [qrCodeUrl, setQrCodeUrl] = useState<string>('');

    const deviseFacture = (facture as any).devise || 'CHF';
    const tauxChange = (facture as any).taux_change || 1;
    const showCHFConversion = deviseFacture !== 'CHF';

    const totalPayeGlobal = childFactures.reduce((sum, cf) => sum + cf.montant_paye, 0);
    const soldeRestant = Math.max(0, facture.montant_ttc - totalPayeGlobal);

    useEffect(() => {
      const generateQR = async () => {
        const montantCHF = showCHFConversion
          ? (soldeRestant * tauxChange).toFixed(2)
          : soldeRestant.toFixed(2);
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
    }, [facture, client, soldeRestant]);

    const formatPrice = (amount: number) => `${amount.toFixed(2)} CHF`;
    const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString('fr-CH');

    const rabaisType = (facture as any).rabais_type || '';
    const rabaisValeur = (facture as any).rabais_valeur || 0;
    const rabaisDescription = (facture as any).rabais_description || '';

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

    const paiementsParFacture = paiements.reduce((acc, p) => {
      if (!acc[p.facture_id]) acc[p.facture_id] = [];
      acc[p.facture_id].push(p);
      return acc;
    }, {} as Record<string, PaiementInfo[]>);

    const totalPages = 2;

    const renderPage1 = () => (
      <div style={PAGE_STYLE} data-page="recap-1">
        <div style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
            <div>
              <h1 style={{ fontSize: '18px', fontWeight: 'bold', color: '#166534', marginBottom: '4px' }}>Certec Service</h1>
              <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>Route du Moulin 73</p>
              <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>3977 Granges, Valais</p>
              <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>+41 76 542 57 83</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ backgroundColor: '#fef3c7', border: '1px solid #fbbf24', borderRadius: '8px', padding: '12px', marginBottom: '12px' }}>
                <h2 style={{ fontSize: '16px', fontWeight: 'bold', color: '#92400e', marginBottom: '4px' }}>
                  RECAPITULATIF
                </h2>
                <p style={{ fontSize: '11px', color: '#92400e', margin: '2px 0' }}>Ref: {facture.numero_facture || 'N/A'}</p>
                <p style={{ fontSize: '11px', color: '#4b5563', margin: '2px 0' }}>{formatDate(facture.date_emission)}</p>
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

        {facture.description_travaux && (
          <div style={{ borderTop: '1px solid #d1d5db', paddingTop: '10px', marginBottom: '10px' }}>
            <h3 style={{ fontSize: '11px', fontWeight: '600', color: '#111827', marginBottom: '4px', borderBottom: '2px solid #f59e0b', paddingBottom: '3px' }}>
              Description des travaux
            </h3>
            <p style={{ fontSize: '10px', color: '#374151', whiteSpace: 'pre-wrap' }}>{facture.description_travaux}</p>
          </div>
        )}

        <div style={{ marginBottom: '10px' }}>
          <h3 style={{ fontSize: '11px', fontWeight: '600', color: '#111827', marginBottom: '4px', borderBottom: '2px solid #f59e0b', paddingBottom: '3px' }}>
            Detail des prestations (facture originale)
          </h3>
          <table style={{ width: '100%', fontSize: '10px', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f3f4f6' }}>
                <th style={thStyle()}>Designation</th>
                <th style={thStyle({ textAlign: 'right', width: '55px' })}>Qte</th>
                <th style={thStyle({ textAlign: 'right', width: '75px' })}>P.U.</th>
                <th style={thStyle({ textAlign: 'right', width: '75px' })}>Total</th>
              </tr>
            </thead>
            <tbody>
              {facture.heures_travail > 0 && (
                <tr>
                  <td style={tdStyle()}>Heures de travail</td>
                  <td style={tdStyle({ textAlign: 'right' })}>{facture.heures_travail}h</td>
                  <td style={tdStyle({ textAlign: 'right' })}>{formatPrice(facture.tarif_horaire_travail)}</td>
                  <td style={tdStyle({ textAlign: 'right', fontWeight: '600' })}>{formatPrice(facture.heures_travail * facture.tarif_horaire_travail)}</td>
                </tr>
              )}
              {distanceKm > 0 && (
                <tr>
                  <td style={tdStyle()}>Deplacement - {getTravelZoneDescription(distanceKm)}</td>
                  <td style={tdStyle({ textAlign: 'right' })}>{distanceKm} km</td>
                  <td style={tdStyle({ textAlign: 'right' })}>-</td>
                  <td style={tdStyle({ textAlign: 'right', fontWeight: '600' })}>{formatPrice(fraisDeplacement)}</td>
                </tr>
              )}
              {lignesTravail.map((ligne) => (
                <tr key={ligne.id}>
                  <td style={tdStyle()}><span style={{ fontWeight: '500' }}>{ligne.type_travail}:</span> {ligne.designation}</td>
                  <td style={tdStyle({ textAlign: 'right' })}>{ligne.quantite}</td>
                  <td style={tdStyle({ textAlign: 'right' })}>{formatPrice(ligne.prix_unitaire)}</td>
                  <td style={tdStyle({ textAlign: 'right', fontWeight: '600' })}>{formatPrice(ligne.montant)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {montantRabais > 0 && (
                <>
                  <tr style={{ backgroundColor: '#f9fafb' }}>
                    <td colSpan={3} style={tdStyle({ textAlign: 'right' })}>Sous-total</td>
                    <td style={tdStyle({ textAlign: 'right', fontWeight: '500' })}>{formatPrice(sousTotal)}</td>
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
                <td colSpan={3} style={tdStyle({ textAlign: 'right', fontWeight: 'bold', fontSize: '11px' })}>TOTAL HT</td>
                <td style={tdStyle({ textAlign: 'right', fontWeight: 'bold', color: '#15803d', fontSize: '12px' })}>{formatPrice(facture.montant_ht)}</td>
              </tr>
              <tr style={{ backgroundColor: '#f9fafb' }}>
                <td colSpan={3} style={tdStyle({ textAlign: 'right' })}>TVA {facture.tva}%</td>
                <td style={tdStyle({ textAlign: 'right', fontWeight: '500' })}>{formatPrice(facture.montant_ttc - facture.montant_ht)}</td>
              </tr>
              <tr style={{ backgroundColor: '#dcfce7' }}>
                <td colSpan={3} style={{ textAlign: 'right', fontWeight: 'bold', padding: '8px', border: '2px solid #16a34a', fontSize: '12px' }}>TOTAL TTC</td>
                <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#166534', fontSize: '14px', padding: '8px', border: '2px solid #16a34a' }}>{formatPrice(facture.montant_ttc)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div style={{ marginTop: '16px' }}>
          <h3 style={{ fontSize: '11px', fontWeight: '600', color: '#111827', marginBottom: '6px', borderBottom: '2px solid #f59e0b', paddingBottom: '3px' }}>
            Historique des paiements
          </h3>
          <table style={{ width: '100%', fontSize: '10px', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#fef3c7' }}>
                <th style={thStyle({ color: '#92400e' })}>Facture</th>
                <th style={thStyle({ color: '#92400e' })}>Type</th>
                <th style={thStyle({ textAlign: 'right', color: '#92400e', width: '80px' })}>Montant</th>
                <th style={thStyle({ textAlign: 'center', color: '#92400e', width: '90px' })}>Date paiement</th>
                <th style={thStyle({ color: '#92400e', width: '70px' })}>Methode</th>
                <th style={thStyle({ textAlign: 'center', color: '#92400e', width: '60px' })}>Statut</th>
              </tr>
            </thead>
            <tbody>
              {childFactures.map((cf) => {
                const cfPaiements = paiementsParFacture[cf.id] || [];
                const isPaid = cf.statut === 'payee';
                const type = cf.est_acompte ? `Acompte n.${cf.numero_acompte || ''}` : cf.est_facture_solde ? 'Solde' : 'Facture';

                if (cfPaiements.length > 0) {
                  return cfPaiements.map((p, idx) => (
                    <tr key={`${cf.id}-${idx}`} style={{ backgroundColor: isPaid ? '#f0fdf4' : '#fffbeb' }}>
                      <td style={tdStyle()}>{cf.numero_facture}</td>
                      <td style={tdStyle()}>{type}</td>
                      <td style={tdStyle({ textAlign: 'right', fontWeight: '600' })}>{formatPrice(p.montant)}</td>
                      <td style={tdStyle({ textAlign: 'center' })}>{formatDate(p.date_paiement)}</td>
                      <td style={tdStyle()}>{METHODE_LABELS[p.methode] || p.methode}</td>
                      <td style={tdStyle({ textAlign: 'center' })}>
                        <span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: '600' }}>
                          Recu
                        </span>
                      </td>
                    </tr>
                  ));
                }

                return (
                  <tr key={cf.id} style={{ backgroundColor: '#fef2f2' }}>
                    <td style={tdStyle()}>{cf.numero_facture}</td>
                    <td style={tdStyle()}>{type}</td>
                    <td style={tdStyle({ textAlign: 'right', fontWeight: '600' })}>{formatPrice(cf.montant_ttc)}</td>
                    <td style={tdStyle({ textAlign: 'center', color: '#9ca3af' })}>-</td>
                    <td style={tdStyle({ color: '#9ca3af' })}>-</td>
                    <td style={tdStyle({ textAlign: 'center' })}>
                      <span style={{ backgroundColor: '#fef2f2', color: '#dc2626', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: '600' }}>
                        En attente
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#dcfce7' }}>
                <td colSpan={2} style={{ textAlign: 'right', fontWeight: 'bold', color: '#166534', padding: '8px', border: '1px solid #d1d5db', fontSize: '11px' }}>Total paye</td>
                <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#166534', padding: '8px', border: '1px solid #d1d5db', fontSize: '12px' }}>{formatPrice(totalPayeGlobal)}</td>
                <td colSpan={3} style={{ border: '1px solid #d1d5db', padding: '8px' }}></td>
              </tr>
              {soldeRestant > 0 && (
                <tr style={{ backgroundColor: '#fef3c7', borderTop: '2px solid #f59e0b' }}>
                  <td colSpan={2} style={{ textAlign: 'right', fontWeight: 'bold', color: '#92400e', padding: '8px', border: '2px solid #f59e0b', fontSize: '12px' }}>SOLDE RESTANT DU</td>
                  <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#92400e', padding: '8px', border: '2px solid #f59e0b', fontSize: '14px' }}>{formatPrice(soldeRestant)}</td>
                  <td colSpan={3} style={{ border: '2px solid #f59e0b', padding: '8px' }}></td>
                </tr>
              )}
              {soldeRestant === 0 && (
                <tr style={{ backgroundColor: '#dcfce7', borderTop: '2px solid #16a34a' }}>
                  <td colSpan={6} style={{ textAlign: 'center', fontWeight: 'bold', color: '#166534', padding: '10px', border: '2px solid #16a34a', fontSize: '12px' }}>
                    FACTURE INTEGRALEMENT REGLEE
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>

        <PageFooter pageNum={1} totalPages={totalPages} />
      </div>
    );

    const qrDisplayAmount = soldeRestant.toFixed(2);

    const renderQRPage = () => (
      <div style={PAGE_STYLE} data-page="recap-qr">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '8px', borderBottom: '1px solid #e5e7eb' }}>
          <h1 style={{ fontSize: '14px', fontWeight: 'bold', color: '#166534' }}>Certec Service</h1>
          <span style={{ fontSize: '10px', color: '#4b5563' }}>Recapitulatif - {facture.numero_facture}</span>
        </div>

        {soldeRestant > 0 ? (
          <>
            <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827', marginBottom: '16px', paddingBottom: '8px', borderBottom: '2px solid #f59e0b' }}>
              Bulletin de versement - Solde restant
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
                      <p style={{ fontSize: '8pt', marginBottom: '3mm' }}>Recapitulatif - {facture.numero_facture}</p>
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
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <div style={{ backgroundColor: '#dcfce7', border: '2px solid #16a34a', borderRadius: '12px', padding: '30px', display: 'inline-block' }}>
              <h3 style={{ fontSize: '20px', fontWeight: 'bold', color: '#166534', marginBottom: '8px' }}>
                Facture integralement reglee
              </h3>
              <p style={{ fontSize: '12px', color: '#15803d' }}>
                Total paye: {formatPrice(totalPayeGlobal)} sur {formatPrice(facture.montant_ttc)}
              </p>
            </div>
          </div>
        )}

        <div style={{ marginTop: '30px', backgroundColor: '#fffbeb', border: '1px solid #fbbf24', borderRadius: '8px', padding: '12px' }}>
          <p style={{ fontSize: '10px', color: '#92400e', fontWeight: '600', marginBottom: '4px' }}>Ce document est un recapitulatif</p>
          <p style={{ fontSize: '9px', color: '#78350f' }}>
            Ce document resume l'ensemble des factures et paiements lies a la facture originale {facture.numero_facture}.
            Il est fourni a titre informatif et d'archivage. Les factures d'acompte et de solde restent les documents de reference pour la comptabilite.
          </p>
        </div>

        <PageFooter pageNum={totalPages} totalPages={totalPages} />
      </div>
    );

    return (
      <div ref={ref} className="bg-white" style={{ fontFamily: 'Arial, sans-serif', fontSize: '12px', width: '210mm' }} data-pdf-content>
        {renderPage1()}
        {renderQRPage()}
      </div>
    );
  }
);

FactureRecapPDFTemplate.displayName = 'FactureRecapPDFTemplate';
