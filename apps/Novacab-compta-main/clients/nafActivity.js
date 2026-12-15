/** Normalisation des libellés d'activité renvoyés par les registres publics.
 * La recherche publique renvoie souvent le code APE seul. On privilégie
 * toujours un libellé officiel présent dans la réponse, sans présenter le code
 * comme une description ni inventer une activité à partir de la seule section.
 */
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
  const code = candidates.find(value => typeof value === 'string' && /^\d{2}\.\d{2}[A-Z]$/i.test(value.trim()));
  return String(code || '').trim().toUpperCase();
}
