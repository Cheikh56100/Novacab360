import { toLocalDateOnly } from '../strategic/dateOnly.js';

export const TERMINAL_STATUSES = ['completed', 'cancelled', 'archived'];
export const ACTIVE_STATUSES = ['draft', 'in_progress', 'blocked'];

export function procedureProgress(procedure) {
  const steps = procedure?.pilotage_procedure_steps || [];
  const required = steps.filter(step => step.is_required);
  const included = required.length ? required : steps;
  const totalWeight = included.reduce((sum, step) => sum + Number(step.weight || 1), 0);
  if (!totalWeight) return procedure?.status === 'completed' ? 100 : 0;
  const doneWeight = included.filter(step => ['completed', 'not_applicable'].includes(step.status))
    .reduce((sum, step) => sum + Number(step.weight || 1), 0);
  return Math.round(doneWeight / totalWeight * 100);
}

export function isLate(procedure, today = toLocalDateOnly()) {
  return Boolean(procedure?.due_date && procedure.due_date < today && ![...TERMINAL_STATUSES, 'suspended'].includes(procedure.status));
}

export function summarizeProcedures(rows, today) {
  const total = rows.length;
  const completed = rows.filter(row => row.status === 'completed').length;
  const active = rows.filter(row => ACTIVE_STATUSES.includes(row.status)).length;
  const late = rows.filter(row => isLate(row, today)).length;
  const blocked = rows.filter(row => row.status !== 'suspended' && (row.status === 'blocked' || (row.pilotage_procedure_steps || []).some(step => step.status === 'blocked'))).length;
  const progress = total ? Math.round(rows.reduce((sum, row) => sum + procedureProgress(row), 0) / total) : 0;
  const durations = rows.filter(row => row.status === 'completed' && row.completed_at && row.created_at)
    .map(row => Math.max(0, (new Date(row.completed_at) - new Date(row.created_at)) / 86400000));
  const averageDuration = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;
  return { total, completed, active, late, blocked, progress, completionRate: total ? Math.round(completed / total * 100) : 0, averageDuration, durationSample: durations.length };
}

export function groupCount(rows, key, label = value => value || 'Non renseigné') {
  const counts = new Map();
  rows.forEach(row => {
    const value = label(row[key]);
    counts.set(value, (counts.get(value) || 0) + 1);
  });
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
}
