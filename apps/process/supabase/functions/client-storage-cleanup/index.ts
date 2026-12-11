// Reprise des suppressions Storage qui ont échoué après la suppression SQL quatre yeux.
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
    const authorization = req.headers.get('Authorization') || '';
    if (!authorization.startsWith('Bearer ')) return json({ error: 'Authentification requise.' }, 401);
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anonKey || !serviceKey) return json({ error: 'Configuration serveur incomplète.' }, 503);
    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Session invalide.' }, 401);
    const body = await req.json().catch(() => ({}));
    const requestId = String(body?.request_id || '').trim();
    if (!requestId) return json({ error: 'request_id obligatoire.' }, 400);
    const service = createClient(url, serviceKey);
    const { data: request, error: requestError } = await service.from('pilotage_client_deletion_requests')
      .select('id,portefeuille_id,decided_by,status').eq('id', requestId).maybeSingle();
    if (requestError || !request || request.status !== 'approved' || request.decided_by !== user.id) {
      return json({ error: 'Seul le valideur de la suppression peut relancer ce nettoyage.' }, 403);
    }
    const { data: members, error: memberError } = await userClient.from('team')
      .select('id,role,roles,statut,portefeuille_id').eq('auth_user_id', user.id)
      .eq('portefeuille_id', request.portefeuille_id).or('statut.eq.actif,statut.is.null');
    const member = (members || [])[0];
    if (memberError || !member) return json({ error: 'Membre actif du portefeuille introuvable.' }, 403);
    const roles = [member.role, ...(Array.isArray(member.roles) ? member.roles : [])].map((r: unknown) => String(r).toLowerCase().replace(/[ -]+/g, '_'));
    if (!roles.some((r: string) => ['admin','super_admin','expert','associe'].includes(r))) return json({ error: 'Droit de nettoyage insuffisant.' }, 403);

    const { data: rows, error: rowsError } = await service.from('pilotage_client_deletion_storage_cleanup')
      .select('id,bucket_id,storage_path,attempts').eq('request_id', requestId).in('status', ['pending','failed']);
    if (rowsError) throw rowsError;
    if (!rows?.length) return json({ success: true, processed: 0, message: 'Aucun fichier en attente.' });
    const byBucket = new Map<string, typeof rows>();
    for (const row of rows) {
      if (row.bucket_id !== 'pilotage-client-documents') throw new Error('Bucket de nettoyage non autorisé.');
      byBucket.set(row.bucket_id, [...(byBucket.get(row.bucket_id) || []), row]);
    }
    let processed = 0;
    for (const [bucket, items] of byBucket) {
      const { error: removeError } = await service.storage.from(bucket).remove(items.map(row => row.storage_path));
      const now = new Date().toISOString();
      const update = removeError
        ? { status: 'failed', last_error: String(removeError.message || 'Storage remove failed').slice(0,1000), updated_at: now }
        : { status: 'processed', last_error: '', processed_at: now, updated_at: now };
      for (const item of items) {
        const { error: updateError } = await service.from('pilotage_client_deletion_storage_cleanup')
          .update({ ...update, attempts: Number(item.attempts || 0) + 1 }).eq('id', item.id);
        if (updateError) throw updateError;
      }
      if (removeError) return json({ success: false, processed, queued: items.length, error: 'Le nettoyage Storage reste en attente de reprise.' }, 502);
      processed += items.length;
    }
    return json({ success: true, processed });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Nettoyage Storage impossible.' }, 500);
  }
});
