export const UNREPORTED_ACCOUNTING_SOFTWARE = '__non_renseigne__';
export const UNREPORTED_ACCOUNTING_SOFTWARE_LABEL = 'Non renseigné';

const KNOWN_SOFTWARE_LABELS = new Map([
  ['myunisoft', 'MyUnisoft'],
  ['quadra', 'Quadra'],
  ['quadratus', 'Quadra'],
  ['sage', 'Sage'],
  ['cegid', 'Cegid'],
]);

export function normalizeAccountingSoftware(value = '') {
  const software = String(value ?? '').trim();
  return KNOWN_SOFTWARE_LABELS.get(software.toLocaleLowerCase('fr')) || software;
}

export function getClientAccountingSoftware(client = {}) {
  return normalizeAccountingSoftware(client.logiciel ?? client.raw_data?.logiciel ?? client.data?.logiciel ?? '');
}

export function summarizeAccountingSoftware(clients = []) {
  const counts = new Map();
  for (const client of clients) {
    const software = getClientAccountingSoftware(client) || UNREPORTED_ACCOUNTING_SOFTWARE;
    counts.set(software, (counts.get(software) || 0) + 1);
  }
  if (!counts.has(UNREPORTED_ACCOUNTING_SOFTWARE)) counts.set(UNREPORTED_ACCOUNTING_SOFTWARE, 0);
  return [...counts.entries()]
    .map(([software, count]) => ({ software, label: software === UNREPORTED_ACCOUNTING_SOFTWARE ? UNREPORTED_ACCOUNTING_SOFTWARE_LABEL : software, count, percentage: clients.length ? Math.round(count / clients.length * 100) : 0 }))
    .sort((a, b) => a.software === UNREPORTED_ACCOUNTING_SOFTWARE ? 1 : b.software === UNREPORTED_ACCOUNTING_SOFTWARE ? -1 : a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }));
}

export function filterClientsByAccountingSoftware(clients = [], software = 'all') {
  if (!software || software === 'all') return clients;
  return clients.filter(client => {
    const value = getClientAccountingSoftware(client);
    return software === UNREPORTED_ACCOUNTING_SOFTWARE ? !value : value === software;
  });
}
