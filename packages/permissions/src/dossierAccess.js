const MANAGER_ROLES = new Set(['expert', 'directeur_mission', 'directeur_de_mission']);
const ADMIN_ROLES = new Set(['admin', 'super_admin']);
const ASSIGNMENT_FIELDS = [
  ['collaborateur_id', 'responsable_id', 'responsableId'], ['expert_id', 'expertId'],
  ['chefMission_id', 'chefMissionId'], ['collaborateurAssistant_id', 'collaborateurAssistantId'],
];
const ASSIGNMENT_NAMES = [['collab', 'responsableName'], ['expert', 'expertName'], ['chefMission', 'chefMissionName'], ['collaborateurAssistant', 'collaborateurAssistantName']];
export function roleKey(value) { return String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_'); }
export function memberRoles(member) { return [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])].map(roleKey).filter(Boolean); }
export function canSwitchDossierMode(member) { const roles = memberRoles(member); return !roles.some(role => ADMIN_ROLES.has(role)) && roles.some(role => MANAGER_ROLES.has(role)); }
export function isAdminDossierMember(member) { return memberRoles(member).some(role => ADMIN_ROLES.has(role)); }
/** Accès global au portefeuille pour les profils de direction et d'administration. */
export function hasFullDossierAccess(member) { return isAdminDossierMember(member) || canSwitchDossierMode(member); }
export function isMarked(value) { if (value === null || value === undefined || value === false) return false;
  if (typeof value === 'string') return !['', 'false', '0', 'null', 'non', 'no'].includes(value.trim().toLowerCase());
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return value === true; }

function portfolioMatches(row, member) {
  const memberPortfolio = member?.portefeuille_id ?? member?.portefeuilleId;
  const rowPortfolio = row?.portefeuille_id ?? row?.portefeuilleId;
  return Boolean(memberPortfolio && rowPortfolio && String(memberPortfolio) === String(rowPortfolio));
}
function personNameKey(value) { return String(value || '').trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' '); }
function isAssignedToMember(row, member) {
  const id = String(member?.id || '');
  if (!id) return false;
  for (const fields of ASSIGNMENT_FIELDS) for (const field of fields) {
    const value = row?.[field];
    if (value !== null && value !== undefined && String(value) === id) return true;
  }
  const name = personNameKey(member?.nom);
  if (!name) return false;
  for (const fields of ASSIGNMENT_NAMES) for (const field of fields) {
    const value = row?.[field];
    if (value && personNameKey(value) === name) return true;
  }
  return false;
}
export function filterDossiersForMember(rows = [], member, mode = 'direction') {
  if (!member?.id || (member?.statut && roleKey(member.statut) !== 'actif')) return [];
  const scoped = (rows || []).filter(row => !isMarked(row?.corbeille_dossier ?? row?.corbeilleDossier));
  const portfolioRows = scoped.filter(row => portfolioMatches(row, member));
  if (isAdminDossierMember(member)) return portfolioRows;
  if (canSwitchDossierMode(member)) return mode === 'mes_dossiers' ? portfolioRows.filter(row => isAssignedToMember(row, member)) : portfolioRows;
  return portfolioRows.filter(row => isAssignedToMember(row, member));
}
