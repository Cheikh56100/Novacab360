import { supabase } from '../supabase';
import { feFollowupToDb, normalizeFeRow } from './adminHub';

const need = () => { if (!supabase) throw new Error('Connexion Supabase non configurée.'); return supabase; };
// Ne pas confondre une table absente avec une colonne absente ou un refus RLS.
export const getFeSchemaIssue = e => {
  const code = String(e?.code || '').toUpperCase();
  const message = String(e?.message || '');
  const details = `${code} ${message}`;
  if (code === '42P01' || code === 'PGRST205' || /could not find the table .*schema cache|relation .* does not exist/i.test(details)) return 'table';
  if (code === '42703' || code === 'PGRST204' || /could not find the .* column .*schema cache|column .* does not exist/i.test(details)) return 'column';
  return null;
};
export const isMissingFeSchema = e => getFeSchemaIssue(e) !== null;
export const getFeSchemaHelp = e => {
  const issue = getFeSchemaIssue(e);
  if (issue === 'table') return 'Table public.pilotage_fe_followup introuvable. Appliquer dans Supabase, dans cet ordre : 20261228_pilotage_administration_fe_followup.sql, 20261229_pilotage_fe_pa_client_choice.sql, 20270102_pilotage_fe_novacab_sync.sql et 20270104_pilotage_fe_register_columns.sql, puis 20270131_pilotage_fe_directory_multiplatform.sql et 20270201_pilotage_fe_annuaire_manual_checkbox.sql. Puis actualiser le schéma PostgREST.';
  if (issue === 'column') return 'Une ou plusieurs colonnes du suivi FE sont absentes. Appliquer les migrations 20261229_pilotage_fe_pa_client_choice.sql, 20270102_pilotage_fe_novacab_sync.sql et 20270104_pilotage_fe_register_columns.sql, puis 20270131_pilotage_fe_directory_multiplatform.sql et 20270201_pilotage_fe_annuaire_manual_checkbox.sql dans cet ordre, puis actualiser le schéma PostgREST.';
  return null;
};

const FE_COLUMNS = 'id,portefeuille_id,client_id,diagnostic_done,diagnostic_at,software_in_place,software_name,pa_name,pa_chosen_by_client,pa_registered,pa_registered_at,opco_name,opco_budget,opco_account_opened,entity,client_code,team_name,sector,naf_code,legal_form,pa_approved,quadra_myunisoft,opco_account,notes,updated_at,directory_registered,source_fe_active,source_mandate_authorized,source_pa_name,source_pa_chosen_by,source_directory_registered,source_directory_details,source_setup_cost,source_updated_at,pa_platforms,fe_scope_status,fe_scope_reason';

export async function listFeFollowups(portefeuilleId) {
  const { data, error } = await need().from('pilotage_fe_followup').select(FE_COLUMNS).eq('portefeuille_id', portefeuilleId).limit(5000);
  if (error) throw error;
  return (data || []).map(normalizeFeRow);
}

