import { supabase } from './supabase';
import { validateAdminRequestPatch } from './administration/requestValidation';

export const ADMIN_REQUEST_TYPES = {
  ADMIN_BLOCKER: 'blocage_administratif', LETTER: 'demande_document', MISSING_DOCUMENT: 'document_manquant',
  EXCEPTIONAL_MISSION: 'mission_exceptionnelle', RESILIATION: 'resiliation', ENTRY: 'entree_client', EXIT: 'sortie_client', OTHER: 'autre',
};
export const ADMIN_REQUEST_LABELS = {
  blocage_administratif: 'Blocage administratif', demande_document: 'Demande de document', document_manquant: 'Document manquant',
  mission_exceptionnelle: 'Mission exceptionnelle', resiliation: 'Résiliation', entree_client: 'Entrée de client', sortie_client: 'Sortie de client', autre: 'Autre demande',
  // Types créés par Novacab (table administration_requests)
  entree_mission: 'Entrée de mission', sortie_mission: 'Sortie de mission', demande_lettre: 'Demande de lettre',
};
/** Types de demandes qui concernent le départ d'un client (Process et Novacab). */
export const EXIT_REQUEST_TYPES = ['sortie_client', 'resiliation', 'sortie_mission'];
export const DEFAULT_REQUEST_ACTIONS = [
  ['qualification', 'Qualifier le besoin et vérifier les informations'],
  ['planification', 'Définir les étapes, responsables et échéances'],
  ['execution', 'Réaliser le traitement demandé'],
  ['controle', 'Contrôler le résultat et les justificatifs'],
  ['retour', 'Informer le collaborateur et préparer la validation'],
].map(([id, label]) => ({ id, label, done: false, note: '', assigned_to: '', due_at: null, completed_at: null }));

export const EXIT_CHECKLIST = [
  ['date_sortie', 'Confirmer la date effective de sortie'],
  ['ebics', 'Mettre fin aux accès / contrats EBICS auprès des banques'],
  ['box', 'Résilier ou récupérer la box et le matériel prêté (si applicable)'],
  ['facturation', 'Arrêter la facturation récurrente à la bonne date'],
  ['impayes', 'Vérifier les factures impayées et le solde du compte client'],
  ['abonnements', 'Résilier les abonnements et logiciels liés au client'],
  ['acces', 'Retirer les accès aux outils et espaces partagés'],
  ['documents', 'Restituer ou transmettre les documents du client'],
  ['archivage', 'Archiver le dossier et conserver les justificatifs'],
  ['confirmation', 'Informer le collaborateur et confirmer la fin de mission'],
].map(([id, label]) => ({ id, label, done: false, note: '', completed_at: null }));

const NOVACAB_TABLE = 'administration_requests';
const toDate = (v) => (v ? String(v).slice(0, 10) : null);
const freshChecklist = () => EXIT_CHECKLIST.map(item => ({ ...item }));

/** Convertit une demande Novacab (administration_requests) vers le format Process. Lecture pure. */
export function normalizeNovacabRequest(row = {}) {
  const meta = row.metadata && typeof row.metadata === 'object' ? row.metadata : {};
  const proc = meta.process && typeof meta.process === 'object' ? meta.process : {};
  const status = row.status === 'termine' && proc.reserves ? 'termine_avec_reserves' : row.status;
  return {
    id: `nov:${row.id}`, source: 'novacab', native_id: row.id, metadata: meta,
    portefeuille_id: row.portefeuille_id, client_id: row.client_id ?? null, created_by: row.created_by == null ? '' : String(row.created_by),
    type: row.type, title: row.title || ADMIN_REQUEST_LABELS[row.type] || 'Demande administrative', description: row.description || '',
    priority: row.priority === 'normal' ? 'normale' : (row.priority || 'normale'), status,
    assigned_to: row.assigned_to ?? null, due_at: toDate(row.due_at),
    checklist: Array.isArray(proc.checklist) ? proc.checklist : (EXIT_REQUEST_TYPES.includes(row.type) ? freshChecklist() : []),
    close_note: proc.close_note || '', completed_at: row.completed_at || null,
    created_at: row.created_at, updated_at: row.updated_at,
  };
}

/** Demandes déjà créées dans Novacab. Une erreur (droits RLS, table absente) n'empêche pas d'afficher les demandes Process. */
export async function fetchNovacabRequests(portefeuilleId) {
  const { data, error } = await supabase.from(NOVACAB_TABLE).select('*').eq('portefeuille_id', portefeuilleId).order('created_at', { ascending: false }).limit(500);
  if (error) return { rows: [], error };
  return { rows: (data || []).map(normalizeNovacabRequest), error: null };
}

