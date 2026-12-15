// Supabase Edge Function — crée et active une demande Yousign v3.
// Secrets requis : SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
// YOUSIGN_API_KEY et (optionnel) YOUSIGN_API_BASE_URL=https://api.yousign.app/v3
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const apiBase = (Deno.env.get('YOUSIGN_API_BASE_URL') || 'https://api.yousign.app/v3').replace(/\/$/, '');

async function yousign(path: string, init: RequestInit = {}) {
  const key = Deno.env.get('YOUSIGN_API_KEY');
  if (!key) throw new Error('Secret YOUSIGN_API_KEY manquant.');
  const response = await fetch(`${apiBase}${path}`, { ...init, headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', ...(init.headers || {}) } });
  if (!response.ok) throw new Error(`Yousign ${response.status}: ${(await response.text()).slice(0, 1200)}`);
  return response;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const auth = req.headers.get('Authorization') || '';
    if (!auth.startsWith('Bearer ')) return json({ error: 'Authentification requise.' }, 401);
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return json({ error: 'Session invalide.' }, 401);
    const input = await req.json();
    const { missionId, pdfBase64, filename, signer, signatureField } = input;
    if (!missionId || !pdfBase64 || !signer?.email || !signer?.firstName || !signer?.lastName) return json({ error: 'missionId, PDF et identité complète du signataire requis.' }, 400);
    if (!signatureField || !Number.isInteger(signatureField.page) || signatureField.page < 1 || !Number.isFinite(signatureField.x) || !Number.isFinite(signatureField.y)) return json({ error: 'Position du champ de signature requise (page, x, y en points Yousign).' }, 400);
    const { data: mission, error: missionError } = await supabase.from('missions').select('id, reference, status, recipient_email').eq('id', missionId).maybeSingle();
    if (missionError || !mission) return json({ error: 'Mission inaccessible ou introuvable.' }, 404);
    if (mission.status !== 'approved') return json({ error: 'Seule une lettre validée peut être transmise à la signature.' }, 409);
    if (mission.recipient_email && mission.recipient_email.toLowerCase() !== signer.email.toLowerCase()) return json({ error: 'Le signataire doit correspondre au destinataire enregistré.' }, 409);

    const created = await yousign('/signature_requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `Lettre de mission ${mission.reference || mission.id}`, delivery_mode: 'email', timezone: 'Europe/Paris', audit_trail_locale: 'fr', external_id: mission.id }) });
    const request = await created.json();
    const binary = Uint8Array.from(atob(pdfBase64.replace(/^data:application\/pdf;base64,/, '')), c => c.charCodeAt(0));
    if (binary.byteLength > 15 * 1024 * 1024) throw new Error('PDF trop volumineux (limite Novacab : 15 Mo).');
    const form = new FormData();
    form.append('file', new Blob([binary], { type: 'application/pdf' }), String(filename || `lettre-mission-${mission.reference || mission.id}.pdf`).replace(/[^\w.() -]/g, '_'));
    form.append('nature', 'signable_document');
    const uploaded = await yousign(`/signature_requests/${request.id}/documents`, { method: 'POST', body: form });
    const document = await uploaded.json();
    const signerResponse = await yousign(`/signature_requests/${request.id}/signers`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ info: { first_name: signer.firstName, last_name: signer.lastName, email: signer.email, locale: 'fr' }, signature_level: 'electronic_signature', signature_authentication_mode: signer.authenticationMode || 'no_otp', fields: [{ type: 'signature', document_id: document.id, page: signatureField.page, x: signatureField.x, y: signatureField.y }] }) });
    const signerData = await signerResponse.json();
    const activated = await yousign(`/signature_requests/${request.id}/activate`, { method: 'POST' });
    const activeData = await activated.json();
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) throw new Error('Secret SUPABASE_SERVICE_ROLE_KEY manquant.');
    const service = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
    const { error: registerError } = await service.rpc('ldm_yousign_register_request', {
      p_mission: missionId,
      p_actor_user_id: user.id,
      p_request_id: request.id,
      p_recipient_email: signer.email,
      p_provider_status: activeData.status || 'ongoing',
      p_signature_link: activeData.signers?.[0]?.signature_link || null,
    });
    if (registerError) throw registerError;
    return json({ success: true, signatureRequestId: request.id, status: activeData.status, signerId: signerData.id, signatureLink: activeData.signers?.[0]?.signature_link || null });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Erreur Yousign inconnue.' }, 500);
  }
});
