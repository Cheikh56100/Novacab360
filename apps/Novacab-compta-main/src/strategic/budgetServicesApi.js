import { supabase } from '../supabase';

const db = () => {
  if (!supabase) throw new Error('Connexion Supabase non configurée.');
  return supabase;
};

export const BUDGET_SERVICE_CODES = Object.freeze([
  { code: 'comptabilite', label: 'Comptabilité', frequency: 'monthly' },
  { code: 'box', label: 'Box documentaire', frequency: 'monthly' },
  { code: 'paie', label: 'Paie', frequency: 'monthly' },
  { code: 'bilan', label: 'Bilan', frequency: 'annual' },
  { code: 'ag_ago', label: 'AG / AGO', frequency: 'annual' },
]);

export async function listBudgetServices(portefeuilleId, clientId) {
  const { data, error } = await db().from('process_client_budget_services')
    .select('id,portefeuille_id,client_id,service_code,billing_frequency,quantity,unit_price_ht,effective_from,effective_to,created_by,created_at')
    .eq('portefeuille_id', String(portefeuilleId)).eq('client_id', String(clientId))
    .order('effective_from', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function setBudgetService({ clientId, serviceCode, quantity, unitPriceHt, effectiveDate, active = true }) {
  if (!clientId || !serviceCode || !effectiveDate) throw new Error('Dossier, prestation et date d’effet obligatoires.');
  const { data, error } = await db().rpc('process_set_client_budget_service', {
    p_client_id: String(clientId),
    p_service_code: serviceCode,
    p_quantity: quantity == null ? null : Number(quantity),
    p_unit_price_ht: unitPriceHt == null ? null : Number(unitPriceHt),
    p_effective_date: effectiveDate,
    p_active: Boolean(active),
  });
  if (error) throw error;
  return data;
}

export async function getAnnualBudgetServices(year, portefeuilleId) {
  const budgetYear = Number(year);
  if (!Number.isInteger(budgetYear)) throw new Error('Année budgétaire invalide.');
  if (!portefeuilleId) throw new Error('Portefeuille budgétaire manquant.');
  const { data, error } = await db().rpc('process_client_budget_service_annual', { p_budget_year: budgetYear, p_portefeuille_id: String(portefeuilleId) });
  if (error) throw error;
  return data || [];
}
