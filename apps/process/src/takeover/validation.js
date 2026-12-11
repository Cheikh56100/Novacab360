/** Règles de validation du parcours de transfert interne.
 * Ce parcours trace une passation ; il ne modifie pas à lui seul l'affectation du client.
 */
export function normalizeCollaboratorName(value) {
  return String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('fr-FR');
}

export function validateTakeover({ kind, clientId, clientName, fromCollaborator, toCollaborator, transferReason }) {
  if (!String(clientId ?? '').trim() && !String(clientName ?? '').trim()) {
    return 'Sélectionnez un client ou renseignez sa dénomination.';
  }
  if (kind === 'internal') {
    const from = normalizeCollaboratorName(fromCollaborator);
    const to = normalizeCollaboratorName(toCollaborator);
    if (!from) return 'Indiquez le collaborateur actuellement responsable.';
    if (!to) return 'Indiquez le collaborateur qui reprend le dossier.';
    if (from === to) return 'Le collaborateur sortant et le collaborateur repreneur doivent être différents.';
    if (!String(transferReason ?? '').trim()) return 'Indiquez le motif de la transmission.';
  }
  return '';
}
