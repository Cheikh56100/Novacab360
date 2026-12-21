const finite = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
const positive = value => finite(value) && Number(value) > 0 ? Number(value) : 0;

// Convertit les composantes annuelles HT déjà budgétées en heures selon
// la grille de taux horaire de vente du cabinet (jamais le coût salarial).
export function getAnnualServiceAmounts(budget = {}) {
  const breakdown = budget.service_breakdown || {};
  const hasBreakdown = Object.keys(breakdown).some(key => finite(breakdown[key]));
  if (hasBreakdown) {
    const services = { comptabilite: positive(breakdown.comptabilite), box: positive(breakdown.box), paie: positive(breakdown.paie), bilan: positive(breakdown.bilan), ag_ago: positive(breakdown.ag_ago) };
    const residual = Math.max(0, positive(budget.annual_total_ht) - Object.values(services).reduce((sum, value) => sum + value, 0));
    if (residual > 0.01) services.forfait = residual;
    return services;
  }
  const accounting = finite(budget.annual_accounting_ht) ? Number(budget.annual_accounting_ht)
    : finite(budget.total_accounting_monthly_ht) ? Number(budget.total_accounting_monthly_ht) * 12
    : finite(budget.accounting_ht) ? Number(budget.accounting_ht) * 12 : 0;
  const box = finite(budget.box_ht) ? Number(budget.box_ht) * 12 : 0;
  const payroll = finite(budget.annual_payroll_ht) ? Number(budget.annual_payroll_ht)
    : finite(budget.payroll_ht) ? Number(budget.payroll_ht) * 12 : 0;
  const bilan = finite(budget.bilan_ag_ht) ? Number(budget.bilan_ag_ht)
    : finite(budget.bilan_ag_monthly_ht) ? Number(budget.bilan_ag_monthly_ht) * 12 : 0;
  const services = { comptabilite: positive(accounting), box: positive(box), paie: positive(payroll), bilan: positive(bilan), ag_ago: 0 };
  const residual = Math.max(0, positive(budget.annual_total_ht) - Object.values(services).reduce((sum, value) => sum + value, 0));
  if (residual > 0.01) services.forfait = residual;
  if (Object.values(services).every(value => value <= 0) && positive(budget.annual_total_ht) > 0) services.forfait = positive(budget.annual_total_ht);
  return services;
}

export function calculateAnnualTimeBudget(budget, rates = []) {
  if (!budget) return { budgetMinutes: null, budgetHours: null, missingRates: [], serviceDetails: [], financialBudgetHt: null };
  const amounts = getAnnualServiceAmounts(budget);
  const rateByCode = new Map((rates || []).map(row => [String(row.service_code), Number(row.hourly_rate_ht)]));
  const serviceDetails = [];
  const missingRates = [];
  for (const [serviceCode, annualHt] of Object.entries(amounts)) {
    if (annualHt <= 0) continue;
    const rate = rateByCode.get(serviceCode);
    if (!Number.isFinite(rate) || rate <= 0) { missingRates.push(serviceCode); continue; }
    serviceDetails.push({ serviceCode, annualHt, hourlyRateHt: rate, hours: annualHt / rate });
  }
  const budgetHours = missingRates.length ? null : serviceDetails.reduce((sum, row) => sum + row.hours, 0);
  return {
    budgetMinutes: budgetHours == null ? null : Math.round(budgetHours * 60),
    budgetHours,
    missingRates,
    serviceDetails,
    financialBudgetHt: finite(budget.annual_total_ht) ? Number(budget.annual_total_ht) : Object.values(amounts).reduce((sum, value) => sum + value, 0),
  };
}

export const TIME_BUDGET_SERVICES = Object.freeze([
  { code: 'comptabilite', label: 'Comptabilité' },
  { code: 'box', label: 'Box documentaire' },
  { code: 'paie', label: 'Paie' },
  { code: 'bilan', label: 'Bilan' },
  { code: 'ag_ago', label: 'AG / AGO' },
  { code: 'forfait', label: 'Autres prestations / budget global non ventilé' },
]);
