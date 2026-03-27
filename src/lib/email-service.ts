import { supabase } from './supabase';
import { generatePDFAsBase64 } from './pdf-utils';

interface SendDocumentEmailParams {
  pdfContainer: HTMLElement;
  document_type: string;
  document_id: string;
  document_numero: string;
  destinataire_email: string;
  destinataire_nom: string;
  montant?: string;
  devise?: string;
  pdf_filename: string;
  jours_retard?: number;
  frais_rappel?: number;
  nouveau_total?: number;
  cci_email?: string;
}

export async function sendDocumentEmail(params: SendDocumentEmailParams): Promise<{ success: boolean; message: string }> {
  if (!params.destinataire_email) {
    return { success: false, message: 'Ce client n\'a pas d\'adresse email' };
  }

  const pdfBase64 = await generatePDFAsBase64(params.pdfContainer);

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  if (!accessToken) {
    return { success: false, message: 'Session expiree, veuillez vous reconnecter' };
  }

  const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-document-email`;

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      document_type: params.document_type,
      document_id: params.document_id,
      document_numero: params.document_numero,
      destinataire_email: params.destinataire_email,
      destinataire_nom: params.destinataire_nom,
      montant: params.montant,
      devise: params.devise,
      pdf_base64: pdfBase64,
      pdf_filename: params.pdf_filename,
      jours_retard: params.jours_retard,
      frais_rappel: params.frais_rappel,
      nouveau_total: params.nouveau_total,
      cci_email: params.cci_email,
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    return { success: false, message: result.error || 'Erreur lors de l\'envoi de l\'email' };
  }

  return { success: true, message: result.message || `Email envoye a ${params.destinataire_email}` };
}
