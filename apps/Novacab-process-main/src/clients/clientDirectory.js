import { isActiveNovacabClient, isArchivedNovacabClient } from '../clientStatus.js';

const normalizeStatus = value => String(value ?? '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

export function classifyClientDirectory(client) {
  if (isArchivedNovacabClient(client)) return 'archived';
  const status = normalizeStatus(client?.statutDossier || 'actif');
  if (['inactif', 'inactive'].includes(status)) return 'inactive';
  if (['transfere', 'transferee', 'transfert', 'transferred'].includes(status)) return 'transferred';
  if (isActiveNovacabClient(client)) return 'active';
  return 'other';
}

export function countClientDirectory(clients = []) {
  return clients.reduce((counts, client) => {
    const category = classifyClientDirectory(client);
    counts[category] += 1;
    counts.all += 1;
    return counts;
  }, { all: 0, active: 0, inactive: 0, transferred: 0, archived: 0, other: 0 });
}

export function filterClientDirectory(clients = [], view = 'active', customIds = null) {
  if (view === 'all') return clients;
  if (view === 'custom') {
    const ids = customIds instanceof Set ? customIds : new Set((customIds || []).map(String));
    return clients.filter(client => ids.has(String(client.id)));
  }
  return clients.filter(client => classifyClientDirectory(client) === view);
}