/** Historique append-only des contrôles annuaire réalisés par un connecteur serveur. */
export async function listFeDirectoryChecks(portefeuilleId, clientId) {
  let query = need().from('pilotage_fe_directory_checks')
    .select('id,portefeuille_id,client_id,siren,siret,status,source,checked_at,external_reference,details')
    .eq('portefeuille_id', portefeuilleId).order('checked_at', { ascending: false }).limit(500);
  if (clientId != null) query = query.eq('client_id', String(clientId));
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

/** Historique append-only des choix de plateformes, depuis la mise en service. */
export async function listFePlatformHistory(portefeuilleId, clientId) {
  let query = need().from('pilotage_fe_platform_history')
    .select('id,portefeuille_id,client_id,event_type,old_platforms,new_platforms,old_pa_name,new_pa_name,old_chosen_by_client,new_chosen_by_client,effective_at,changed_by_user_id')
    .eq('portefeuille_id', portefeuilleId).eq('client_id', String(clientId))
    .order('effective_at', { ascending: false }).limit(200);
  const { data, error } = await query;
  if (error) throw error;
  const rows = data || [];
  const userIds = [...new Set(rows.map(row => row.changed_by_user_id).filter(Boolean))];
  if (!userIds.length) return rows;
  const { data: members, error: memberError } = await need().from('team')
    .select('auth_user_id,nom').eq('portefeuille_id', String(portefeuilleId)).in('auth_user_id', userIds);
  if (memberError) return rows;
  const names = new Map((members || []).map(member => [member.auth_user_id, member.nom]));
  return rows.map(row => ({ ...row, changed_by_name: names.get(row.changed_by_user_id) || null }));
}

/** Crée ou met à jour le suivi complémentaire d'un dossier (une ligne par dossier). */
export async function saveFeFollowup({ portefeuilleId, clientId, patch, userId }) {
  const row = { portefeuille_id: portefeuilleId, client_id: String(clientId), updated_by_user_id: userId, ...feFollowupToDb(patch) };
  const { data, error } = await need().from('pilotage_fe_followup').upsert(row, { onConflict: 'portefeuille_id,client_id' }).select(FE_COLUMNS).single();
  if (error) throw error;
  return normalizeFeRow(data);
}

/** Banques EBICS (une procédure par banque et par client) : colonnes minimales. */
export async function listEbicsProcedures(portefeuilleId) {
  if (!portefeuilleId) throw new Error('Portefeuille introuvable : chargement des procédures EBICS annulé.');
  const { data, error } = await need().from('pilotage_procedures')
    .select('id,portefeuille_id,client_id,client_name,category,status,ebics_bank_name,ebics_bank_status,ebics_is_active,ebics_activated_at,ebics_bank_added_at,ebics_bank_removed_at,ebics_source_data,due_date,owner_user_id,pilotage_procedure_steps(id,title,status,completed_at,position,is_required,owner_user_id)')
    .eq('portefeuille_id', portefeuilleId).eq('category', 'ebics').limit(5000);
  if (error) throw error;
  return data || [];
}

/** Met à jour une signature de mandat EBICS depuis le registre administratif. */
export async function setEbicsSignature({ procedure, signatory, signed, userId }) {
  if (!procedure?.id || !['client', 'expert'].includes(signatory)) throw new Error('Données de signature EBICS invalides.');
  const isClient = signatory === 'client';
  const pattern = isClient ? /signature.*client|client.*signature/i : /signature.*expert|expert.*signature/i;
  const steps = procedure.pilotage_procedure_steps || [];
  let step = steps.find(item => pattern.test(item.title || '') && !(/client/i.test(item.title || '') && /expert/i.test(item.title || '')));
  if (step) {
    const { error } = await need().from('pilotage_procedure_steps').update({ status: signed ? 'completed' : 'todo', completed_at: signed ? new Date().toISOString() : null }).eq('id', step.id);
    if (error) throw error;
  } else {
    const position = steps.reduce((max, item) => Math.max(max, Number(item.position || 0)), 0) + 1;
    const { error } = await need().from('pilotage_procedure_steps').insert({
      procedure_id: procedure.id,
      title: isClient ? 'Obtenir la signature du client' : 'Obtenir la signature de l’expert-comptable',
      description: isClient ? 'Faire signer le mandat EBICS par le client.' : 'Faire signer le mandat EBICS par l’expert-comptable.',
      position, is_required: true, weight: 1, status: signed ? 'completed' : 'todo',
      owner_user_id: procedure.owner_user_id || userId || null,
      completed_at: signed ? new Date().toISOString() : null,
    });
    if (error) throw error;
  }
  const { error: eventError } = await need().from('pilotage_procedure_events').insert({
    portefeuille_id: procedure.portefeuille_id,
    procedure_id: procedure.id,
    event_type: 'ebics_signature_updated',
    description: `${isClient ? 'Signature du client' : 'Signature de l’expert-comptable'} ${signed ? 'enregistrée' : 'remise en attente'}`,
    payload: { signatory, signed: !!signed },
    created_by: userId,
  });
  if (eventError) throw eventError;
}


export async function listEbicsReasons(portefeuilleId) {
  const { data, error } = await need().from('pilotage_ebics_coverage').select('client_id,reason,comment').eq('portefeuille_id', portefeuilleId);
  if (error) throw error;
  return Object.fromEntries((data || []).map(x => [String(x.client_id), x]));
}

export async function saveEbicsReason({ portefeuilleId, clientId, reason, comment, userId }) {
  const payload = { portefeuille_id: portefeuilleId, client_id: String(clientId), reason, comment: String(comment || '').trim(), updated_by: userId };
  const { data, error } = await need().from('pilotage_ebics_coverage').upsert(payload, { onConflict: 'portefeuille_id,client_id' }).select('client_id,reason,comment').single();
  if (error) throw error;
  return data;
}

/** Ajoute en une fois des lettres (reprise d'un tableau ou « suivre tous les dossiers »). Retourne le nombre créé. */
export async function createLettersBulk(items, userId) {
  const rows = items.map(i => ({
    portefeuille_id: i.portefeuilleId, client_id: String(i.clientId), letter_type: i.type, label: i.label || null,
    sent: i.sent === null || i.sent === undefined ? null : !!i.sent, sent_at: i.sentAt || null, client_signed: !!i.clientSigned, client_signed_at: i.clientSignedAt || null, expert_signed: !!i.expertSigned, expert_signed_at: i.expertSignedAt || null, notes: String(i.notes || '').trim() || null, created_by_user_id: userId,
  }));
  let done = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const { error } = await need().from('pilotage_engagement_letters').insert(chunk);
    if (error) throw Object.assign(new Error(`${error.message} (après ${done} lettre(s) créée(s))`), { code: error.code });
    done += chunk.length;
  }
  return done;
}

export async function saveFeFollowupsBulk(items, userId) {
  const rows = items.map(i => ({ portefeuille_id: i.portefeuilleId, client_id: String(i.clientId), updated_by_user_id: userId, ...feFollowupToDb(i.patch) }));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await need().from('pilotage_fe_followup').upsert(rows.slice(i, i + 200), { onConflict: 'portefeuille_id,client_id' });
    if (error) throw error;
  }
  return rows.length;
}
