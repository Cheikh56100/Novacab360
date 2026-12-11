/** Référentiel partagé des prestations budgétaires versionnées. */
export const BUDGET_SERVICE_CODES = Object.freeze([
  Object.freeze({ code: 'comptabilite', label: 'Comptabilité', frequency: 'monthly' }),
  Object.freeze({ code: 'box', label: 'Box documentaire', frequency: 'monthly' }),
  Object.freeze({ code: 'paie', label: 'Paie', frequency: 'monthly' }),
  Object.freeze({ code: 'bilan', label: 'Bilan', frequency: 'annual' }),
  Object.freeze({ code: 'ag_ago', label: 'AG / AGO', frequency: 'annual' }),
]);

const SERVICE_COLUMNS = 'id,portefeuille_id,client_id,service_code,billing_frequency,quantity,unit_price_ht,effective_from,effective_to,created_by,created_at';

/** Factory injectée : chaque application conserve sa configuration Supabase. */
export function createBudgetServicesRepository(getSupabase) {
  const db = () => {
    const client = typeof getSupabase === 'function' ? getSupabase() : getSupabase;
    if (!client) throw new Error('Connexion Supabase non configurée.');
    return client;
  };

  return Object.freeze({
    async listBudgetServices(portefeuilleId, clientId) {
      if (!portefeuilleId || !clientId) throw new Error('Portefeuille et dossier obligatoires.');
      const { data, error } = await db().from('process_client_budget_services')
        .select(SERVICE_COLUMNS)
        .eq('portefeuille_id', String(portefeuilleId))
        .eq('client_id', String(clientId))
        .order('effective_from', { ascending: false });
      if (error) throw error;
      return data || [];
    },

    async setBudgetService({ clientId, serviceCode, quantity, unitPriceHt, effectiveDate, active = true } = {}) {
      if (!clientId || !serviceCode || !effectiveDate) throw new Error('Dossier, prestation et date d’effet obligatoires.');
      if (!BUDGET_SERVICE_CODES.some(item => item.code === serviceCode)) throw new Error('Prestation budgétaire inconnue.');
      const { data, error } = await db().rpc('process_set_client_budget_service', {
        p_client_id: String(clientId),
        p_service_code: serviceCode,
        p_quantity: quantity == null || quantity === '' ? null : Number(quantity),
        p_unit_price_ht: unitPriceHt == null || unitPriceHt === '' ? null : Number(unitPriceHt),
        p_effective_date: effectiveDate,
        p_active: Boolean(active),
      });
      if (error) throw error;
      return data;
    },

    async getAnnualBudgetServices(year, portefeuilleId) {
      const budgetYear = Number(year);
      if (!Number.isInteger(budgetYear) || budgetYear < 2000 || budgetYear > 2200) throw new Error('Année budgétaire invalide.');
      if (!portefeuilleId) throw new Error('Portefeuille budgétaire manquant.');
      const { data, error } = await db().rpc('process_client_budget_service_annual', {
        p_budget_year: budgetYear,
        p_portefeuille_id: String(portefeuilleId),
      });
      if (error) throw error;
      return data || [];
    },
  });
}
