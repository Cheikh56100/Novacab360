/** Charge toutes les lignes d’une requête Supabase en respectant la pagination REST. */
export async function fetchAllPages(buildQuery, pageSize = 1000) {
  if (typeof buildQuery !== 'function') throw new TypeError('Une fonction de requête Supabase est requise.');
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new RangeError('La taille de page doit être un entier positif.');
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    const page = data || [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}
