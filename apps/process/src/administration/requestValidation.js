/** Garde-fous du cycle de vie des demandes administratives. */
export function validateAdminRequestPatch(request, patch = {}) {
  if (request?.source === 'novacab' && ['termine', 'termine_avec_reserves', 'validation_collaborateur'].includes(patch.status)) {
    return 'Clôture indisponible : cette demande historique ne dispose pas encore du circuit de double validation sécurisé.';
  }
  return '';
}