/** Fusionne demandes Process et Novacab, plus récentes d'abord. Retourne aussi l'éventuelle erreur Novacab. */
export async function fetchAdminRequestsMerged(portefeuilleId) {
  const [own, legacy] = await Promise.all([fetchAdminRequests(portefeuilleId), fetchNovacabRequests(portefeuilleId)]);
  const rows = [...own, ...legacy.rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return { rows, novacabError: legacy.error };
}

export async function fetchAdminRequests(portefeuilleId) {
  const { data, error } = await supabase.from('process_admin_requests').select('*').eq('portefeuille_id', portefeuilleId).order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  return (data || []).map(row => ({ ...row, checklist: Array.isArray(row.checklist) && row.checklist.length ? row.checklist : (EXIT_REQUEST_TYPES.includes(row.type) ? freshChecklist() : DEFAULT_REQUEST_ACTIONS.map(item => ({ ...item }))) }));
}
export async function createAdminRequest({ portefeuilleId, clientId, createdBy, type, priority, description, dueAt }) {
  const checklist = type === ADMIN_REQUEST_TYPES.EXIT ? EXIT_CHECKLIST : DEFAULT_REQUEST_ACTIONS;
  const { data, error } = await supabase.from('process_admin_requests').insert({
    portefeuille_id: portefeuilleId, client_id: clientId || null, created_by: createdBy,
    type, title: ADMIN_REQUEST_LABELS[type] || 'Demande administrative', description: description.trim(),
    priority, due_at: dueAt || null, checklist, status: 'a_traiter',
  }).select('*').single();
  if (error) throw error;
  return data;
}
/** `request` est la demande complète (Process ou Novacab) : une demande Novacab est mise à jour dans sa table d'origine. */
export async function updateAdminRequest(request, patch) {
  const validationError = validateAdminRequestPatch(request, patch);
  if (validationError) throw new Error(validationError);
  if (request.source === 'novacab') {
    const reserves = patch.status === 'termine_avec_reserves';
    const payload = {
      status: reserves ? 'termine' : patch.status,
      assigned_to: patch.assigned_to ?? null,
      metadata: { ...(request.metadata || {}), process: { ...((request.metadata || {}).process || {}), checklist: patch.checklist ?? request.checklist, close_note: patch.close_note ?? request.close_note, reserves, updated_at: new Date().toISOString() } },
      completed_at: ['termine', 'termine_avec_reserves'].includes(patch.status) ? (patch.completed_at || new Date().toISOString()) : null,
    };
    const { data, error } = await supabase.from(NOVACAB_TABLE).update(payload).eq('id', request.native_id).select('*').single();
    if (error) throw error;
    return normalizeNovacabRequest(data);
  }
  const closing = ['termine','termine_avec_reserves'].includes(patch.status);
  const effective = { ...patch, status: closing ? 'validation_collaborateur' : patch.status, requested_close_status: closing ? patch.status : null, completed_at: null };
  const { data, error } = await supabase.from('process_admin_requests').update({ ...effective, updated_at: new Date().toISOString() }).eq('id', request.id).select('*').single();
  if (error) throw error;
  return data;
}
export async function fetchAdminNotifications(userId) {
  const { data, error } = await supabase.from('process_admin_notifications').select('*').eq('user_id', userId).is('read_at', null).order('created_at', { ascending: false }).limit(30);
  if (error) throw error;
  return data || [];
}
export async function markAdminNotificationRead(id) {
  const { error } = await supabase.from('process_admin_notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
export function subscribeAdminRequests(portefeuilleId, onChange) {
  const channel = supabase.channel(`process-admin-${portefeuilleId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'process_admin_requests', filter: `portefeuille_id=eq.${portefeuilleId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: NOVACAB_TABLE, filter: `portefeuille_id=eq.${portefeuilleId}` }, onChange).subscribe();
  return () => supabase.removeChannel(channel);
}
export function subscribeAdminNotifications(userId, onChange) {
  const channel = supabase.channel(`process-admin-notifications-${userId}`).on('postgres_changes', { event: '*', schema: 'public', table: 'process_admin_notifications', filter: `user_id=eq.${userId}` }, onChange).subscribe();
  return () => supabase.removeChannel(channel);
}

/** Le collaborateur confirme le résultat ou renvoie le dossier en traitement. */
export async function respondToAdminRequest(requestId, accepted, comment = '') {
  const { data, error } = await supabase.rpc('process_admin_request_collaborator_response', { p_request_id: requestId, p_accepted: accepted, p_comment: comment.trim() });
  if (error) throw error;
  return data;
}

export async function fetchAdminActivity(requestId) {
  const { data, error } = await supabase.from('process_admin_activity').select('*').eq('request_id', requestId).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}
