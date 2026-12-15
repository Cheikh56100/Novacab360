/** Données publiques de l'API Recherche d'entreprises (DINUM).
 * Les informations retournées sont indicatives et doivent être rapprochées des pièces du dossier.
 */
export function normalizeSiren(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 9);
}

export function isValidSiren(value) {
  const siren = normalizeSiren(value);
  if (!/^\d{9}$/.test(siren)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    let digit = Number(siren[i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

export function normalizeCompanyResult(result = {}) {
  const siege = result.siege || {};
  const dirigeants = Array.isArray(result.dirigeants) ? result.dirigeants : [];
  return {
    siren: String(result.siren || ''),
    name: String(result.nom_complet || result.nom_raison_sociale || result.denomination || '').trim(),
    legalForm: String(result.nature_juridique || result.libelle_nature_juridique || '').trim(),
    status: String(result.etat_administratif || '').trim(),
    nafCode: String(result.activite_principale || '').trim(),
    nafLabel: String(result.libelle_activite_principale || '').trim(),
    creationDate: String(result.date_creation || '').trim(),
    headquarters: [siege.numero_voie, siege.type_voie, siege.libelle_voie, siege.code_postal, siege.libelle_commune, siege.libelle_pays_etranger]
      .filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(),
    countryCode: String(siege.code_pays_etranger || ''),
    country: String(siege.libelle_pays_etranger || (siege.code_postal ? 'France' : '')).trim(),
    leaders: dirigeants.map(person => ({
      name: [person.prenoms, person.nom].filter(Boolean).join(' ').trim() || String(person.denomination || '').trim(),
      role: String(person.qualite || person.type_dirigeant || '').trim(),
    })).filter(person => person.name),
    source: 'API Recherche d’entreprises – DINUM',
    sourceUrl: 'https://recherche-entreprises.api.gouv.fr',
    retrievedAt: new Date().toISOString(),
  };
}

export async function fetchCompanyBySiren(sirenValue, { signal, fetchImpl = fetch } = {}) {
  const siren = normalizeSiren(sirenValue);
  if (!isValidSiren(siren)) throw new Error('Le SIREN doit comporter 9 chiffres et être valide.');
  const url = `https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(siren)}&per_page=5`;
  const response = await fetchImpl(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(response.status === 429 ? 'Service temporairement limité. Réessayez plus tard.' : `Recherche entreprise indisponible (HTTP ${response.status}).`);
  const data = await response.json();
  const match = (data.results || []).find(item => String(item.siren || '') === siren);
  if (!match) throw new Error('Aucune entreprise correspondante trouvée dans le référentiel public.');
  return normalizeCompanyResult(match);
}
