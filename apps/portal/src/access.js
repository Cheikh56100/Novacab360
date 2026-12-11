export function roleKey(value) {
  return String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_');
}

export function isActiveMember(member) {
  const status = roleKey(member?.statut || 'actif');
  return status === 'actif' || status === 'active';
}

export function hasPortalAdminAccess(member) {
  const roles = [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])].map(roleKey);
  return roles.some(role => role === 'admin' || role === 'super_admin');
}

export function resolvePortalModules(member) {
  const admin = hasPortalAdminAccess(member);
  return {
    compta: isActiveMember(member),
    process: isActiveMember(member) && admin,
    taxNotices: isActiveMember(member) && admin,
    annualFilings: isActiveMember(member) && admin,
  };
}

export function requiresPortalPasswordSetup(event, user) {
  return event === 'PASSWORD_RECOVERY' || user?.user_metadata?.invited_by_platform === true;
}
