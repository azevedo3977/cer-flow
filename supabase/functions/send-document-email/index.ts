import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface EmailRequest {
  document_type: string;
  document_id: string;
  document_numero: string;
  destinataire_email: string;
  destinataire_nom: string;
  montant?: string;
  devise?: string;
  pdf_base64: string;
  pdf_filename: string;
  jours_retard?: number;
  frais_rappel?: number;
  nouveau_total?: number;
  cci_email?: string;
}

function getEmailContent(req: EmailRequest): { subject: string; html: string } {
  const signature = `
    <div style="margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;">
      <p style="margin:0;font-weight:600;color:#2d5f3f;">Certec Service Sarl</p>
      <p style="margin:2px 0;">Route du Moulin 73, 3977 Granges, Valais</p>
      <p style="margin:2px 0;">Tel: +41 76 542 57 83</p>
      <p style="margin:2px 0;">Email: info@certecservice.ch</p>
    </div>
  `;

  const devise = req.devise || "CHF";

  switch (req.document_type) {
    case "facture":
      return {
        subject: `Facture ${req.document_numero} - Certec Service`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;">
            <div style="background:#2d5f3f;padding:24px;border-radius:8px 8px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Certec Service</h1>
            </div>
            <div style="padding:24px;background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
              <p>Bonjour,</p>
              <p>Nous vous remercions pour votre confiance.</p>
              <p>Veuillez trouver ci-joint notre facture <strong>${req.document_numero}</strong> d'un montant de <strong>${req.montant} ${devise}</strong>.</p>
              <p>Nous restons a votre entiere disposition pour toute question.</p>
              <p>Cordialement,</p>
              ${signature}
            </div>
          </div>
        `,
      };

    case "devis":
      return {
        subject: `Devis ${req.document_numero} - Certec Service`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;">
            <div style="background:#2d5f3f;padding:24px;border-radius:8px 8px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Certec Service</h1>
            </div>
            <div style="padding:24px;background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
              <p>Bonjour,</p>
              <p>Nous vous remercions pour votre demande de devis.</p>
              <p>Veuillez trouver ci-joint notre devis <strong>${req.document_numero}</strong> d'un montant de <strong>${req.montant} ${devise}</strong>.</p>
              <p>Nous restons a votre entiere disposition pour toute question, modification ou information complementaire.</p>
              <p>Cordialement,</p>
              ${signature}
            </div>
          </div>
        `,
      };

    case "rapport":
      return {
        subject: `Rapport d'intervention ${req.document_numero} - Certec Service`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;">
            <div style="background:#2d5f3f;padding:24px;border-radius:8px 8px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Certec Service</h1>
            </div>
            <div style="padding:24px;background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
              <p>Bonjour,</p>
              <p>Nous vous remercions pour votre confiance.</p>
              <p>Veuillez trouver ci-joint notre rapport d'intervention <strong>${req.document_numero}</strong>.</p>
              <p>Nous restons a votre entiere disposition pour toute question, modification ou travaux supplementaires.</p>
              <p>Cordialement,</p>
              ${signature}
            </div>
          </div>
        `,
      };

    case "rappel_1":
      return {
        subject: `Rappel de paiement - Facture ${req.document_numero} - Certec Service`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;">
            <div style="background:#d97706;padding:24px;border-radius:8px 8px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Rappel de paiement</h1>
            </div>
            <div style="padding:24px;background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
              <p>Bonjour,</p>
              <p>Sauf erreur de notre part, nous constatons que le reglement de notre facture <strong>${req.document_numero}</strong> d'un montant de <strong>${req.montant} ${devise}</strong> n'a pas encore ete receptionne.</p>
              <p>Il s'agit peut-etre d'un simple oubli. Nous vous prions de bien vouloir regulariser cette situation dans un delai de <strong>10 jours</strong>.</p>
              <p>Si votre paiement et ce message se sont croises, veuillez ne pas en tenir compte.</p>
              <p>Vous trouverez ci-joint le detail du rappel.</p>
              <p>Cordialement,</p>
              ${signature}
            </div>
          </div>
        `,
      };

    case "rappel_2":
      return {
        subject: `SECOND RAPPEL - Facture ${req.document_numero} - Certec Service`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;">
            <div style="background:#dc2626;padding:24px;border-radius:8px 8px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Second rappel de paiement</h1>
            </div>
            <div style="padding:24px;background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
              <p>Bonjour,</p>
              <p>Malgre notre precedent rappel, nous constatons que le reglement de notre facture <strong>${req.document_numero}</strong> n'a toujours pas ete receptionne.</p>
              <p>Cette facture est en retard de <strong>${req.jours_retard} jours</strong>. Des frais de rappel de <strong>${req.frais_rappel?.toFixed(2)} CHF</strong> ont ete ajoutes, portant le nouveau total a <strong>${req.nouveau_total?.toFixed(2)} ${devise}</strong>.</p>
              <p>Nous vous prions de proceder au reglement dans un <strong>delai de 10 jours</strong>. A defaut, nous serons contraints d'engager des procedures de recouvrement.</p>
              <p>Vous trouverez ci-joint le detail du rappel.</p>
              <p>Cordialement,</p>
              ${signature}
            </div>
          </div>
        `,
      };

    default:
      return {
        subject: `Document ${req.document_numero} - Certec Service`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827;">
            <div style="background:#2d5f3f;padding:24px;border-radius:8px 8px 0 0;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Certec Service</h1>
            </div>
            <div style="padding:24px;background:#fff;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
              <p>Bonjour,</p>
              <p>Veuillez trouver ci-joint le document <strong>${req.document_numero}</strong>.</p>
              <p>Cordialement,</p>
              ${signature}
            </div>
          </div>
        `,
      };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          error: "RESEND_API_KEY non configure. Contactez l'administrateur.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Non autorise" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user }, error: authError } = await anonClient.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Non autorise" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: EmailRequest = await req.json();

    if (!body.destinataire_email || !body.pdf_base64 || !body.pdf_filename) {
      return new Response(
        JSON.stringify({ error: "Parametres manquants: destinataire_email, pdf_base64, pdf_filename" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: logEntry, error: logError } = await supabase
      .from("emails_log")
      .insert({
        document_type: body.document_type,
        document_id: body.document_id,
        document_numero: body.document_numero,
        destinataire_email: body.destinataire_email,
        destinataire_nom: body.destinataire_nom || "",
        expediteur_email: "info@certecservice.ch",
        sujet: "",
        statut: "en_cours",
        created_by: user.id,
        pdf_filename: body.pdf_filename,
        jours_retard: body.jours_retard || null,
        frais_rappel: body.frais_rappel || null,
        nouveau_total: body.nouveau_total || null,
        cci_email: body.cci_email || null,
      })
      .select("id")
      .single();

    if (logError) {
      console.error("Error creating log:", logError);
    }

    const { subject, html } = getEmailContent(body);

    if (logEntry) {
      await supabase
        .from("emails_log")
        .update({ sujet: subject })
        .eq("id", logEntry.id);
    }

    const pdfBuffer = Uint8Array.from(atob(body.pdf_base64), (c) => c.charCodeAt(0));

    const resendPayload: Record<string, unknown> = {
      from: "Certec Service <info@certecservice.ch>",
      to: [body.destinataire_email],
      subject,
      html,
      attachments: [
        {
          filename: body.pdf_filename,
          content: body.pdf_base64,
          type: "application/pdf",
        },
      ],
    };

    if (body.cci_email) {
      resendPayload.bcc = [body.cci_email];
    }

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(resendPayload),
    });

    const resendData = await resendRes.json();

    if (!resendRes.ok) {
      const errorMsg = resendData?.message || resendData?.error || "Erreur Resend inconnue";

      if (logEntry) {
        await supabase
          .from("emails_log")
          .update({ statut: "echec", erreur: errorMsg })
          .eq("id", logEntry.id);
      }

      return new Response(
        JSON.stringify({ error: `Echec envoi email: ${errorMsg}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (logEntry) {
      await supabase
        .from("emails_log")
        .update({ statut: "envoye" })
        .eq("id", logEntry.id);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Email envoye a ${body.destinataire_email}`,
        resend_id: resendData.id,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Edge function error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Erreur interne" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
