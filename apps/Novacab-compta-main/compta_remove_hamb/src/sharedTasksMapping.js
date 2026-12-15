export const STATUS_TO_SHARED = {
  a_faire: 'to_do',
  en_cours: 'in_progress',
  termine: 'completed',
  bloque: 'blocked',
  annulee: 'cancelled',
};
const STATUS_FROM_SHARED = {
  to_do: 'a_faire',
  planned: 'a_faire',
  a_planifier: 'a_faire',
  a_demarrer: 'a_faire',
  in_progress: 'en_cours',
  en_cours: 'en_cours',
  blocked: 'bloque',
  en_attente: 'bloque',
  completed: 'termine',
  realisee: 'termine',
  controlee: 'termine',
  done: 'termine',
  cancelled: 'annulee',
  annulee: 'annulee',
};
export const PRIORITY_TO_SHARED = { faible: 'low', normale: 'normal', haute: 'high', urgente: 'urgent' };
const PRIORITY_FROM_SHARED = { faible: 'faible', basse: 'faible', low: 'faible', normale: 'normale', normal: 'normale', haute: 'haute', high: 'haute', urgente: 'urgente', urgent: 'urgente' };

export function mapSharedTaskToCompta(row) {
  return {
    id: row.id,
    mission_id: row.mission_id || null,
    portefeuille_id: row.portefeuille_id,
    nom: row.title || '',
    categorie: row.category || 'Production',
    client_id: row.client_id || '',
    responsable_id: row.responsible_id || '',
    assignee_id: row.responsible_id || '',
    statut: STATUS_FROM_SHARED[String(row.status || '').toLowerCase()] || 'a_faire',
    priorite: PRIORITY_FROM_SHARED[String(row.priority || '').toLowerCase()] || 'normale',
    date_echeance: row.due_date || '',
    heure_debut: row.start_time || '',
    duree_minutes: row.duration_minutes ?? '',
    commentaire: row.description || '',
    element_attendu: row.expected_item || '',
    recurrence: row.recurrence || '',
    recurrence_fin: row.recurrence_end || '',
    date_archivage: row.archived_at || null,
    date_realisation: row.completed_at || null,
    created_by: row.created_by || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function toSharedTaskPayload(draft, portefeuilleId, actorId, sortOrder = 0) {
  const status = STATUS_TO_SHARED[draft.statut] || 'to_do';
  return {
    mission_id: null,
    portefeuille_id: String(portefeuilleId),
    client_id: draft.client_id ? String(draft.client_id) : null,
    title: String(draft.nom || '').trim(),
    category: draft.categorie || null,
    responsible_id: draft.responsable_id ? String(draft.responsable_id) : null,
    status,
    priority: PRIORITY_TO_SHARED[draft.priorite] || 'normal',
    due_date: draft.date_echeance || null,
    start_time: draft.heure_debut || null,
    duration_minutes: draft.duree_minutes === '' || draft.duree_minutes == null ? null : Number(draft.duree_minutes),
    description: draft.commentaire || null,
    expected_item: draft.element_attendu || null,
    recurrence: draft.recurrence || null,
    recurrence_end: draft.recurrence_fin || null,
    completed_at: status === 'completed' ? (draft.completed_at || new Date().toISOString()) : null,
    sort_order: sortOrder,
    updated_by: actorId || null,
  };
}

