const INVENTORY_MANAGER_ROLES = new Set([
  'admin',
  'super_admin',
  'expert',
  'directeur_mission',
  'directeur_de_mission',
]);

const normalizeRole = value => String(value || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[ -]+/g, '_');

/** Gestion complète de l'inventaire réservée aux profils d'encadrement. */
export function canManageCollaboratorInventory(member) {
  return [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])]
    .some(role => INVENTORY_MANAGER_ROLES.has(normalizeRole(role)));
}
