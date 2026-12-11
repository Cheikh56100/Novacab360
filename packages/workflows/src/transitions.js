export const DOSSIER_ASSIGNMENTS = Object.freeze([
  Object.freeze({ key: 'collaborateur_id', label: 'Collaborateur comptable', name: 'collab' }),
  Object.freeze({ key: 'collaborateurAssistant_id', label: 'Collaborateur assistant', name: 'collaborateurAssistant' }),
  Object.freeze({ key: 'chefMission_id', label: 'Chef de mission référent', name: 'chefMission', sensitive: true }),
  Object.freeze({ key: 'directeurMission_id', label: 'Directeur de mission référent', name: 'directeurMission', sensitive: true }),
]);

const ASSIGNMENT_VALUE_KEYS = Object.freeze({
  collaborateur_id: ['collaborateur_id', 'collaborateurId', 'responsable_id', 'responsableId'],
  collaborateurAssistant_id: ['collaborateurAssistant_id', 'collaborateurAssistantId'],
  chefMission_id: ['chefMission_id', 'chefMissionId'],
  directeurMission_id: ['directeurMission_id', 'directeurMissionId'],
});

export function getDossierAssignmentValue(client, key) {
  const raw = client?.raw_data || client?.data || {};
  for (const candidate of ASSIGNMENT_VALUE_KEYS[key] || [key]) {
    const value = client?.[candidate] ?? raw?.[candidate];
    if (value !== null && value !== undefined && String(value).trim() !== '') return String(value).trim();
  }
  return '';
}

/** Returns the first blocking message, or an empty string when the draft is valid. */
export function validateTransitionDraft({
  uid, portfolio, selectedClients = [], canManage = false, assignmentKey,
  memberId, toId, effectiveDate, reason, work, pending, activeTeam = [],
}) {
  if (!uid || !portfolio) return 'Connexion ou portefeuille indisponible.';
  if (!selectedClients.length) return 'Sélectionnez au moins un dossier.';
  if (!canManage && selectedClients.some(client => getDossierAssignmentValue(client, assignmentKey) !== String(memberId))) {
    return 'Vous pouvez initier uniquement la transition des dossiers dont vous êtes actuellement responsable.';
  }
  if (!toId) return 'Sélectionnez le collaborateur repreneur.';
  if (!effectiveDate || !String(reason || '').trim() || !String(work || '').trim() || !String(pending || '').trim()) {
    return 'La date d’effet, le motif et les deux éléments obligatoires de passation doivent être renseignés.';
  }
  if (selectedClients.some(client => getDossierAssignmentValue(client, assignmentKey) === String(toId))) {
    return 'Le repreneur est déjà affecté à au moins un dossier sélectionné.';
  }
  if (!activeTeam.some(member => String(member.id) === String(toId))) {
    return 'Le collaborateur repreneur est inactif ou hors portefeuille.';
  }
  return '';
}

export function buildDossierTransitionItems({
  selectedClients = [], assignmentKey, newMemberId, effectiveDate, reason, work, pending, deadlines = '', notes = '',
}) {
  return selectedClients.map(client => ({
    client_id: String(client.id),
    assignment_key: assignmentKey,
    new_member_id: String(newMemberId),
    effective_date: effectiveDate,
    reason: String(reason || '').trim(),
    handover: {
      work_in_progress: String(work || '').trim(),
      pending_items: String(pending || '').trim(),
      deadlines: String(deadlines || '').trim(),
      notes: String(notes || '').trim(),
    },
  }));
}

export function validateTransferDelegationDraft({ delegateMemberId, validFrom, validUntil, reason }) {
  if (!delegateMemberId || !validFrom || !validUntil || String(reason || '').trim().length < 5) {
    return 'Délégataire, dates et motif détaillé (5 caractères minimum) sont obligatoires.';
  }
  if (validUntil < validFrom) return 'La date de fin doit être postérieure ou égale à la date de début.';
  return '';
}
