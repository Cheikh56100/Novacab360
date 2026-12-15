/** Affichage des montants mensuels selon la périodicité de facturation. */
export const isAnnualBillingMode = mode => /^ann/i.test(String(mode ?? '').trim());

const MONTHLY_TOTAL_FIELDS = new Set(['total_monthly_ht', 'total_accounting_monthly_ht']);

/** Les dossiers facturés annuellement ne contribuent pas aux indicateurs mensuels. */
export function monthlyBudgetDisplayValue(budget, field) {
  if (isAnnualBillingMode(budget?.billing_mode) && MONTHLY_TOTAL_FIELDS.has(field)) return 0;
  return budget?.[field];
}
