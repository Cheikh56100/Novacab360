/**
 * Règles de validation interne (ouverture de dossier, LCB-FT).
 * Les rôles autorisés sont stockés dans public.ldm_settings (table conservée) ;
 * la base de données reste l'autorité, ce module n'affiche/masque que les actions.
 */
export const DEFAULT_SETTINGS = {
  approverRoles: ['expert', 'associe', 'admin', 'super_admin'],
  allowSelfApproval: false,
};

export function isApprover(member, settings = DEFAULT_SETTINGS) {
  const roles = new Set([member?.role, ...(member?.roles || [])].filter(Boolean).map(r => String(r).toLowerCase()));
  return (settings.approverRoles || DEFAULT_SETTINGS.approverRoles).some(r => roles.has(r));
}
