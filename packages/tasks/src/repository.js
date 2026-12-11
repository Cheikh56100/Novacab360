import { mapSharedTaskToCompta, toSharedTaskPayload, STATUS_TO_SHARED } from './mapping.js';

export function createSharedTasksRepository(supabase, { source = 'novacab' } = {}) {
  if (!supabase) throw new Error('Un client Supabase est requis pour le dépôt de tâches.');

  async function fetchSharedTasks(portefeuilleId) {
  const { data, error } = await supabase
    .from('novacab_mission_tasks')
    .select('*')
    .eq('portefeuille_id', String(portefeuilleId))
    .is('archived_at', null)
    .order('due_date', { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data || []).map(mapSharedTaskToCompta);
}

async function saveSharedTask({ draft, portefeuilleId, actorId, sortOrder = 0 }) {
  const payload = toSharedTaskPayload(draft, portefeuilleId, actorId, sortOrder);
  let query;
  if (draft.id) {
    query = supabase.from('novacab_mission_tasks').update(payload).eq('id', draft.id).eq('portefeuille_id', String(portefeuilleId));
  } else {
    query = supabase.from('novacab_mission_tasks').insert({ ...payload, id: crypto.randomUUID(), created_by: actorId || null });
  }
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  try { await writeSharedTaskEvent(data, draft.id ? 'task_updated' : 'task_created', draft.id ? `Tâche modifiée : ${data.title}` : `Tâche créée : ${data.title}`, actorId); }
  catch (eventError) { throw Object.assign(new Error(`Tâche enregistrée, mais historique non enregistré : ${eventError.message}`), { taskSaved: true }); }
  return mapSharedTaskToCompta(data);
}

async function updateSharedTaskStatus(row, status, actorId) {
  const sharedStatus = STATUS_TO_SHARED[status] || 'to_do';
  const patch = { status: sharedStatus, completed_at: sharedStatus === 'completed' ? new Date().toISOString() : null, updated_by: actorId || null };
  const { data, error } = await supabase.from('novacab_mission_tasks').update(patch).eq('id', row.id).eq('portefeuille_id', String(row.portefeuille_id)).select('*').single();
  if (error) throw error;
  try { await writeSharedTaskEvent(data, 'task_status_changed', `Statut modifié : ${data.title}`, actorId, { status: sharedStatus }); }
  catch (eventError) { throw Object.assign(new Error(`Statut enregistré, mais historique non enregistré : ${eventError.message}`), { taskSaved: true }); }
  return mapSharedTaskToCompta(data);
}

async function archiveSharedTask(row, actorId) {
  const now = new Date().toISOString();
  const { data, error } = await supabase.from('novacab_mission_tasks').update({ archived_at: now, updated_by: actorId || null }).eq('id', row.id).eq('portefeuille_id', String(row.portefeuille_id)).select('*').single();
  if (error) throw error;
  try { await writeSharedTaskEvent(data, 'task_archived', `Tâche archivée : ${data.title}`, actorId); }
  catch (eventError) { throw Object.assign(new Error(`Tâche archivée, mais historique non enregistré : ${eventError.message}`), { taskSaved: true }); }
}

async function writeSharedTaskEvent(task, eventType, description, actorId, payload = {}) {
  const { error } = await supabase.from('novacab_mission_events').insert({
    mission_id: task.mission_id || null,
    task_id: task.id,
    portefeuille_id: String(task.portefeuille_id),
    event_type: eventType,
    description,
    payload: { ...payload, source, task_title: task.title },
    created_by: actorId || null,
  });
  if (error) throw error;
}

  return { fetchSharedTasks, saveSharedTask, updateSharedTaskStatus, archiveSharedTask, writeSharedTaskEvent };
}
