import React, { forwardRef, useEffect, useState } from 'react';
import type { Database } from '../lib/database.types';
import { generateSwissQRCode } from '../lib/swissqr';
import { PAGE_STYLE, FOOTER_STYLE } from '../lib/pdf-utils';

type Facture = Database['public']['Tables']['factures']['Row'] & {
  date_premier_rappel?: string | null;
  date_deuxieme_rappel?: string | null;
  nombre_rappels?: number;
  frais_rappel?: number;
};
type Client = Database['public']['Tables']['clients']['Row'] & {
  civilite?: string | null;
};

interface FactureWithClient extends Facture {
  clients?: Client;
}

interface RappelPDFTemplateProps {
  facture: FactureWithClient;
  typeRappel: 'premier' | 'deuxieme';
}

export const RappelPDFTemplate = forwardRef<HTMLDivElement, RappelPDFTemplateProps>(
  ({ facture, typeRappel }, ref) => {
    const client = facture.clients;
    const [qrCode, setQrCode] = useState<string>('');
    const today = new Date();
    const dateEmission = new Date(facture.date_emission);
    const dateEcheance = new Date(facture.date_echeance);
    const joursRetard = Math.ceil((today.getTime() - dateEcheance.getTime()) / (1000 * 60 * 60 * 24));

    const montantDu = facture.montant_ttc - facture.montant_paye;
    const fraisRappel = typeRappel === 'deuxieme' ? 30 : 0;
    const totalAvecFrais = montantDu + fraisRappel;

    useEffect(() => {
      const generateQR = async () => {
        if (!client) return;
        const qrData = await generateSwissQRCode({
          amount: totalAvecFrais.toFixed(2),
          currency: facture.devise || 'CHF',
          debtorName: client.nom_entreprise || '',
          debtorAddress: client.adresse || '',
          debtorPostalCode: client.code_postal || '',
          debtorCity: client.ville || '',
          reference: facture.numero_facture,
        });
        setQrCode(qrData);
      };
      generateQR();
    }, [totalAvecFrais, facture.devise, facture.numero_facture, client]);

    const texteRappel = typeRappel === 'premier' ? {
      titre: 'RAPPEL AIMABLE DE PAIEMENT',
      introduction: 'Nous vous remercions pour votre confiance et espérons que nos prestations vous ont donné entière satisfaction.',
      corps: [
        'Selon nos dossiers, le paiement de la facture ci-dessous n\'a pas encore été réceptionné à ce jour. Il s\'agit peut-être d\'un simple oubli de votre part.',
        'Nous vous prions de bien vouloir régulariser cette situation dans les meilleurs délais, si ce n\'est déjà fait.',
        'Si votre paiement et ce courrier se sont croisés, veuillez ne pas tenir compte du présent rappel.'
      ],
      delai: 'Nous vous remercions de procéder au règlement sous 10 jours.',
      conclusion: 'En vous remerciant par avance de votre compréhension, nous restons à votre entière disposition pour toute question.'
    } : {
      titre: 'SECOND RAPPEL DE PAIEMENT',
      introduction: 'Malgré notre précédent rappel, nous constatons que le paiement de la facture ci-dessous n\'a toujours pas été réceptionné.',
      corps: [
        'Nous attirons votre attention sur le fait que cette facture est en souffrance depuis maintenant ' + joursRetard + ' jours.',
        'Si vous rencontrez des difficultés pour honorer cette facture, nous vous invitons à prendre contact avec nous afin de trouver ensemble une solution.',
        'À défaut de règlement sous 10 jours, nous serons dans l\'obligation d\'ajouter des frais de rappel de 30 CHF à votre facture et d\'entreprendre les démarches nécessaires pour recouvrer cette créance.'
      ],
      delai: 'Dernier délai de paiement: 10 jours',
      conclusion: 'Nous espérons vivement ne pas avoir à recourir à ces mesures et comptons sur votre prompte régularisation.'
    };

    if (!client) {
      return <div ref={ref}>Erreur: Client non trouvé</div>;
    }

    return (
      <div ref={ref}>
        <div data-page="1" style={{ ...PAGE_STYLE, padding: '12mm 20mm', fontFamily: 'Arial, sans-serif', fontSize: '9.5pt', lineHeight: '1.35', color: '#000' }}>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12mm' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <svg width="40" height="40" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 8C4 8 8 6 12 8C16 10 16 14 12 16C8 18 8 22 12 24C16 26 20 24 20 24" stroke="#2d5f3f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 8C12 8 16 6 20 8C24 10 24 14 20 16C16 18 16 22 20 24C24 26 28 24 28 24" stroke="#2d5f3f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.7"/>
                <circle cx="4" cy="8" r="2" fill="#2d5f3f"/>
                <circle cx="28" cy="24" r="2" fill="#2d5f3f"/>
              </svg>
              <div>
                <div style={{ fontSize: '18pt', fontWeight: 'bold', color: '#2d5f3f' }}>CERTEC SERVICE</div>
                <div style={{ fontSize: '8pt', marginTop: '4px' }}>Route du Moulin 73, 3977 Granges, Valais</div>
                <div style={{ fontSize: '8pt' }}>Tél: +41 76 542 57 83 - info@certecservice.ch</div>
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '8pt' }}>
              <div>Date: {today.toLocaleDateString('fr-CH')}</div>
            </div>
          </div>

          <div style={{ marginBottom: '10mm' }}>
            <div style={{ fontSize: '9pt', fontWeight: 'bold', marginBottom: '2px' }}>{client.nom_entreprise || 'N/A'}</div>
            {client.contact_nom && (
              <div style={{ fontSize: '9pt' }}>
                {client.contact_prenom ? `${client.contact_prenom} ` : ''}{client.contact_nom}
              </div>
            )}
            {client.adresse && <div style={{ fontSize: '9pt' }}>{client.adresse}</div>}
            {(client.code_postal || client.ville) && (
              <div style={{ fontSize: '9pt' }}>{client.code_postal} {client.ville}</div>
            )}
          </div>

          <div style={{ marginBottom: '6mm', textAlign: 'center' }}>
            <div style={{ fontSize: '14pt', fontWeight: 'bold', color: typeRappel === 'premier' ? '#d97706' : '#dc2626', textTransform: 'uppercase', marginBottom: '2mm' }}>
              {texteRappel.titre}
            </div>
            <div style={{ fontSize: '9.5pt', color: '#666' }}>
              Concerne : Facture N° {facture.numero_facture}
            </div>
          </div>

          <div style={{ marginBottom: '5mm' }}>
            {client.contact_nom && (
              <p style={{ margin: '0 0 3mm 0' }}>
                {client.civilite || 'Monsieur'} {client.contact_prenom ? `${client.contact_prenom} ` : ''}{client.contact_nom},
              </p>
            )}
            <p style={{ margin: '0 0 3mm 0' }}>{texteRappel.introduction}</p>
            {texteRappel.corps.map((paragraphe, index) => (
              <p key={index} style={{ margin: '0 0 3mm 0' }}>{paragraphe}</p>
            ))}
          </div>

          <div style={{ border: '1.5px solid #2d5f3f', borderRadius: '6px', padding: '3mm 4mm', marginBottom: '5mm', backgroundColor: '#f9fafb' }}>
            <div style={{ fontSize: '10pt', fontWeight: 'bold', marginBottom: '2mm', color: '#2d5f3f' }}>
              Details de la facture
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9pt' }}>
              <tbody>
                <tr>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb' }}>Numero de facture:</td>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb', textAlign: 'right', fontWeight: 'bold' }}>
                    {facture.numero_facture}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb' }}>Date d'emission:</td>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb', textAlign: 'right' }}>
                    {dateEmission.toLocaleDateString('fr-CH')}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb' }}>Date d'echeance:</td>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb', textAlign: 'right', color: '#dc2626', fontWeight: 'bold' }}>
                    {dateEcheance.toLocaleDateString('fr-CH')}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb' }}>Jours de retard:</td>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb', textAlign: 'right', color: '#dc2626', fontWeight: 'bold' }}>
                    {joursRetard} jours
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb' }}>Montant facture:</td>
                  <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb', textAlign: 'right' }}>
                    {facture.montant_ttc.toFixed(2)} CHF
                  </td>
                </tr>
                {facture.montant_paye > 0 && (
                  <tr>
                    <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb' }}>Montant deja paye:</td>
                    <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb', textAlign: 'right', color: '#059669' }}>
                      -{facture.montant_paye.toFixed(2)} CHF
                    </td>
                  </tr>
                )}
                {typeRappel === 'deuxieme' && fraisRappel > 0 && (
                  <tr>
                    <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb' }}>Frais de rappel:</td>
                    <td style={{ padding: '1.5mm 0', borderBottom: '1px solid #e5e7eb', textAlign: 'right', color: '#dc2626' }}>
                      +{fraisRappel.toFixed(2)} CHF
                    </td>
                  </tr>
                )}
                <tr>
                  <td style={{ padding: '2mm 0', fontSize: '11pt', fontWeight: 'bold' }}>
                    {typeRappel === 'deuxieme' ? 'MONTANT TOTAL DU:' : 'MONTANT DU:'}
                  </td>
                  <td style={{ padding: '2mm 0', textAlign: 'right', fontSize: '13pt', fontWeight: 'bold', color: '#dc2626' }}>
                    {totalAvecFrais.toFixed(2)} CHF
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ backgroundColor: typeRappel === 'premier' ? '#fef3c7' : '#fee2e2', border: `1.5px solid ${typeRappel === 'premier' ? '#f59e0b' : '#dc2626'}`, borderRadius: '6px', padding: '3mm 4mm', marginBottom: '5mm' }}>
            <div style={{ fontSize: '9.5pt', fontWeight: 'bold', marginBottom: '1mm', color: typeRappel === 'premier' ? '#92400e' : '#7f1d1d' }}>
              {texteRappel.delai}
            </div>
            {typeRappel === 'deuxieme' && (
              <div style={{ fontSize: '8.5pt', color: '#7f1d1d', fontStyle: 'italic' }}>
                Passe ce delai, des frais supplementaires seront ajoutes et des procedures de recouvrement seront engagees.
              </div>
            )}
          </div>

          <div style={{ marginBottom: '5mm' }}>
            <p style={{ margin: '0 0 2mm 0' }}>{texteRappel.conclusion}</p>
            <p style={{ margin: '0 0 2mm 0', fontSize: '9pt' }}>
              Si vous avez deja effectue le paiement, veuillez ne pas tenir compte de ce rappel et accepter nos excuses pour ce desagrement.
            </p>
          </div>

          <div style={{ marginBottom: '5mm' }}>
            <div style={{ fontSize: '10pt', fontWeight: 'bold', marginBottom: '2mm', color: '#2d5f3f' }}>
              Coordonnees bancaires
            </div>
            <div style={{ fontSize: '8.5pt' }}>
              <div>Banque: Raiffeisen | IBAN: CH52 8080 8004 2448 9845 6</div>
              <div>Beneficiaire: Certec Service Sarl | Reference: {facture.numero_facture}</div>
            </div>
          </div>

          <div style={FOOTER_STYLE}>
            <p style={{ margin: '0', fontSize: '7.5pt' }}>
              Certec Service Sarl - Route du Moulin 73, 3977 Granges - Tel: +41 76 542 57 83 - info@certecservice.ch
            </p>
          </div>
        </div>

        <div data-page="2" style={{ ...PAGE_STYLE, fontFamily: 'Arial, sans-serif', fontSize: '12px', color: '#000' }}>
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
                  {(client as any).rue || client.adresse}<br/>
                  {(client as any).npa || client.code_postal} {client.ville}
                </div>
                <div style={{ display: 'flex', gap: '3mm' }}>
                  <div>
                    <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Monnaie</p>
                    <p style={{ fontSize: '8pt' }}>CHF</p>
                  </div>
                  <div>
                    <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Montant</p>
                    <p style={{ fontSize: '10pt', fontWeight: 'bold' }}>{totalAvecFrais.toFixed(2)}</p>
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
                      {(client as any).rue || client.adresse}<br/>
                      {(client as any).npa || client.code_postal} {client.ville}
                    </div>
                    <div style={{ display: 'flex', gap: '5mm' }}>
                      <div>
                        <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Monnaie</p>
                        <p style={{ fontSize: '10pt' }}>CHF</p>
                      </div>
                      <div>
                        <p style={{ fontSize: '6pt', fontWeight: 'bold', marginBottom: '1mm' }}>Montant</p>
                        <p style={{ fontSize: '12pt', fontWeight: 'bold' }}>{totalAvecFrais.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                  <div style={{ width: '46mm', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    {qrCode ? (
                      <img src={qrCode} alt="QR Code de paiement" style={{ width: '46mm', height: '46mm', objectFit: 'contain' }} />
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

          <div style={FOOTER_STYLE}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>CERTEC Service Sarl - Route du Moulin 73, 3977 Granges - TVA: CHE-195.047.590</span>
              <span>Page 2/2</span>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

RappelPDFTemplate.displayName = 'RappelPDFTemplate';
