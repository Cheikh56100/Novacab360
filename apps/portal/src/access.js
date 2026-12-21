export function roleKey(value) {
  return String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_');
}

export function isActiveMember(member) {
  const status = roleKey(member?.statut || 'actif');
  return status === 'actif' || status === 'active';
}


export function isSuperAdmin(member) {
  const roles = [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])].map(roleKey);
  return roles.includes('super_admin');
}

export function hasPortalAdminAccess(member) {
  const roles = [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])].map(roleKey);
  return roles.some(role => role === 'admin' || role === 'super_admin');
}

export function resolvePortalModules(member, entitlements = {}) {
  const admin = hasPortalAdminAccess(member);
  return {
    compta: isActiveMember(member) && (isSuperAdmin(member) || entitlements.compta === true),
    process: isActiveMember(member) && admin && (isSuperAdmin(member) || entitlements.process === true),
    ofxBridge: isActiveMember(member) && entitlements.ofxBridge === true,
    taxNotices: isActiveMember(member) && entitlements.suiviAvis === true,
    paperasse: isActiveMember(member) && entitlements.paperasse === true,
    temps: isActiveMember(member) && entitlements.temps === true,
    facturation: isActiveMember(member) && (isSuperAdmin(member) || entitlements.facturation === true),
    timeTracking: isActiveMember(member) && (isSuperAdmin(member) || entitlements.temps === true),
  };
}

export function requiresPortalPasswordSetup(event, user) {
  return event === 'PASSWORD_RECOVERY' || user?.user_metadata?.invited_by_platform === true;
}
