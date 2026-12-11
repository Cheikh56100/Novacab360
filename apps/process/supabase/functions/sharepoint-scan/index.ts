// Indexation SharePoint des documents sous <dossier client>/DP/Lettre de mission.
// La fonction détecte la présence et les métadonnées du fichier ; elle ne certifie pas
// elle-même les signatures visibles dans le PDF.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});
const normalize = (value: unknown) => String(value ?? '').trim().normalize('NFKC').toLocaleLowerCase('fr-FR');
const safePath = (value: string) => value.split('/').filter(Boolean).map(encodeURIComponent).join('/');

async function graphToken(tenantId: string, clientId: string, clientSecret: string) {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  });
  const response = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error(`Authentification Microsoft Graph refusée (HTTP ${response.status}).`);
  return String(data.access_token);
}

async function graphChildren(token: string, driveId: string, path: string) {
  let next: string | null = `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/root:/${safePath(path)}:/children?$select=id,name,folder,file,webUrl,lastModifiedDateTime,eTag,parentReference&$top=200`;
  const items: any[] = [];
  while (next) {
    const response = await fetch(next, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
    if (response.status === 404) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`Lecture SharePoint impossible (HTTP ${response.status}).`);
    items.push(...(Array.isArray(data.value) ? data.value : []));
    next = typeof data['@odata.nextLink'] === 'string' ? data['@odata.nextLink'] : null;
  }
  return items;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  let runId: string | null = null;
  try {
    const authorization = req.headers.get('Authorization') || '';
    if (!authorization.startsWith('Bearer ')) return json({ error: 'Authentification requise.' }, 401);
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const tenantId = Deno.env.get('MS_TENANT_ID');
    const graphClientId = Deno.env.get('MS_CLIENT_ID');
    const graphSecret = Deno.env.get('MS_CLIENT_SECRET');
    const driveId = Deno.env.get('MS_SHAREPOINT_DRIVE_ID');
    const rootPath = Deno.env.get('MS_SHAREPOINT_ROOT_PATH');
    if (!supabaseUrl || !anonKey || !serviceKey || !tenantId || !graphClientId || !graphSecret || !driveId || !rootPath) {
      return json({ error: 'Configuration SharePoint incomplète : secrets Microsoft Graph et chemin racine requis.' }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Session invalide.' }, 401);
    const body = await req.json().catch(() => ({}));
    const requestedPortfolio = String(body?.portefeuille_id || '').trim();
    let memberQuery = userClient.from('team').select('id,role,roles,statut,portefeuille_id').eq('auth_user_id', user.id).or('statut.eq.actif,statut.is.null');
    if (requestedPortfolio) memberQuery = memberQuery.eq('portefeuille_id', requestedPortfolio);
    const { data: members, error: memberError } = await memberQuery;
    const member = (members || [])[0];
    if (memberError || !member) return json({ error: 'Membre actif du portefeuille introuvable.' }, 403);
    const roles = [member.role, ...(Array.isArray(member.roles) ? member.roles : [])]
      .map((role: unknown) => normalize(role).replace(/[ -]+/g, '_'));
    if (!roles.some((role: string) => ['admin', 'super_admin', 'expert', 'associe'].includes(role))) {
      return json({ error: 'Indexation SharePoint réservée aux responsables habilités.' }, 403);
    }

    const service = createClient(supabaseUrl, serviceKey);
    const portfolio = String(member.portefeuille_id);
    const { data: clients, error: clientsError } = await service.from('clients')
      .select('id,portefeuille_id,data').eq('portefeuille_id', portfolio);
    if (clientsError) throw clientsError;

    const folderMode = Deno.env.get('MS_SHAREPOINT_CLIENT_FOLDER_KEY') || 'name';
    if (!['name', 'siren', 'client_id'].includes(folderMode)) throw new Error('MS_SHAREPOINT_CLIENT_FOLDER_KEY doit valoir name, siren ou client_id.');
    const clientFolder = (client: any) => {
      if (folderMode === 'client_id') return String(client.id);
      if (folderMode === 'siren') return String(client.data?.siren || '').trim();
      return String(client.data?.nom || client.data?.raisonSociale || '').trim();
    };
    const counts = new Map<string, number>();
    for (const client of clients || []) {
      const key = normalize(clientFolder(client));
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }

    const token = await graphToken(tenantId, graphClientId, graphSecret);
    const { data: run, error: runError } = await service.from('pilotage_sharepoint_scan_runs').insert({
      portefeuille_id: portfolio, started_by: user.id, status: 'running',
    }).select('id').single();
    if (runError) throw runError;
    runId = run.id;
    const scanStartedAt = new Date().toISOString();
    let filesSeen = 0;
    let filesMatched = 0;
    let filesAmbiguous = 0;
    let folderMissing = 0;

    for (const client of clients || []) {
      const folder = clientFolder(client);
      if (!folder || folder.includes('/') || folder.includes('\\')) { filesAmbiguous++; continue; }
      if (counts.get(normalize(folder)) !== 1) { filesAmbiguous++; continue; }
      const targetPath = `${rootPath.replace(/^\/+|\/+$/g, '')}/${folder}/DP/Lettre de mission`;
      const items = await graphChildren(token, driveId, targetPath);
      if (items === null) { folderMissing++; continue; }
      for (const item of items) {
        if (!item?.file || !item?.id || !item?.name) continue;
        filesSeen++;
        const relativePath = `${folder}/DP/Lettre de mission/${item.name}`;
        const { error: upsertError } = await service.from('pilotage_sharepoint_letter_documents').upsert({
          portefeuille_id: portfolio,
          client_id: String(client.id),
          drive_id: driveId,
          item_id: String(item.id),
          file_name: String(item.name),
          relative_path: relativePath,
          web_url: typeof item.webUrl === 'string' ? item.webUrl : null,
          e_tag: typeof item.eTag === 'string' ? item.eTag : null,
          modified_at: item.lastModifiedDateTime || null,
          detected_at: scanStartedAt,
          last_seen_at: scanStartedAt,
          scan_status: 'detected',
        }, { onConflict: 'drive_id,item_id' });
        if (upsertError) throw upsertError;
        filesMatched++;
      }
    }

    // N'indiquer des fichiers absents qu'après un parcours complet sans ambiguïté.
    const complete = (clients || []).length > 0 && filesAmbiguous === 0 && folderMissing === 0;
    if (complete) {
      const { error: missingError } = await service.from('pilotage_sharepoint_letter_documents')
        .update({ scan_status: 'missing' })
        .eq('portefeuille_id', portfolio).lt('last_seen_at', scanStartedAt);
      if (missingError) throw missingError;
    }
    const status = filesAmbiguous || folderMissing || (clients || []).length === 0 ? 'partial' : 'success';
    const { error: finishError } = await service.from('pilotage_sharepoint_scan_runs').update({
      status, files_seen: filesSeen, files_matched: filesMatched, files_ambiguous: filesAmbiguous,
      error_message: folderMissing ? `${folderMissing} dossier(s) SharePoint sans dossier DP/Lettre de mission.` : ((clients || []).length === 0 ? 'Aucun dossier client retourné : aucun statut de document n’a été modifié.' : ''),
      completed_at: new Date().toISOString(),
    }).eq('id', runId);
    if (finishError) throw finishError;

    return json({ success: true, status, files_seen: filesSeen, files_matched: filesMatched,
      ambiguous_clients: filesAmbiguous, missing_client_folders: folderMissing,
      note: 'La présence du document est détectée ; la signature client/expert doit être confirmée par la preuve du fournisseur ou la revue documentaire.' });
  } catch (error) {
    if (runId && Deno.env.get('SUPABASE_URL') && Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) {
      const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      await service.from('pilotage_sharepoint_scan_runs').update({ status: 'error', error_message: error instanceof Error ? error.message : 'Erreur SharePoint', completed_at: new Date().toISOString() }).eq('id', runId);
    }
    return json({ error: error instanceof Error ? error.message : 'Erreur SharePoint inconnue.' }, 500);
  }
});
