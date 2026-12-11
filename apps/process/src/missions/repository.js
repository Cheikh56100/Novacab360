import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly.js';

export const PROCESS_TO_EXECUTION = { planned: 'a_demarrer', in_progress: 'en_cours', blocked: 'en_attente', completed: 'realisee', cancelled: 'annulee' };
export const EXECUTION_TO_PROCESS = { a_demarrer: 'planned', en_cours: 'in_progress', en_attente: 'blocked', realisee: 'completed', controlee: 'completed', annulee: 'cancelled' };
export const PROCESS_TO_PRIORITY = { low: 'faible', normal: 'normale', high: 'haute' };
export const PRIORITY_TO_PROCESS = { faible: 'low', normale: 'normal', haute: 'high', urgente: 'high' };

export function mapSharedMission(row, taskRows = [], clients = [], team = []) {
  const client = clients.find(c => String(c.id) === String(row.client_id));
  const responsible = team.find(t => String(t.id) === String(row.responsible_id));
  return {
    ...row,
    client_name: client?.nom || client?.raison_sociale || 'Client',
    status: EXECUTION_TO_PROCESS[row.execution_status] || 'planned',
    priority: PRIORITY_TO_PROCESS[row.priority] || 'normal',
    mission_type: row.mission_type || 'other',
    start_date: row.start_date || '',
    due_date: row.due_date || '',
    details: {
      ...(row.details || {}),
      responsible: responsible?.nom || '',
      description: row.description || '',
      tasks: taskRows.filter(t => String(t.mission_id) === String(row.id)).sort((a,b) => a.sort_order-b.sort_order).map(t => ({
        id: t.id, title: t.title, responsible: t.responsible_id || '', due_date: t.due_date || '',
        done: ['realisee','completed','done'].includes(String(t.status).toLowerCase()),
      })),
    },
  };
}

export function toSharedMissionPayload(form, portfolio, clientId, actorId, team = []) {
  const member = team.find(t => String(t.id) === String(form.responsible));
  return {
    portefeuille_id: String(portfolio), client_id: String(clientId), title: form.title.trim(),
    mission_type: form.mission_type || 'other', espace: ['social','juridique'].includes(form.mission_type) ? form.mission_type : 'process',
    category: form.category || null, execution_status: PROCESS_TO_EXECUTION[form.status] || 'a_demarrer',
    control_status: 'pending', priority: PROCESS_TO_PRIORITY[form.priority] || 'normale',
    requested_at: form.requested_at || toLocalDateOnly(),
    start_date: form.start_date || null, due_date: form.due_date || null,
    responsible_id: member?.id ? String(member.id) : null, documents_received: 'non',
    description: form.description || null, details: {}, updated_by: actorId || null,
  };
}

export async function replaceMissionTasks(missionId, portfolio, tasks, actorId, clientId = null) {
  const { data: existing, error: readError } = await supabase.from('novacab_mission_tasks').select('id,title').eq('mission_id', missionId).eq('portefeuille_id', String(portfolio)).is('archived_at', null);
  if (readError) throw readError;
  const clean = (tasks || []).filter(t => String(t.title || '').trim());
  const keep = new Set(clean.filter(t => t.id).map(t => String(t.id)));
  const remove = (existing || []).filter(t => !keep.has(String(t.id))).map(t => t.id);
  for (let i=0; i<clean.length; i++) {
    const t = clean[i];
    const payload = { mission_id: missionId, portefeuille_id: String(portfolio), client_id: clientId ? String(clientId) : null, title: String(t.title).trim(), responsible_id: t.responsible || null, due_date: t.due_date || null, status: t.done ? 'realisee' : 'a_planifier', completed_at: t.done ? (t.completed_at || new Date().toISOString()) : null, priority: 'normale', sort_order: i, updated_by: actorId || null, archived_at: null };
    const isUpdate = Boolean(t.id);
    const result = isUpdate
      ? await supabase.from('novacab_mission_tasks').update(payload).eq('id', t.id).eq('portefeuille_id', String(portfolio)).select('id,title').single()
      : await supabase.from('novacab_mission_tasks').insert({ ...payload, created_by: actorId || null }).select('id,title').single();
    if (result.error) throw result.error;
    await addMissionEvent({ missionId, taskId: result.data.id, portfolio, type: isUpdate ? 'task_updated' : 'task_created', description: `${isUpdate ? 'Tâche modifiée' : 'Tâche créée'} : ${result.data.title}`, actorId, payload: { source: 'process' } });
  }
  if (remove.length) {
    const removedRows = (existing || []).filter(t => remove.includes(t.id));
    const { error } = await supabase.from('novacab_mission_tasks').update({ archived_at: new Date().toISOString(), updated_by: actorId || null }).in('id', remove).eq('portefeuille_id', String(portfolio));
    if (error) throw error;
    for (const task of removedRows) {
      await addMissionEvent({ missionId, taskId: task.id, portfolio, type: 'task_archived', description: `Tâche archivée : ${task.title}`, actorId, payload: { source: 'process' } });
    }
  }
}

export async function addMissionEvent({ missionId = null, taskId = null, portfolio, type, description, actorId, payload = {} }) {
  const { error } = await supabase.from('novacab_mission_events').insert({ mission_id: missionId, task_id: taskId, portefeuille_id: String(portfolio), event_type: type, description, payload, created_by: actorId || null });
  if (error) throw error;
}
