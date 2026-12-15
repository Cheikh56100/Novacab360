const HIDDEN_PROCESS_ROUTES = new Set(['billing', 'collections', 'lcbft', 'maintien']);

/**
 * Résout les routes Process qui ne doivent jamais être ouvertes par un lien direct
 * ou par l'historique du navigateur.
 * Les droits dépendant du membre sont vérifiés après chargement du workspace.
 */
export function resolveProcessRoute(route, { platformOwner = false, platformOwnerReady = false } = {}) {
  const candidate = String(route || '').trim() || 'overview';
  if (HIDDEN_PROCESS_ROUTES.has(candidate)) return 'overview';
  if (candidate === 'platform' && platformOwnerReady && !platformOwner) return 'overview';
  return candidate;
}

export function isProcessRouteHidden(route) {
  return HIDDEN_PROCESS_ROUTES.has(String(route || '').trim());
}
