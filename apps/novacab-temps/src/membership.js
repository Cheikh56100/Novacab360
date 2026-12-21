/**
 * Resolves the single portfolio currently supported by NOVACAB Temps.
 * Never pick an arbitrary membership: that could display or write time in
 * the wrong cabinet when an account belongs to more than one portfolio.
 */
export function resolveUniqueActiveMembership(rows) {
  const active = (Array.isArray(rows) ? rows : []).filter(row =>
    ['actif', 'active'].includes(String(row?.statut || 'actif').toLowerCase())
  );
  if (active.length === 0) {
    throw new Error('Profil collaborateur actif introuvable.');
  }
  if (active.length > 1) {
    throw new Error('Votre compte est rattaché à plusieurs portefeuilles. La sélection du cabinet doit être effectuée depuis le portail NOVACAB 360 avant d’utiliser NOVACAB Temps.');
  }
  if (!active[0].portefeuille_id) {
    throw new Error('Votre profil collaborateur ne possède aucun portefeuille actif.');
  }
  return active[0];
}
