import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const API_BASE = 'https://api.myunisoft.fr/api/v1';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
function b64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)); }
function unb64(value: string) { return Uint8Array.from(atob(value), c => c.charCodeAt(0)); }
async function cryptoKey() {
  const secret = Deno.env.get('MYUNISOFT_ENCRYPTION_KEY');
  if (!secret || secret.length < 32) throw new Error('La variable serveur MYUNISOFT_ENCRYPTION_KEY doit contenir au moins 32 caractères.');
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function encrypt(value: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await cryptoKey();
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value)));
  return { encrypted_credentials: b64(new Uint8Array(data)), encryption_iv: b64(iv) };
}
async function decrypt(ciphertext: string, ivText: string) {
  const key = await cryptoKey();
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(ivText) }, key, unb64(ciphertext));
  return JSON.parse(decoder.decode(plain));
}
function safeMessage(value: unknown) { return String(value ?? '').replace(/Bearer\s+\S+/gi, 'Bearer [masqué]').slice(0, 500); }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) return json({ error: 'Authentification Novacab requise.' }, 401);
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Session Novacab invalide.' }, 401);
    const admin = createClient(url, serviceKey);
    const body = await req.json();
    const portfolio = String(body.portefeuille_id || '').trim();
    const action = String(body.action || '');
    if (!portfolio) return json({ error: 'Portefeuille manquant.' }, 400);
    const { data: member, error: memberError } = await admin.from('team')
      .select('id,role,roles,statut').eq('auth_user_id', userData.user.id)
      .eq('portefeuille_id', portfolio).maybeSingle();
    if (memberError || !member || String(member.statut || 'actif').toLowerCase() !== 'actif') return json({ error: 'Accès au portefeuille refusé.' }, 403);
    const roles = [member.role, ...(Array.isArray(member.roles) ? member.roles : [])].map((r: unknown) => String(r).toLowerCase().replace(/[ -]+/g, '_'));
    if (!roles.some((r: string) => ['admin','super_admin','expert','directeur_mission','directeur_de_mission'].includes(r))) return json({ error: 'Seuls les responsables du cabinet peuvent configurer MyUnisoft.' }, 403);

    let credentials: { api_token: string; third_party_secret: string };
    if (action === 'connect') {
      const token = String(body.api_token || '').trim();
      const third = String(body.third_party_secret || '').trim();
      if (!token || !third) return json({ error: 'Les deux clés MyUnisoft sont nécessaires.' }, 400);
      credentials = { api_token: token, third_party_secret: third };
    } else {
      const { data: stored, error: storedError } = await admin.from('process_myunisoft_connections')
        .select('encrypted_credentials,encryption_iv').eq('portefeuille_id', portfolio).maybeSingle();
      if (storedError || !stored) return json({ error: 'Aucune connexion MyUnisoft configurée pour ce cabinet.' }, 404);
      credentials = await decrypt(stored.encrypted_credentials, stored.encryption_iv);
    }

    const headers = { Authorization: `Bearer ${credentials.api_token}`, 'X-Third-Party-Secret': credentials.third_party_secret };
    const keyResponse = await fetch(`${API_BASE}/key/info?mode=extended`, { headers });
    const requestId = keyResponse.headers.get('request-id') || '';
    const keyPayload = await keyResponse.json().catch(() => ({}));
    if (!keyResponse.ok) {
      const message = safeMessage(keyPayload?.message || keyPayload?.error || `MyUnisoft a répondu HTTP ${keyResponse.status}.`);
      await admin.from('process_myunisoft_sync_runs').insert({ portefeuille_id: portfolio, run_type: 'connection_test', status: 'error', request_id: requestId, message, created_by: userData.user.id, completed_at: new Date().toISOString() });
      return json({ error: message, request_id: requestId }, 502);
    }

    if (action === 'connect' || action === 'test') {
      const societyResponse = await fetch(`${API_BASE}/society`, { headers });
      const societiesPayload = await societyResponse.json().catch(() => ({}));
      if (!societyResponse.ok) return json({ error: safeMessage(societiesPayload?.message || `Lecture des dossiers impossible (HTTP ${societyResponse.status}).`), request_id: societyResponse.headers.get('request-id') || requestId }, 502);
      const societies = Array.isArray(societiesPayload?.society_array) ? societiesPayload.society_array : Array.isArray(societiesPayload) ? societiesPayload : [];
      if (action === 'connect') {
        const encrypted = await encrypt(credentials);
        const fingerprintDigest = await crypto.subtle.digest('SHA-256', encoder.encode(credentials.api_token));
        const fingerprint = b64(new Uint8Array(fingerprintDigest)).slice(0, 18);
        const { error: saveError } = await admin.from('process_myunisoft_connections').upsert({
          portefeuille_id: portfolio, ...encrypted, credential_fingerprint: fingerprint,
          connected: true, last_test_at: new Date().toISOString(), last_test_status: 'ok',
          last_test_message: 'Authentification MyUnisoft validée.', last_request_id: societyResponse.headers.get('request-id') || requestId,
          configured_by: userData.user.id, configured_at: new Date().toISOString(), updated_at: new Date().toISOString()
        }, { onConflict: 'portefeuille_id' });
        if (saveError) throw saveError;
      } else {
        await admin.from('process_myunisoft_connections').update({ last_test_at: new Date().toISOString(), last_test_status: 'ok', last_test_message: 'Authentification MyUnisoft validée.', last_request_id: societyResponse.headers.get('request-id') || requestId, updated_at: new Date().toISOString() }).eq('portefeuille_id', portfolio);
      }
      await admin.from('process_myunisoft_sync_runs').insert({ portefeuille_id: portfolio, run_type: 'connection_test', status: 'success', records_received: societies.length, request_id: societyResponse.headers.get('request-id') || requestId, message: 'Connexion validée ; dossiers MyUnisoft accessibles.', details: { society_count: societies.length }, created_by: userData.user.id, completed_at: new Date().toISOString() });
      return json({ ok: true, society_count: societies.length, societies: societies.map((s: any) => ({ id: String(s.society_id ?? s.id ?? ''), name: String(s.name ?? s.label ?? '') })), request_id: societyResponse.headers.get('request-id') || requestId });
    }

    if (action === 'preview_entries') {
      const societyId = String(body.society_id || '').trim();
      if (!societyId) return json({ error: 'Sélectionne un dossier MyUnisoft.' }, 400);
      const societyCheck = await fetch(`${API_BASE}/society`, { headers });
      const societyPayload = await societyCheck.json().catch(() => ({}));
      const allowedSocieties = Array.isArray(societyPayload?.society_array) ? societyPayload.society_array : Array.isArray(societyPayload) ? societyPayload : [];
      if (!societyCheck.ok || !allowedSocieties.some((society: any) => String(society?.society_id ?? society?.id ?? '') === societyId)) {
        return json({ error: 'Ce dossier MyUnisoft ne fait pas partie des dossiers accessibles avec les identifiants du cabinet.' }, 403);
      }
      const response = await fetch(`${API_BASE}/entries?type=e`, {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json', 'society-id': societyId },
        body: JSON.stringify({ sort: { ecr: 'desc' }, filters: [{ name: 'type', value: 'e' }] })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        await admin.from('process_myunisoft_sync_runs').insert({ portefeuille_id: portfolio, society_id: societyId, run_type: 'entries_preview', status: 'error', records_received: 0, request_id: response.headers.get('request-id') || '', message: safeMessage(payload?.message || `HTTP ${response.status}`), created_by: userData.user.id, completed_at: new Date().toISOString() });
        return json({ error: safeMessage(payload?.message || `Lecture des écritures impossible (HTTP ${response.status}).`), request_id: response.headers.get('request-id') || '' }, 502);
      }
      const entries = Array.isArray(payload?.entry_array) ? payload.entry_array : [];
      const journalCounts: Record<string, number> = {};
      let staged = 0;
      let withoutStableId = 0;
      const stagedExternalIds: string[] = [];
      for (const entry of entries) {
        const code = String(entry?.diary?.code || entry?.diary?.diary_type_code || entry?.journal?.code || 'Inconnu');
        journalCounts[code] = (journalCounts[code] || 0) + 1;
        const stableId = entry?.entry_id ?? entry?.entryId ?? entry?.id ?? entry?.ecriture_id ?? entry?.ecritureId ?? entry?.ecr_id ?? entry?.ecr ?? entry?.numero_ecriture;
        if (stableId === undefined || stableId === null || String(stableId).trim() === '') { withoutStableId++; continue; }
        const entryDate = entry?.date ?? entry?.entry_date ?? entry?.ecriture_date ?? entry?.date_ecriture ?? null;
        const pieceDate = entry?.piece_date ?? entry?.date_piece ?? entry?.document_date ?? null;
        const { error: stageError } = await admin.from('process_myunisoft_entries_staging').upsert({
          portefeuille_id: portfolio,
          society_id: societyId,
          external_entry_id: String(stableId).trim(),
          entry_date: typeof entryDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(entryDate) ? entryDate.slice(0,10) : null,
          piece_date: typeof pieceDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(pieceDate) ? pieceDate.slice(0,10) : null,
          journal_code: code,
          journal_label: String(entry?.diary?.label || entry?.diary?.name || entry?.journal?.label || ''),
          entry_type: String(entry?.type || entry?.entry_type || ''),
          raw_entry: entry,
          last_seen_at: new Date().toISOString()
        }, { onConflict: 'portefeuille_id,society_id,external_entry_id' });
        if (stageError) throw stageError;
        staged++;
        stagedExternalIds.push(String(stableId).trim());
      }
      const { data: run, error: runError } = await admin.from('process_myunisoft_sync_runs').insert({ portefeuille_id: portfolio, society_id: societyId, run_type: 'entries_preview', status: 'success', records_received: entries.length, records_inserted: staged, request_id: response.headers.get('request-id') || '', message: response.ok ? 'Écritures conservées en zone de prévalidation ; aucune donnée métier Novacab modifiée.' : safeMessage(payload?.message || `HTTP ${response.status}`), details: { journal_counts: journalCounts, response_type: payload?.type || null, entries_without_stable_id: withoutStableId }, created_by: userData.user.id, completed_at: new Date().toISOString() }).select('id').single();
      if (runError) throw runError;
      if (stagedExternalIds.length) await admin.from('process_myunisoft_entries_staging').update({ last_sync_run_id: run.id }).eq('portefeuille_id', portfolio).eq('society_id', societyId).in('external_entry_id', stagedExternalIds);
      return json({ ok: true, society_id: societyId, entries_received: entries.length, entries_staged: staged, entries_without_stable_id: withoutStableId, journal_counts: journalCounts, note: 'Prévisualisation uniquement : les écritures sont conservées pour contrôle. Aucun encaissement ni aucune facture Novacab n’a été créé ou modifié.' });
    }
    return json({ error: 'Action inconnue.' }, 400);
  } catch (error) {
    return json({ error: safeMessage(error instanceof Error ? error.message : error) }, 500);
  }
});
