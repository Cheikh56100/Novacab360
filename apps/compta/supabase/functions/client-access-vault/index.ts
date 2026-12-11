import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, 'Content-Type': 'application/json' },
});

function b64(bytes: Uint8Array) {
  let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function fromB64(value: string) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}
async function vaultKey(clientId: string) {
  const secret = Deno.env.get('NOVACAB_VAULT_MASTER_KEY');
  if (!secret) throw new Error('Secret serveur NOVACAB_VAULT_MASTER_KEY manquant.');
  const raw = fromB64(secret);
  if (raw.length !== 32) throw new Error('NOVACAB_VAULT_MASTER_KEY doit contenir exactement 32 octets encodés en base64.');
  const material = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode(clientId), info: new TextEncoder().encode('novacab-compta-client-vault-v1') }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encrypt(clientId: string, value: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await vaultKey(clientId);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return { iv: b64(iv), ciphertext: b64(new Uint8Array(ciphertext)) };
}
async function decrypt(clientId: string, iv: string, ciphertext: string) {
  const key = await vaultKey(clientId);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ciphertext));
  return JSON.parse(new TextDecoder().decode(plain));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const auth = req.headers.get('Authorization');
    if (!auth) return json({ error: 'Authentification requise.' }, 401);
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const db = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: userData, error: userError } = await db.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Session invalide.' }, 401);
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) return json({ error: 'Configuration serveur incomplète.' }, 503);
    const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json();
    const { action, client_id: clientId, portefeuille_id: portefeuilleId } = body;
    const actor = userData.user.id;
    if (action === 'bulk_import_excel') {
      if (!portefeuilleId || !Array.isArray(body.clients)) return json({ error: 'Import incomplet.' }, 400);
      const { data: clientRows, error: clientRowsError } = await db.from('clients').select('id,data');
      if (clientRowsError) throw clientRowsError;
      let imported = 0, skipped = 0, unmatched = [];
      for (const group of body.clients) {
        const siren = String(group?.siren || '').replace(/\D/g, '');
        const target = (clientRows || []).find((row: any) => String(row?.data?.siren || '').replace(/\D/g, '') === siren);
        if (!target) { unmatched.push({ siren, name: String(group?.client_name || '') }); continue; }
        const targetId = String(target.id);
        const { data: allowed, error: accessError } = await db.rpc('pilotage_can_access_client_id', { p_portefeuille_id: String(portefeuilleId), p_client_id: targetId });
        if (accessError || allowed !== true) { skipped++; continue; }
        const { data: priorImport, error: priorError } = await service.from('client_access_vault_audit').select('id').eq('client_id', targetId).eq('event_type', 'vault.import_excel_20261124').limit(1);
        if (priorError) throw priorError;
        if (priorImport?.length) { skipped++; continue; }
        const { data: vault, error: vaultReadError } = await service.from('client_access_vaults').select('id').eq('client_id', targetId).maybeSingle();
        if (vaultReadError) throw vaultReadError;
        if (!vault) {
          const { error } = await service.from('client_access_vaults').insert({ client_id: targetId, portefeuille_id: String(portefeuilleId), kdf_salt: null, verifier_iv: null, verifier_ciphertext: null, encryption_version: 1, created_by: actor, updated_by: actor });
          if (error) throw error;
        }
        for (const source of (Array.isArray(group.entries) ? group.entries : [])) {
          const entry = { category: ['comptabilite','banque','social','fiscal','autres'].includes(source.category) ? source.category : 'autres', platform: String(source.platform || '').trim(), username: String(source.username || '').trim(), url: String(source.url || '').trim(), notes: String(source.notes || '').trim() };
          if (!entry.platform) continue;
          const encrypted = await encrypt(targetId, entry);
          const { error } = await service.from('client_access_credentials').insert({ client_id: targetId, portefeuille_id: String(portefeuilleId), category: entry.category, ...encrypted, created_by: actor, updated_by: actor });
          if (error) throw error;
          imported++;
        }
        const { error: auditError } = await service.from('client_access_vault_audit').insert({ client_id: targetId, portefeuille_id: String(portefeuilleId), actor_id: actor, event_type: 'vault.import_excel_20261124' });
        if (auditError) throw auditError;
      }
      return json({ ok: true, imported, skipped, unmatched });
    }

    if (!clientId || !portefeuilleId) return json({ error: 'Dossier client incomplet.' }, 400);

    // Cette RPC est le contrôle de périmètre commun déjà utilisé par les politiques métier.
    const { data: allowed, error: accessError } = await db.rpc('pilotage_can_access_client_id', {
      p_portefeuille_id: String(portefeuilleId), p_client_id: String(clientId),
    });
    if (accessError || allowed !== true) return json({ error: 'Accès à ce dossier non autorisé.' }, 403);

    const audit = async (eventType: string, credentialId: string | null = null) => {
      const { error } = await service.from('client_access_vault_audit').insert({
        client_id: String(clientId), portefeuille_id: String(portefeuilleId), actor_id: actor,
        event_type: eventType, credential_id: credentialId,
      });
      if (error) throw error;
    };

    if (action === 'load') {
      const { data: config, error: configError } = await service.from('client_access_vaults').select('id,encryption_version,created_at,kdf_salt,verifier_iv,verifier_ciphertext').eq('client_id', String(clientId)).maybeSingle();
      if (configError) throw configError;
      const { data: rows, error: rowsError } = await service.from('client_access_credentials').select('id,client_id,portefeuille_id,category,ciphertext,iv,created_by,updated_by,created_at,updated_at').eq('client_id', String(clientId)).order('updated_at', { ascending: false });
      if (rowsError) throw rowsError;
      if (config && ((config.encryption_version || 0) < 1 || (rows || []).some((r: any) => !r.ciphertext || !r.iv) || config.kdf_salt)) return json({ legacy: true, config, rows: rows || [] });
      const entries = [];
      for (const row of rows || []) {
        const value: any = await decrypt(String(clientId), row.iv, row.ciphertext);
        // Nettoyage à la lecture : les anciennes valeurs de mot de passe sont supprimées puis rechiffrées sans secret.
        if (Object.prototype.hasOwnProperty.call(value || {}, 'password') || Object.prototype.hasOwnProperty.call(value || {}, 'motDePasse') || Object.prototype.hasOwnProperty.call(value || {}, 'secret')) {
          delete value.password; delete value.motDePasse; delete value.secret;
          const clean = await encrypt(String(clientId), value);
          const { error: cleanError } = await service.from('client_access_credentials').update({ ...clean, updated_by: actor }).eq('id', row.id).eq('client_id', String(clientId));
          if (cleanError) throw cleanError;
        }
        entries.push({ ...value, id: row.id, category: row.category, created_by: row.created_by, updated_by: row.updated_by, created_at: row.created_at, updated_at: row.updated_at });
      }
      await audit('vault.opened');
      return json({ config, entries });
    }

    if (action === 'create') {
      const { data: existing, error: existingError } = await service.from('client_access_vaults').select('id').eq('client_id', String(clientId)).maybeSingle();
      if (existingError) throw existingError;
      if (!existing) {
        const { error } = await service.from('client_access_vaults').insert({ client_id: String(clientId), portefeuille_id: String(portefeuilleId), kdf_salt: null, verifier_iv: null, verifier_ciphertext: null, encryption_version: 1, created_by: actor, updated_by: actor });
        if (error) throw error;
      }
      await audit('vault.created');
      return json({ ok: true });
    }

    if (action === 'save') {
      const entry = body.entry;
      if (!entry || !entry.platform?.trim()) return json({ error: 'Le nom de la plateforme est obligatoire.' }, 400);
      // Le coffre Novacab stocke uniquement les métadonnées d’accès : aucun mot de passe.
      const safeEntry = { category: entry.category, platform: String(entry.platform).trim(), username: String(entry.username || '').trim(), url: String(entry.url || '').trim(), notes: String(entry.notes || '').trim() };
      const { data: existingVault, error: existingVaultError } = await service.from('client_access_vaults').select('id').eq('client_id', String(clientId)).maybeSingle();
      if (existingVaultError) throw existingVaultError;
      if (!existingVault) { const { error } = await service.from('client_access_vaults').insert({ client_id: String(clientId), portefeuille_id: String(portefeuilleId), kdf_salt: null, verifier_iv: null, verifier_ciphertext: null, encryption_version: 1, created_by: actor, updated_by: actor }); if (error) throw error; }
      const encrypted = await encrypt(String(clientId), safeEntry);
      if (body.id) {
        const { error } = await service.from('client_access_credentials').update({ category: entry.category, ...encrypted, updated_by: actor }).eq('id', body.id).eq('client_id', String(clientId));
        if (error) throw error;
      } else {
        const { error } = await service.from('client_access_credentials').insert({ client_id: String(clientId), portefeuille_id: String(portefeuilleId), category: entry.category, ...encrypted, created_by: actor, updated_by: actor });
        if (error) throw error;
      }
      return json({ ok: true });
    }

    if (action === 'import_legacy') {
      const { data: existingVault, error: vaultError } = await service.from('client_access_vaults').select('id').eq('client_id', String(clientId)).maybeSingle();
      if (vaultError) throw vaultError;
      if (!existingVault) {
        const { error } = await service.from('client_access_vaults').insert({ client_id: String(clientId), portefeuille_id: String(portefeuilleId), kdf_salt: null, verifier_iv: null, verifier_ciphertext: null, encryption_version: 1, created_by: actor, updated_by: actor });
        if (error) throw error;
      }
      const { data: clientRow, error: clientError } = await db.from('clients').select('data').eq('id', String(clientId)).maybeSingle();
      if (clientError) throw clientError;
      const legacyAccess = clientRow?.data?.acces && typeof clientRow.data.acces === 'object' ? clientRow.data.acces : {};
      const categoryLabels: Record<string,string> = { comptabilite: 'comptabilite', banque: 'banque', social: 'social', fiscal: 'fiscal', autres: 'autres' };
      let imported = 0;
      for (const [category, rows] of Object.entries(legacyAccess)) {
        if (!Array.isArray(rows)) continue;
        for (const row of rows as any[]) {
          const platform = String(row?.libelle || row?.organisme || row?.plateforme || '').trim();
          const username = String(row?.identifiant || row?.username || '').trim();
          if (!platform) continue;
          const entry = { category: categoryLabels[category] || 'autres', platform, username, url: String(row?.url || ''), notes: String(row?.note || row?.notes || '') };
          const encrypted = await encrypt(String(clientId), entry);
          const { error } = await service.from('client_access_credentials').insert({ client_id: String(clientId), portefeuille_id: String(portefeuilleId), category: entry.category, ...encrypted, created_by: actor, updated_by: actor });
          if (error) throw error;
          imported++;
        }
      }
      await audit('vault.imported_legacy', null);
      return json({ ok: true, imported });
    }

    if (action === 'delete') {
      const { error } = await service.from('client_access_credentials').delete().eq('id', body.id).eq('client_id', String(clientId));
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === 'migrate_legacy') {
      if (!Array.isArray(body.entries)) return json({ error: 'Données de migration manquantes.' }, 400);
      for (const item of body.entries) {
        const safeValue = { ...item.value }; delete (safeValue as any).password; delete (safeValue as any).motDePasse; delete (safeValue as any).secret;
        const encrypted = await encrypt(String(clientId), safeValue);
        const { error } = await service.from('client_access_credentials').update({ ...encrypted, updated_by: actor }).eq('id', item.id).eq('client_id', String(clientId));
        if (error) throw error;
      }
      const { error: configError } = await service.from('client_access_vaults').update({ kdf_salt: null, verifier_iv: null, verifier_ciphertext: null, encryption_version: 1, updated_by: actor }).eq('client_id', String(clientId));
      if (configError) throw configError;
      await audit('vault.migrated_from_017');
      return json({ ok: true });
    }

    if (action === 'history') {
      const { data, error } = await service.from('client_access_vault_audit').select('id,event_type,credential_id,actor_id,created_at').eq('client_id', String(clientId)).order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      await audit('vault.history_read');
      return json({ history: data || [] });
    }

    return json({ error: 'Action inconnue.' }, 400);
  } catch (error) {
    console.error('client-access-vault:', error);
    return json({ error: error instanceof Error ? error.message : 'Erreur serveur du coffre.' }, 500);
  }
});
