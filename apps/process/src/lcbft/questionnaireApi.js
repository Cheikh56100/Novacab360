import { supabase } from '../supabase';
import { normalizeQuestionnaire, normalizeTemplate, compactAnswers } from './questionnaireLogic';

const need = () => { if (!supabase) throw new Error('Connexion Supabase non configurée.'); return supabase; };
const unwrap = ({ data, error }) => { if (error) throw error; return data; };

/** PGRST205 / 42P01 / PGRST202 : la migration SQL n'est pas encore appliquée. */
export const isMissingSchema = e => /PGRST205|PGRST202|42P01|42883|does not exist|schema cache|Could not find the function/i.test(`${e?.code || ''} ${e?.message || ''}`);
/** 40001 : un autre utilisateur a enregistré entre-temps. */
export const isConflict = e => e?.code === '40001' || /modifié entre-temps/i.test(e?.message || '');

/** Dernière version du modèle du cabinet (la version 1 « de base » est créée au premier appel). */
export async function loadTemplate(portefeuilleId) {
  if (!portefeuilleId) throw new Error('Portefeuille du dossier introuvable.');
  return normalizeTemplate(unwrap(await need().rpc('lcbft_ensure_template', { p_portefeuille_id: portefeuilleId })));
}

export async function listTemplateVersions(portefeuilleId) {
  if (!portefeuilleId) throw new Error('Portefeuille du dossier introuvable.');
  const data = unwrap(await need().from('lcbft_questionnaire_templates').select('*')
    .eq('portefeuille_id', portefeuilleId).order('version', { ascending: false }));
  return (data || []).map(normalizeTemplate);
}

export async function publishTemplate(portefeuilleId, questions, note) {
  if (!portefeuilleId) throw new Error('Portefeuille du dossier introuvable.');
  return normalizeTemplate(unwrap(await need().rpc('lcbft_template_publish_for', {
    p_portefeuille_id: portefeuilleId, p_questions: questions, p_note: note,
  })));
}

export async function listQuestionnaires(caseId) {
  const data = unwrap(await need().from('lcbft_questionnaires').select('*').eq('case_id', caseId).order('version_number', { ascending: false }));
  return (data || []).map(normalizeQuestionnaire);
}

/** Statut du dernier questionnaire du dossier (pour l'afficher dans la fiche). */
export async function latestStatus(caseId) {
  const data = unwrap(await need().from('lcbft_questionnaires').select('id,status,version_number,updated_at').eq('case_id', caseId).order('version_number', { ascending: false }).limit(1));
  return data?.[0] || null;
}

export async function listEvents(caseId) {
  return unwrap(await need().from('lcbft_questionnaire_events').select('*').eq('case_id', caseId).order('created_at', { ascending: false }).limit(300)) || [];
}

export async function createQuestionnaire(caseId, reason = null) {
  return normalizeQuestionnaire(unwrap(await need().rpc('lcbft_q_create', { p_case: caseId, p_reason: reason })));
}

/** Enregistre le brouillon courant (réponses, questions propres au dossier, commentaire général). */
export async function saveQuestionnaire(q, draft) {
  const data = unwrap(await need().rpc('lcbft_q_save', {
    p_id: q.id,
    p_answers: compactAnswers(draft.answers),
    p_custom: draft.customQuestions.map(({ id, label, help }) => ({ id, label: label.trim(), help: (help || '').trim() })),
    p_general: draft.generalComment || '',
    p_expected: q.rowVersion,
  }));
  return normalizeQuestionnaire(data);
}

/** action : submit | validate | reject | withdraw */
export async function transition(id, action, comment = null) {
  return normalizeQuestionnaire(unwrap(await need().rpc('lcbft_q_transition', { p_id: id, p_action: action, p_comment: comment })));
}

export async function loadApprovalSettings() {
  const { data } = await need().from('ldm_settings').select('approver_roles,allow_self_approval').limit(1).maybeSingle();
  return data ? { approverRoles: data.approver_roles, allowSelfApproval: data.allow_self_approval } : null;
}

/** Notifications LCB-FT avec état de lecture propre à la session courante. */
export async function listNotifications() {
  const client = need();
  // La RLS de lcbft_notifications détermine les notifications visibles.
  // Aucun userId fourni par le navigateur n'est utilisé pour construire le périmètre.
  const { data, error } = await client.from('lcbft_notifications')
    .select('id,questionnaire_id,case_id,event_type,title,message,created_at,user_id')
    .order('created_at', { ascending: false }).limit(30);
  if (error) throw error;

  const notifications = data || [];
  if (!notifications.length) return [];

  // La RLS de lcbft_notification_reads ne retourne que les lectures de l'utilisateur connecté.
  const { data: reads, error: readsError } = await client
    .from('lcbft_notification_reads')
    .select('notification_id,read_at')
    .in('notification_id', notifications.map(n => n.id));
  if (readsError) throw readsError;

  const readAtByNotification = new Map((reads || []).map(r => [r.notification_id, r.read_at]));
  return notifications.map(n => ({ ...n, read_at: readAtByNotification.get(n.id) || null }));
}

/** Marque comme lue pour l'utilisateur courant, sans modifier la notification partagée. */
export async function markNotificationRead(id) {
  return unwrap(await need().rpc('lcbft_notification_mark_read', {
    p_notification_id: id,
  }));
}
