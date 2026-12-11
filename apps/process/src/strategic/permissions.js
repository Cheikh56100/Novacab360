const roleKey = value => String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_');
const MANAGER_ROLES = new Set(['admin', 'super_admin', 'expert', 'directeur_mission', 'directeur_de_mission', 'chef_mission', 'chef_de_mission']);

export function canManagePilotageActions(member) {
  return [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])].map(roleKey).some(role => MANAGER_ROLES.has(role));
}

export function canUpdatePilotageAction(member, action, userId) {
  if (canManagePilotageActions(member)) return true;
  const ownMemberId = member?.id == null ? '' : String(member.id);
  return Boolean(userId && (String(action?.created_by || '') === String(userId) || (ownMemberId && String(action?.assigned_to || '') === ownMemberId)));
}
