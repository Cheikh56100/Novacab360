/**
 * Règles d'accès du cockpit Administration & Direction.
 * Elles reflètent la fonction SQL process_is_admin : les permissions métier
 * restent imposées par RLS, cette fonction ne sert qu'à aligner l'interface.
 */
const normalizeRole = value => String(value || '')
  .trim()
  .toLocaleLowerCase('fr-FR')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[\s-]+/g, '_');

export const ADMINISTRATION_MANAGER_ROLES = new Set([
  'admin', 'super_admin', 'expert', 'direction', 'directeur', 'associe',
]);

export function canManageAdministration(member) {
  // La base ne reconnaît que les membres actifs : même règle côté interface.
  if (normalizeRole(member?.statut || 'actif') !== 'actif') return false;
  const roles = [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])];
  return roles.map(normalizeRole).some(role => ADMINISTRATION_MANAGER_ROLES.has(role));
}
