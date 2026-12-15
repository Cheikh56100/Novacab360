const ANSWER_LABELS = { yes: 'Oui', no: 'Non', na: 'N/A', Faible: 'Faible', Moyen: 'Moyen', Élevé: 'Élevé' };

function normalize(value) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function compareMissionReviews(previous, current) {
  if (!previous) return { status: 'no-previous', changes: [], previousYear: null, currentYear: current?.exercice ?? null };
  const before = previous.answers || {};
  const after = current?.answers || {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  const changes = [];
  for (const key of keys) {
    if (key.startsWith('section_') && key.endsWith('_comment')) continue;
    const oldEntry = before[key] || {};
    const newEntry = after[key] || {};
    for (const field of ['value', 'risk']) {
      const oldValue = normalize(oldEntry[field]);
      const newValue = normalize(newEntry[field]);
      if (oldValue !== newValue) {
        changes.push({
          id: `${key}.${field}`,
          questionId: key,
          field,
          previous: oldValue ? (ANSWER_LABELS[oldValue] || oldValue) : 'Non renseigné',
          current: newValue ? (ANSWER_LABELS[newValue] || newValue) : 'Non renseigné',
          kind: !oldValue ? 'added' : !newValue ? 'removed' : 'changed',
        });
      }
    }
  }
  if (normalize(previous.decision) !== normalize(current?.decision)) {
    changes.push({ id: 'decision', questionId: 'decision', field: 'decision', previous: previous.decision || 'Non renseignée', current: current?.decision || 'Non renseignée', kind: 'changed' });
  }
  return { status: changes.length ? 'changes' : 'unchanged', changes, previousYear: previous.exercice ?? null, currentYear: current?.exercice ?? null };
}
