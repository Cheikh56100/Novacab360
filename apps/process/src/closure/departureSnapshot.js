/**
 * Un départ clôturé doit rester une photographie immuable de l'inventaire
 * au moment de la validation, même si la fiche d'inventaire évolue ensuite.
 */
export function resolveDepartureInventory(liveItems, departure) {
  if (departure?.status === 'closed' && Array.isArray(departure.inventory_snapshot)) {
    return departure.inventory_snapshot;
  }
  return Array.isArray(liveItems) ? liveItems : [];
}
