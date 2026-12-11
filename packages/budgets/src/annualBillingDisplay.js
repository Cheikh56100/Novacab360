/** Affichage des montants mensuels selon la périodicité de facturation. */
export const isAnnualBillingMode = mode => /^ann/i.test(String(mode ?? '').trim());
export const isMonthlyBillingMode = mode => /^mens/i.test(String(mode ?? '').trim());

const MONTHLY_TOTAL_FIELDS = new Set(['total_monthly_ht', 'total_accounting_monthly_ht']);

/** Les dossiers annuels ou dont le mode reste à confirmer ne contribuent jamais aux totaux mensuels. */
export function monthlyBudgetDisplayValue(budget, field) {
  if (MONTHLY_TOTAL_FIELDS.has(field) && !isMonthlyBillingMode(budget?.billing_mode)) return null;
  return budget?.[field];
}
