// Synchronisation Yousign : le statut signé est écrit exclusivement avec le rôle service_role,
// après lecture authentifiée de la demande auprès de l'API Yousign.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const auth = req.headers.get('Authorization') || '';
    if (!auth.startsWith('Bearer ')) return json({ error: 'Authentification requise.' }, 401);
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const key = Deno.env.get('YOUSIGN_API_KEY');
    if (!url || !anonKey || !serviceKey || !key) return json({ error: 'Configuration serveur incomplète.' }, 503);

    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: auth } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Session invalide.' }, 401);

    const body = await req.json();
    const missionId = String(body?.missionId || '').trim();
    if (!missionId) return json({ error: 'missionId obligatoire.' }, 400);
    const { data: mission, error: missionError } = await userClient.from('missions')
      .select('id,status,yousign_procedure_id')
      .eq('id', missionId).maybeSingle();
    if (missionError || !mission?.yousign_procedure_id) return json({ error: 'Demande de signature introuvable ou inaccessible.' }, 404);

    const service = createClient(url, serviceKey);
    const base = (Deno.env.get('YOUSIGN_API_BASE_URL') || 'https://api.yousign.app/v3').replace(/\/$/, '');
    const response = await fetch(`${base}/signature_requests/${encodeURIComponent(mission.yousign_procedure_id)}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    });
    if (!response.ok) return json({ error: `Vérification Yousign impossible (HTTP ${response.status}).` }, 502);
    const provider = await response.json();
    if (provider?.id && String(provider.id) !== String(mission.yousign_procedure_id)) {
      return json({ error: 'La référence fournisseur ne correspond pas à la demande enregistrée.' }, 409);
    }
    const providerStatus = String(provider?.status || 'unknown');
    const completedAt = provider?.completed_at ? new Date(provider.completed_at).toISOString() : new Date().toISOString();

    // Point critique : la RPC service_role ne reçoit le statut qu'après consultation réelle de Yousign.
    const { error: syncError } = await service.rpc('ldm_yousign_mark_signed', {
      p_mission: missionId,
      p_provider_status: providerStatus,
      p_signed_at: completedAt,
      p_actor_user_id: user.id,
    });
    if (syncError) throw syncError;

    let archive: { signedDocumentPath: string; proofPath: string } | null = null;
    if (providerStatus === 'done') {
      const { data: ownedMission, error: ownerError } = await service.from('missions')
        .select('id,portefeuille_id,reference,status,yousign_procedure_id')
        .eq('id', missionId).single();
      if (ownerError || !ownedMission || ownedMission.status !== 'signed'
        || ownedMission.yousign_procedure_id !== mission.yousign_procedure_id) {
        throw new Error('Mission signée introuvable pour archivage sécurisé.');
      }
      const download = async (path: string, accept: string, fallback: string) => {
        const res = await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${key}`, Accept: accept } });
        if (!res.ok) throw new Error(`Téléchargement Yousign impossible (HTTP ${res.status}).`);
        return { blob: await res.blob(), type: res.headers.get('content-type') || fallback };
      };
      const safeRef = String(ownedMission.reference || missionId).replace(/[^a-zA-Z0-9_-]/g, '_');
      const folder = `${ownedMission.portefeuille_id}/${missionId}`;
      const docs = await download(`/signature_requests/${encodeURIComponent(mission.yousign_procedure_id)}/documents/download?version=completed`, 'application/pdf, application/zip', 'application/pdf');
      const docExt = docs.type.includes('zip') ? 'zip' : 'pdf';
      const pdfPath = `${folder}/${safeRef}-signe.${docExt}`;
      const pdfUpload = await service.storage.from('ldm-signed-archives').upload(pdfPath, docs.blob, { contentType: docs.type, upsert: true });
      if (pdfUpload.error) throw pdfUpload.error;

      const proof = await download(`/signature_requests/${encodeURIComponent(mission.yousign_procedure_id)}/audit_trails/download?merge=true`, 'application/pdf, application/zip', 'application/pdf');
      const proofExt = proof.type.includes('zip') ? 'zip' : 'pdf';
      const proofPath = `${folder}/${safeRef}-preuve.${proofExt}`;
      const proofUpload = await service.storage.from('ldm-signed-archives').upload(proofPath, proof.blob, { contentType: proof.type, upsert: true });
      if (proofUpload.error) throw proofUpload.error;
      const { error: saved } = await service.rpc('ldm_store_signature_archive', {
        p_mission: missionId, p_pdf_path: pdfPath, p_proof_path: proofPath,
      });
      if (saved) throw saved;
      archive = { signedDocumentPath: pdfPath, proofPath };
    }

    return json({ success: true, providerStatus, novacabStatus: providerStatus === 'done' ? 'signed' : mission.status, completedAt: provider?.completed_at || null, archive });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Erreur de synchronisation.' }, 500);
  }
});
