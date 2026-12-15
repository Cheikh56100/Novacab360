const FULL_DOSSIER_ROLES = new Set(['admin','super_admin','expert','directeur_mission','directeur_de_mission']);

export function roleKey(value) {
  return String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_');
}

export function hasFullDossierAccess(member) {
  return [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])]
    .some(role => FULL_DOSSIER_ROLES.has(roleKey(role)));
}

export function isMarked(value) {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === 'string') return !['', 'false', '0', 'null', 'non', 'no'].includes(value.trim().toLowerCase());
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return value === true;
}

/**
 * Filtrage applicatif de défense en profondeur. La RLS Supabase demeure
 * l'autorité de sécurité et doit appliquer le même périmètre côté serveur.
 */
export function filterClientRowsForMember(rows = [], member) {
  if (!member?.id || (member?.statut && roleKey(member.statut) !== 'actif')) return [];
  const visible = (rows || []).filter(row => !isMarked(row.corbeille_dossier));
  if (hasFullDossierAccess(member)) return visible;

  const memberId = String(member.id);
  const memberName = String(member.nom || '').trim().toLocaleLowerCase('fr');
  return visible.filter(row => {
    const ids = [
      row.collaborateur_id, row.responsable_id, row.responsable_id_camel,
      row.expert_id, row.chefMission_id,
      row.collaborateurAssistant_id,
    ].filter(Boolean).map(String);
    if (ids.includes(memberId)) return true;
    if (!memberName) return false;
    const names = [row.collab, row.expert, row.chefMission, row.collaborateurAssistant]
      .filter(Boolean).map(value => String(value).trim().toLocaleLowerCase('fr'));
    return names.includes(memberName);
  });
}
