/** Mapping canonique du référentiel clients Novacab, partagé par Process et Compta. */
export function normalizeNovacabClientRow(row = {}, { includeProcessFields = false } = {}) {
  const nom = String(row.nom || row.raison_sociale || '').trim();
  const siren = String(row.siren || '').trim();
  const siret = String(row.siret || '').trim();
  const normalized = {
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
    // Marqueur de corbeille Novacab : le filtre d'application reste explicite.
    corbeilleDossier: row.corbeille_dossier ?? null,
    // Le collaborateur principal est prioritaire ; responsable_id reste un repli historique.
    responsableId: (row.collaborateur_id ?? row.responsable_id ?? row.responsable_id_camel ?? row.responsableId) == null
      ? null
      : String(row.collaborateur_id ?? row.responsable_id ?? row.responsable_id_camel ?? row.responsableId),
    responsableName: String(row.collab || '').trim(),
    expertId: row.expert_id == null ? null : String(row.expert_id),
    expertName: String(row.expert || '').trim(),
    directeurMissionId: row.directeurMission_id == null ? null : String(row.directeurMission_id),
    directeurMissionName: String(row.directeurMission || '').trim(),
    chefMissionId: row.chefMission_id == null ? null : String(row.chefMission_id),
    chefMissionName: String(row.chefMission || '').trim(),
    collaborateurAssistantId: row.collaborateurAssistant_id == null ? null : String(row.collaborateurAssistant_id),
    collaborateurAssistantName: String(row.collaborateurAssistant || '').trim(),
    // Données métier historiques consommées notamment par Process.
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

  // Process conserve des métadonnées supplémentaires nécessaires à ses écrans
  // et à sa procédure de confirmation de suppression. Compta garde son contrat historique.
  if (includeProcessFields) {
    normalized.syncVersion = Number(row.sync_version ?? 1);
    normalized.confirmationName = nom || String(row.id || '').trim();
    const sharepointUrl = row.sharepoint_url || row.sharepoint_url_legacy || row.sharepoint_url_snake || row.sharepoint_url_legacy_snake;
    if (sharepointUrl) normalized.sharepointUrl = String(sharepointUrl).trim();
    normalized.logiciel = String(row.logiciel || '').trim();
  }
  return normalized;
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

/** Profil de fusion utilisé notamment par la génération des lettres de mission. */
export function normalizeClientProfile(row = {}) {
  const s = value => String(value ?? '').trim();
  return {
    id: s(row.id),
    nom: s(row.nom || row.raison_sociale),
    siren: s(row.siren),
    formeJuridique: s(row.forme_juridique || row.forme),
    adresse: s(row.adresse || row.adresse_siege),
    representant: s(row.representant || row.dirigeant),
  };
}
