const normalizeName = value => String(value || '')
  .trim()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('fr-FR')
  .replace(/\s+/g, ' ');

const isActiveMember = member => {
  const status = normalizeName(member?.statut);
  return !status || !['inactif', 'inactive', 'désactivé', 'desactive', 'désactivée', 'desactivee'].includes(status);
};

export function resolveVatCollaboratorId(row, teamMembers = []) {
  const owner = row?.owner;
  if (owner !== null && owner !== undefined && String(owner).trim() !== '') {
    const match = teamMembers.find(member => String(member.id) === String(owner));
    return match && isActiveMember(match) ? String(match.id) : null;
  }

  const legacyName = normalizeName(row?.legacy?.collab);
  if (!legacyName) return null;
  const match = teamMembers.find(member => isActiveMember(member) && normalizeName(member.nom) === legacyName);
  return match ? String(match.id) : null;
}

export function buildVatCollaboratorOptions(clientRows = [], teamMembers = []) {
  const activeMembers = teamMembers.filter(isActiveMember);
  const assignedIds = new Set(clientRows
    .map(row => resolveVatCollaboratorId(row, activeMembers))
    .filter(Boolean));
  return activeMembers
    .filter(member => assignedIds.has(String(member.id)))
    .sort((a, b) => String(a.nom || '').localeCompare(String(b.nom || ''), 'fr', { sensitivity: 'base' }))
    .map(member => ({ id: String(member.id), nom: member.nom || 'Collaborateur' }));
}

export function filterVatRowsByCollaborator(clientRows = [], collabFilter = 'all', teamMembers = []) {
  if (collabFilter === 'all') return clientRows;
  return clientRows.filter(row => {
    const collaboratorId = resolveVatCollaboratorId(row, teamMembers);
    return collabFilter === 'unassigned' ? !collaboratorId : collaboratorId === String(collabFilter);
  });
}
