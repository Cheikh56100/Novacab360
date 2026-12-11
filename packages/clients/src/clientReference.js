/** Référentiel client canonique NOVACAB 360 : identité, contacts, dirigeants et responsabilités. */
const text = value => String(value ?? '').trim();
const first = (...values) => values.find(value => value !== undefined && value !== null && text(value) !== '');
const asArray = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];

export const CLIENT_ASSIGNMENT_SLOTS = Object.freeze([
  { key: 'collaborateur_id', nameKey: 'collab', label: 'Collaborateur responsable' },
  { key: 'collaborateurAssistant_id', nameKey: 'collaborateurAssistant', label: 'Collaborateur assistant' },
  { key: 'chefMission_id', nameKey: 'chefMission', label: 'Chef de mission' },
  { key: 'directeurMission_id', nameKey: 'directeurMission', label: 'Directeur de mission' },
]);

export function normalizeClientContact(row = {}) {
  return {
    id: text(row.id),
    type: text(first(row.type, row.contact_type, row.fonction, 'contact')),
    name: text(first(row.name, row.nom, row.full_name)),
    role: text(first(row.role, row.fonction, row.quality)),
    email: text(first(row.email, row.mail)).toLowerCase(),
    phone: text(first(row.phone, row.telephone, row.mobile)),
    isPrimary: row.isPrimary === true || row.is_primary === true || row.principal === true,
    source: text(row.source),
  };
}

export function normalizeClientLeader(row = {}) {
  return {
    id: text(row.id),
    name: text(first(row.name, row.nom, row.full_name)),
    role: text(first(row.role, row.fonction, row.qualite)),
    email: text(first(row.email, row.mail)).toLowerCase(),
    phone: text(first(row.phone, row.telephone, row.mobile)),
    startDate: text(first(row.startDate, row.start_date, row.date_debut)),
    endDate: text(first(row.endDate, row.end_date, row.date_fin)),
    source: text(row.source),
  };
}

export function normalizeClientAssignments(data = {}) {
  return Object.fromEntries(CLIENT_ASSIGNMENT_SLOTS.map(slot => [slot.key, {
    memberId: text(first(data[slot.key], data[slot.key.replace('_id', 'Id')])),
    memberName: text(data[slot.nameKey]),
  }]));
}

export function normalizeClientStatus(client = {}) {
  const rawStatus = text(first(client.statutDossier, client.statut_dossier, client.client_status, 'actif'))
    .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ -]+/g, '_');
  const archiveMarker = first(client.archiveDossier, client.archive_dossier, client.isArchived, client.is_archived);
  const archived = archiveMarker !== undefined && archiveMarker !== null && archiveMarker !== false &&
    !(typeof archiveMarker === 'string' && !archiveMarker.trim()) &&
    !(typeof archiveMarker === 'object' && !Array.isArray(archiveMarker) && Object.keys(archiveMarker).length === 0);
  const trashedMarker = first(client.corbeilleDossier, client.corbeille_dossier);
  const trashed = trashedMarker !== undefined && trashedMarker !== null && trashedMarker !== false &&
    !(typeof trashedMarker === 'string' && !trashedMarker.trim()) &&
    !(typeof trashedMarker === 'object' && Object.keys(trashedMarker).length === 0);
  const isArchived = archived || ['archive', 'archivee', 'archived'].includes(rawStatus);
  const isInactive = ['inactif', 'inactive'].includes(rawStatus);
  const isTransferred = ['transfert', 'transfere', 'transferee', 'en_transfert', 'transfer', 'transferred', 'transferring'].includes(rawStatus);
  const isOperational = !isArchived;
  const label = isArchived ? 'Archivé' : isInactive ? 'Inactif' : isTransferred ? 'Transféré' : ({ actif: 'Actif', active: 'Actif', cloture: 'Clôturé', closed: 'Clôturé', ferme: 'Fermé', fermee: 'Fermée' })[rawStatus] || (rawStatus ? rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1) : 'Actif');
  return {
    raw: rawStatus,
    label,
    isActive: !isArchived && ['', 'actif', 'active'].includes(rawStatus),
    isInactive,
    isArchived,
    isTransferred,
    isTrashed: trashed,
    isOperational,
    isExcludedFromBudget: isArchived || isInactive || isTransferred,
  };
}

/**
 * Construit la fiche de référence à partir de clients.data et de pilotage_client_profiles.
 * Ne remplace jamais une valeur structurée renseignée par une valeur legacy vide.
 */
export function normalizeClientReference(client = {}, profile = {}) {
  const data = client.data && typeof client.data === 'object' ? client.data : {};
  const legal = profile.legal && typeof profile.legal === 'object' ? profile.legal : {};
  const activity = profile.activity && typeof profile.activity === 'object' ? profile.activity : {};
  const identity = {
    name: text(first(client.nom, client.raison_sociale, data.nom, data.raisonSociale)),
    siren: text(first(client.siren, data.siren)).replace(/\D/g, ''),
    siret: text(first(client.siret, data.siret)).replace(/\D/g, ''),
    legalForm: text(first(legal.legal_form, legal.forme_juridique, data.formeJuridique, data.forme_juridique)),
    apeNaf: text(first(activity.naf_code, activity.code_naf, data.codeApe, data.code_ape, data.naf)),
    nafActivity: text(first(activity.naf_label, activity.libelle_naf, data.activiteNaf, data.activite_naf)),
    address: text(first(legal.address, legal.adresse, data.adresse, data.adresseSiege)),
    postalCode: text(first(legal.postal_code, legal.code_postal, data.codePostal)),
    city: text(first(legal.city, legal.ville, data.ville)),
    country: text(first(legal.country, legal.pays, data.pays)),
    website: text(first(legal.website, data.siteWeb)),
  };
  const contacts = asArray(profile.contacts).map(normalizeClientContact);
  const leaders = asArray(profile.leaders).map(normalizeClientLeader);
  const assignments = normalizeClientAssignments(data);
  const status = normalizeClientStatus({ ...data, statut_dossier: first(client.statut_dossier, data.statutDossier), archive_dossier: first(client.archive_dossier, data.archiveDossier), corbeille_dossier: first(client.corbeille_dossier, data.corbeilleDossier) });
  return {
    id: text(client.id),
    portefeuilleId: text(first(client.portefeuille_id, client.portefeuilleId)),
    identity,
    contacts,
    leaders,
    shareholders: asArray(profile.shareholders),
    beneficialOwners: asArray(profile.beneficial_owners),
    assignments,
    status,
    profileId: text(profile.id),
    updatedAt: text(profile.updated_at),
  };
}

export function buildClientProfilePatch(input = {}) {
  const allowed = ['legal', 'activity', 'leaders', 'shareholders', 'beneficial_owners', 'contacts', 'relationship', 'source_meta'];
  const patch = {};
  for (const key of allowed) {
    if (!(key in input)) continue;
    const value = input[key];
    if (['leaders', 'shareholders', 'beneficial_owners', 'contacts'].includes(key)) {
      if (!Array.isArray(value)) throw new Error(`Le champ ${key} doit être une liste.`);
      patch[key] = value;
    } else {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Le champ ${key} doit être un objet.`);
      patch[key] = value;
    }
  }
  if (!Object.keys(patch).length) throw new Error('Aucune donnée de fiche client à enregistrer.');
  return patch;
}
