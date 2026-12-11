const TABLE_LABELS = {
  'public.acces_organismes_sociaux': 'Accès aux organismes sociaux',
  'public.client_audit': 'Journal d’audit client',
  'public.pilotage_ago_records': 'Enregistrements AGE / AGO',
  'public.pilotage_client_deletion_requests': 'Demandes de suppression',
  'public.pilotage_client_profiles': 'Fiches clients',
  'public.pilotage_platform_history': 'Historique de la plateforme',
  'public.pilotage_quotes': 'Devis',
  'public.process_client_budgets': 'Budgets clients',
};

function parseBlockers(message) {
  const marker = /dépendances\s*:\s*/i.exec(message);
  if (!marker) return null;
  const tail = message.slice(marker.index + marker[0].length);
  const start = tail.indexOf('[');
  const end = tail.lastIndexOf(']');
  if (start < 0 || end < start) return null;
  const candidate = tail.slice(start, end + 1);
  for (const value of [candidate, candidate.replace(/\\"/g, '"')]) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.filter(item => item && typeof item === 'object');
    } catch { /* essayer la variante échappée */ }
  }
  return null;
}

function tableLabel(table) {
  const normalized = String(table || '').trim();
  if (TABLE_LABELS[normalized]) return TABLE_LABELS[normalized];
  const name = normalized.split('.').pop() || normalized;
  return name.replace(/^pilotage_/, '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
}

/** Converts PostgreSQL's JSONB dependency list into a readable French message. */
export function formatClientDeletionError(message) {
  const text = String(message || 'Suppression impossible.');
  const blockers = parseBlockers(text);
  if (!blockers?.length) return text;

  const lines = blockers.map(item => {
    const count = Math.max(0, Number(item.count) || 0);
    const table = String(item.table || 'table inconnue');
    return `• ${count} enregistrement${count > 1 ? 's' : ''} — ${tableLabel(table)} (${table})`;
  });
  return [
    'Suppression bloquée : des données sont encore rattachées au dossier.',
    'Éléments à traiter avant de relancer la suppression :',
    ...lines,
    'Traitez ces éléments dans leurs modules respectifs, selon leurs règles d’archivage et de conservation. La suppression n’a pas été forcée.',
  ].join('\n');
}
