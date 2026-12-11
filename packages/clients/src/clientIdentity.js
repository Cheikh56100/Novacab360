/** Identité entreprise partagée par les espaces Process et Compta. */
export function normalizeSiren(value) {
  return String(value ?? '').replace(/\D/g, '');
}

/**
 * Recherche un client déjà créé dans un portefeuille.
 * La contrainte et la fonction SQL restent l'autorité finale contre les doublons.
 * Le client Supabase est injecté pour garder le package indépendant de l'application.
 */
export async function findExistingClientBySiren(supabase, siren, portefeuilleId) {
  const normalized = normalizeSiren(siren);
  if (normalized.length !== 9) {
    throw new Error('Le SIREN doit comporter exactement 9 chiffres.');
  }
  if (!portefeuilleId) {
    throw new Error('Portefeuille introuvable pour vérifier les doublons.');
  }
  if (!supabase || typeof supabase.rpc !== 'function') {
    throw new Error('Connexion Supabase non configurée.');
  }

  const { data, error } = await supabase.rpc('pilotage_find_client_by_siren', {
    p_siren: normalized,
    p_portefeuille_id: portefeuilleId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row?.client_id
    ? {
        id: row.client_id,
        name: row.client_name || 'Dossier existant',
        siren: row.siren || normalized,
      }
    : null;
}
