import { supabase } from '../supabase';

const RPC = {
  open: 'process_platform_open',
  cabinets: 'process_platform_list_cabinets',
  users: 'process_platform_list_users',
  integrity: 'process_platform_integrity_checks',
  health: 'process_platform_health',
  audit: 'process_platform_audit_list',
  adminCabinets: 'process_platform_admin_list_cabinets',
  createCabinet: 'process_platform_create_cabinet',
  updateCabinet: 'process_platform_update_cabinet',
  updateUserRoles: 'process_platform_update_user_roles',
};

export async function checkPlatformOwner() {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('process_is_platform_owner');
  if (error) return false;
  return data === true;
}

export async function openPlatform() {
  return callPlatform(RPC.open);
}

export async function callPlatform(functionName, args = {}) {
  if (!supabase) throw new Error('Connexion Supabase indisponible.');
  const { data, error } = await supabase.rpc(functionName, args);
  if (error) throw new Error(error.message || 'Lecture Plateforme impossible.');
  return data;
}

export const platformCalls = {
  cabinets: () => callPlatform(RPC.adminCabinets),
  createCabinet: (nom, domaine) => callPlatform(RPC.createCabinet, { p_nom: nom, p_domaine: domaine || null }),
  updateCabinet: (id, nom, domaine) => callPlatform(RPC.updateCabinet, { p_portefeuille_id: id, p_nom: nom, p_domaine: domaine || null }),
  inviteUser: async (payload) => {
    if (!supabase) throw new Error('Connexion Supabase indisponible.');
    const { data, error } = await supabase.functions.invoke('process-platform-invite-user', { body: payload });
    if (error) throw new Error(error.message || 'Envoi de l’invitation impossible.');
    if (data?.error) throw new Error(data.error);
    return data;
  },
  users: () => callPlatform(RPC.users),
  updateUserRoles: (membreId, role, roles) => callPlatform(RPC.updateUserRoles, { p_membre_id: membreId, p_role: role, p_roles: roles }),
  integrity: () => callPlatform(RPC.integrity),
  health: () => callPlatform(RPC.health),
  audit: (limit = 50, cursor = null) => callPlatform(RPC.audit, { p_limit: limit, p_cursor: cursor }),
};
