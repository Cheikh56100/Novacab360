/** Minimal mapping helpers shared by the Novacab read-only bridge. */
const FULL_DOSSIER_ROLES = new Set(['admin','super_admin','expert','directeur_mission','directeur_de_mission']);
const roleKey = value => String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_');

/** Profils autorisés à consulter l'intégralité du portefeuille. */
export function hasFullNovacabDossierAccess(member) {
  return [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])].some(role => FULL_DOSSIER_ROLES.has(roleKey(role)));
}

/** Filtrage UI en défense complémentaire : l'autorité finale reste la RLS Supabase. */
export function filterNovacabClientsForMember(clients, member) {
  if (!member?.id || member?.statut && roleKey(member.statut) !== 'actif') return [];
  if (hasFullNovacabDossierAccess(member)) return clients || [];
  const memberId = String(member.id);
  const memberName = String(member.nom || '').trim().toLocaleLowerCase('fr');
  return (clients || []).filter(client => {
    const ids = [client.responsableId, client.expertId, client.chefMissionId, client.collaborateurAssistantId].filter(Boolean).map(String);
    if (ids.includes(memberId)) return true;
    // Compatibilité des anciens dossiers dont les affectations ne contiennent qu'un nom.
    if (!memberName) return false;
    const names = [client.responsableName, client.expertName, client.chefMissionName, client.collaborateurAssistantName].filter(Boolean).map(v => String(v).trim().toLocaleLowerCase('fr'));
    return names.includes(memberName);
  });
}

export function normalizeNovacabClientRow(row = {}) {
  const nom = String(row.nom || row.raison_sociale || '').trim();
  const siren = String(row.siren || '').trim();
  const siret = String(row.siret || '').trim();
  return {
    id: String(row.id || ''),
    portefeuilleId: row.portefeuille_id == null ? null : String(row.portefeuille_id),
    nom: nom || 'Dossier sans dénomination',
    siren,
    siret,
    dossierNumber: String(row.dossier_number || row.dossier_number_alt || row.dossier_number_snake || row.numero_dossier || '').trim(),
    accountNumber: String(row.account_number || row.account_number_alt || row.account_number_snake || '').trim(),
    statutDossier: String(row.statut_dossier || 'actif').trim().toLowerCase(),
    billingSuspended: row.billing_suspended === true || row.billing_suspended === 'true',
    // Novacab utilise un objet { date, par } pour l'archivage réel ; null signifie désarchivé.
    archiveDossier: row.archive_dossier ?? null,
    // Marqueur de corbeille Novacab : dossier à exclure complètement de Process.
    corbeilleDossier: row.corbeille_dossier ?? null,
    // Novacab stocke le collaborateur principal dans data.collaborateur_id ;
    // data.collab conserve son libellé historique. responsable_id reste un repli.
    responsableId: (row.collaborateur_id ?? row.responsable_id ?? row.responsable_id_camel ?? row.responsableId) == null ? null : String(row.collaborateur_id ?? row.responsable_id ?? row.responsable_id_camel ?? row.responsableId),
    responsableName: String(row.collab || '').trim(),
    // Les affectations opérationnelles sont conservées ; le champ directeurMission reste historique et ne pilote plus les droits.
    expertId: row.expert_id == null ? null : String(row.expert_id),
    expertName: String(row.expert || '').trim(),
    directeurMissionId: row.directeurMission_id == null ? null : String(row.directeurMission_id),
    directeurMissionName: String(row.directeurMission || '').trim(),
    chefMissionId: row.chefMission_id == null ? null : String(row.chefMission_id),
    chefMissionName: String(row.chefMission || '').trim(),
    collaborateurAssistantId: row.collaborateurAssistant_id == null ? null : String(row.collaborateurAssistant_id),
    collaborateurAssistantName: String(row.collaborateurAssistant || '').trim(),
    // Données métiers historiques lues depuis Novacab pour leur reprise dans Process.
    ageAgoHistory: row.age_ago_history && typeof row.age_ago_history === 'object' ? row.age_ago_history : {},
    ageExtraordinaire: row.age_extraordinaire && typeof row.age_extraordinaire === 'object' ? row.age_extraordinaire : {},
    annualData: row.annual_data && typeof row.annual_data === 'object' ? row.annual_data : {},
    administration: row.administration && typeof row.administration === 'object' ? row.administration : {},
    formeJuridique: String(row.forme_juridique || '').trim(),
    dateOuvertureExercice: String(row.date_ouverture_exercice || '').trim(),
    dateCloture: String(row.date_cloture || '').trim(),
    typePremierExercice: String(row.type_premier_exercice || '').trim(),
    dateCreation: String(row.date_creation || '').trim(),
    dateSortie: String(row.date_sortie || '').trim(),
  };
}

export function normalizeNovacabTeamRow(row = {}) {
  return {
    id: row.id == null ? null : String(row.id),
    authUserId: row.auth_user_id == null ? null : String(row.auth_user_id),
    nom: String(row.nom || '').trim(),
    email: String(row.email || '').trim(),
    role: String(row.role || '').trim(),
    roles: Array.isArray(row.roles) ? row.roles.filter(Boolean) : [],
    statut: String(row.statut || '').trim(),
    portefeuilleId: row.portefeuille_id == null ? null : String(row.portefeuille_id),
    cabinetNom: String(row.cabinet_nom || '').trim(),
  };
}

/**
 * Profil de fusion d'un client (lettre de mission). Les clés JSONB de Novacab sont supposées ;
 * toute valeur absente reste modifiable à la main dans l'éditeur de lettre.
 */
export function normalizeClientProfile(row = {}) {
  const s = v => String(v ?? '').trim();
  return {
    id: s(row.id),
    nom: s(row.nom || row.raison_sociale),
    siren: s(row.siren),
    formeJuridique: s(row.forme_juridique || row.forme),
    adresse: s(row.adresse || row.adresse_siege),
    representant: s(row.representant || row.dirigeant),
  };
}
