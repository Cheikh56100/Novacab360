/** Helpers de normalisation et de résolution des libellés APE/NAF.
 * Les libellés sont récupérés depuis le point SPARQL RDF de l'Insee (NAF rév.2).
 * Aucun libellé n'est déduit du code ou du seul secteur : en cas d'indisponibilité,
 * la fiche reste inchangée et peut être complétée ultérieurement.
 */
const NAF_SPARQL_ENDPOINT = 'https://rdf.insee.fr/sparql';
const NAF_GRAPH = 'http://rdf.insee.fr/graphes/codes/nafr2';
const labelCache = new Map();
const pendingLookups = new Map();

export function normalizeNafCode(value = '') {
  const raw = String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d{2}\.\d{2}[A-Z]$/.test(raw)) return raw;
  if (/^\d{4}[A-Z]$/.test(raw)) return `${raw.slice(0, 2)}.${raw.slice(2)}`;
  return '';
}

export function resolveNafActivity(result = {}) {
  const headOffice = result.siege || result.etablissement || {};
  const candidates = [
    result.libelle_activite_principale,
    result.activite_principale?.libelle,
    result.activite_principale_naf_rev2?.libelle,
    result.activite_principale_naf25?.libelle,
    result.libelle_activite_principale_naf25,
    headOffice.libelle_activite_principale,
    headOffice.activite_principale?.libelle,
    headOffice.activite_principale_naf_rev2?.libelle,
    headOffice.activite_principale_naf25?.libelle,
    headOffice.libelle_activite_principale_naf25,
    result.activite?.libelle,
    result.activity?.label,
  ];
  const label = candidates.find(value => typeof value === 'string' && value.trim() && !/^\d{2}\.\d{2}[A-Z]$/i.test(value.trim()));
  return String(label || '').trim();
}

export function resolveNafCode(result = {}) {
  const headOffice = result.siege || result.etablissement || {};
  const candidates = [
    result.activite_principale?.code,
    typeof result.activite_principale === 'string' ? result.activite_principale : '',
    result.activite_principale_naf25?.code,
    result.activite_principale_naf_rev2?.code,
    headOffice.activite_principale?.code,
    typeof headOffice.activite_principale === 'string' ? headOffice.activite_principale : '',
    headOffice.activite_principale_naf25?.code,
    headOffice.activite_principale_naf_rev2?.code,
  ];
  for (const value of candidates) {
    const code = normalizeNafCode(value);
    if (code) return code;
  }
  return '';
}

/** Retourne le libellé officiel d'un code NAF rév.2, sans inventer de résultat. */
export async function lookupNafActivityLabel(value, { signal } = {}) {
  const code = normalizeNafCode(value);
  if (!code) return '';
  if (labelCache.has(code)) return labelCache.get(code);
  if (pendingLookups.has(code)) return pendingLookups.get(code);
  const query = `PREFIX skos: <http://www.w3.org/2004/02/skos/core#>\nSELECT ?label FROM <${NAF_GRAPH}> WHERE { ?concept skos:notation "${code}" ; skos:prefLabel ?label . FILTER(LANG(?label) = "fr" || LANG(?label) = "") } LIMIT 1`;
  const request = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener?.('abort', abortFromCaller, { once: true });
    try {
      const url = `${NAF_SPARQL_ENDPOINT}?query=${encodeURIComponent(query)}&format=${encodeURIComponent('application/sparql-results+json')}`;
      const response = await fetch(url, { headers: { Accept: 'application/sparql-results+json' }, signal: controller.signal });
      if (!response.ok) return '';
      const json = await response.json();
      const label = String(json?.results?.bindings?.[0]?.label?.value || '').trim();
      if (label) labelCache.set(code, label);
      return label;
    } catch {
      return '';
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener?.('abort', abortFromCaller);
      pendingLookups.delete(code);
    }
  })();
  pendingLookups.set(code, request);
  return request;
}
