/** Les statuts métier Novacab et l'archivage administratif sont deux notions distinctes. */
export function isArchivedNovacabClient(client) {
  if (!client || typeof client !== 'object') return false;
  const marker = client.archiveDossier ?? client.archive_dossier ?? client.isArchived ?? client.is_archived;
  if (marker === null || marker === undefined || marker === false) return false;
  if (typeof marker === 'string') return marker.trim().length > 0;
  if (typeof marker === 'object') return Object.keys(marker).length > 0;
  return marker === true;
}

export function isActiveNovacabClient(clientOrStatus) {
  if (clientOrStatus && typeof clientOrStatus === 'object') {
    if (isArchivedNovacabClient(clientOrStatus)) return false;
    const status = String(clientOrStatus.statutDossier || 'actif').trim().toLowerCase();
    return !status || ['actif', 'active'].includes(status);
  }
  const status = String(clientOrStatus || 'actif').trim().toLowerCase();
  return !status || ['actif', 'active'].includes(status);
}

export function novacabClientStatusLabel(value) {
  const status = String(value || 'actif').trim().toLowerCase();
  return ({
    actif: 'Actif',
    active: 'Actif',
    inactif: 'Inactif',
    inactive: 'Inactif',
    transfert: 'Transféré',
    transfere: 'Transféré',
    archive: 'Archivé',
    archived: 'Archivé',
    cloture: 'Clôturé',
    clôturé: 'Clôturé',
    ferme: 'Fermé',
    fermé: 'Fermé',
  })[status] || (status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Actif');
}


/** Identifie les dossiers inactifs, conservés dans Novacab mais présentés à part du budget actif. */
export function isInactiveNovacabClient(client) {
  if (!client || typeof client !== 'object') return false;
  const status = String(client.statutDossier || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return ['inactif', 'inactive'].includes(status);
}

/** Exclut du budget cabinet les dossiers inactifs, transférés ou archivés, sans les supprimer du référentiel. */
export function isExcludedFromCabinetBudget(client) {
  if (!client || typeof client !== 'object') return false;
  if (isArchivedNovacabClient(client) || isInactiveNovacabClient(client)) return true;
  const status = String(client.statutDossier || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return ['transfere', 'transferee', 'transfert', 'archive', 'archivee', 'archived'].includes(status);
}

/** Un dossier placé dans la corbeille Novacab ne doit plus apparaître dans Process. */
export function isTrashedNovacabClient(client) {
  if (!client || typeof client !== 'object') return false;
  const marker = client.corbeilleDossier;
  if (marker === null || marker === undefined || marker === false) return false;
  if (typeof marker === 'string') return marker.trim().length > 0;
  if (typeof marker === 'object') return Object.keys(marker).length > 0;
  return marker === true;
}

/** Dossier opérationnel : exclut l'archivage administratif et les statuts d'archive.
 * Les dossiers archivés restent dans le registre et dans les historiques.
 */
export function isOperationalNovacabClient(client) {
  if (!client || typeof client !== 'object') return false;
  if (isArchivedNovacabClient(client)) return false;
  const status = String(client.statutDossier || client.statut_dossier || client.client_status || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return !['archive', 'archivee', 'archived'].includes(status);
}

export function filterOperationalNovacabClients(clients = []) {
  return (Array.isArray(clients) ? clients : []).filter(isOperationalNovacabClient);
}
