const isoDate = value => String(value || '').slice(0, 10);

export function mondayOfEntryDate(value) {
  const date = new Date(`${isoDate(value)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`;
}

/**
 * Adapte le référentiel NOVACAB Temps à la forme attendue par le calcul Process.
 * Une semaine est considérée validée dès qu'une validation personnelle existe,
 * qu'elle soit complète ou non : le collaborateur peut valider une semaine
 * incomplète, qui reste alors signalée dans NOVACAB Temps.
 */
export function toValidatedProfitabilityEntries({ entries = [], validations = [], teamMembers = [] }) {
  const validatedWeeks = new Set(validations.map(row => `${row.owner_id}:${isoDate(row.week_start)}`));
  const memberByUser = new Map(teamMembers.filter(row => row.auth_user_id).map(row => [String(row.auth_user_id), String(row.id)]));
  return entries
    .filter(row => validatedWeeks.has(`${row.owner_id}:${mondayOfEntryDate(row.entry_date)}`))
    .map(row => ({
      id: row.id,
      client_id: row.client_id ? String(row.client_id) : null,
      team_member_id: memberByUser.get(String(row.owner_id)) || null,
      owner_id: row.owner_id,
      work_date: isoDate(row.entry_date),
      duration_minutes: Number(row.duration_minutes) || 0,
      status: 'validated',
      billable: Boolean(row.is_billable),
      internal_category: row.internal_category || null,
      mission_label: row.mission_label_snapshot || row.mission_name || '',
      mission_task_id: row.mission_task_id || null,
      activity_scope: row.activity_scope,
      description: row.description || '',
    }));
}
