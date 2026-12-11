const ACTIVE_CLIENT = value => !value || String(value).trim().toLowerCase() === 'actif';
const LABELS = {
  ebics: 'EBICS', box: 'Box', facturation_electronique: 'Facturation électronique'
};
import { getClientAssignments } from './comprehensiveReport.js';
const canonicalCategory = value => {
  const key = String(value || '').trim().toLowerCase().replace(/[ -]+/g, '_');
  if (['facturation_electronique', 'e_facturation', 'facturation_electronique_clients'].includes(key)) return 'facturation_electronique';
  return key;
};

export function isProcedureCovered(procedure) {
  if (!procedure || procedure.status === 'suspended') return false;
  if (canonicalCategory(procedure.category) === 'ebics') {
    return procedure.ebics_is_active !== false && procedure.ebics_bank_status === 'validated';
  }
  return procedure.status === 'completed';
}

export function buildCoverageReport({ clients = [], procedures = [], collaborators = [], selectedCollaborator = '' } = {}) {
  const activeClients = clients.filter(client => ACTIVE_CLIENT(client.statutDossier));
  const teamById = new Map(collaborators.map(person => [String(person.team_member_id || ''), person]));
  const groups = new Map();
  for (const person of collaborators) {
    const id = person.user_id ? String(person.user_id) : `team:${String(person.team_member_id || '')}`;
    if (person.team_member_id) groups.set(id, { id, name: person.display_name || 'Responsable', clients: [] });
  }
  for (const client of activeClients) {
    const assignments = getClientAssignments(client, collaborators, teamById);
    const unique = new Map(assignments.filter(item => item.personId).map(item => [item.personId, item]));
    if (!unique.size) {
      if (!groups.has('unassigned')) groups.set('unassigned', { id: 'unassigned', name: 'Non attribué', clients: [] });
      groups.get('unassigned').clients.push(client);
    } else for (const [id] of unique) groups.get(id)?.clients.push(client);
  }
  for (const person of collaborators) {
    const memberId = String(person.team_member_id || '');
    const id = person.user_id ? String(person.user_id) : `team:${memberId}`;
    if (memberId && !groups.has(id)) groups.set(id, { id, name: person.display_name || 'Collaborateur', clients: [] });
  }
  const makeMetrics = clientSet => {
    const ids = new Set(clientSet.map(c => String(c.id)));
    const relevant = procedures.filter(p => ids.has(String(p.client_id)));
    const categories = [...new Set([...Object.keys(LABELS), ...relevant.map(p => canonicalCategory(p.category)).filter(Boolean)])];
    const coverage = categories.map(category => {
      const covered = new Set(relevant.filter(p => canonicalCategory(p.category) === category && isProcedureCovered(p)).map(p => String(p.client_id)));
      return { category, label: LABELS[category] || category.replace(/[_-]+/g, ' ').replace(/^./, x => x.toUpperCase()), covered: covered.size, total: clientSet.length };
    });
    return { activeClients: clientSet.length, coverage };
  };
  const rows = [...groups.values()].map(group => ({ id: group.id, name: group.name, ...makeMetrics(group.clients) })).sort((a,b) => a.name.localeCompare(b.name, 'fr'));
  const cabinet = makeMetrics(activeClients);
  const selected = selectedCollaborator ? rows.filter(row => row.id === selectedCollaborator) : rows;
  return { activeClients: activeClients.length, cabinet, collaborators: selected, unassigned: rows.find(row => row.id === 'unassigned') || null };
}
