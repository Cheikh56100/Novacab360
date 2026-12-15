const round = value => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const optionalNumber = value => value === '' || value === null || value === undefined ? null : Number(value);

/** Calculs du budget initial : paie mensuelle, comptabilité mensuelle, bilan et AG annuels. */
export function calculateInitialClientBudget(input = {}) {
  const count = optionalNumber(input.payrollCount);
  const unit = optionalNumber(input.payrollUnitPrice);
  const payrollMonthly = count === null || unit === null ? 0 : round(count * unit);
  const accountingMonthly = round(optionalNumber(input.accountingHt) || 0);
  const bilanAnnual = round(optionalNumber(input.bilanHt) || 0);
  const agAnnual = round(optionalNumber(input.agHt) || 0);
  const bilanAgAnnual = round(bilanAnnual + agAnnual);
  const bilanAgMonthly = round(bilanAgAnnual / 12);
  const accountingTotalMonthly = round(accountingMonthly + bilanAgMonthly);
  const totalMonthly = round(accountingTotalMonthly + payrollMonthly);
  const annualPayroll = round(payrollMonthly * 12);
  const annualAccounting = round(accountingTotalMonthly * 12);
  const annualTotal = round(annualAccounting + annualPayroll);
  const vatRate = String(input.vatRegime || '').toLowerCase().includes('franchise') || String(input.vatRegime || '').toLowerCase().includes('non applicable') ? 0 : 0.2;
  return {
    payrollHt: payrollMonthly,
    accountingHt: accountingMonthly,
    bilanHt: bilanAnnual,
    agHt: agAnnual,
    bilanAgHt: bilanAgAnnual,
    bilanAgMonthlyHt: bilanAgMonthly,
    totalAccountingMonthlyHt: accountingTotalMonthly,
    totalPayrollAccountingMonthlyHt: totalMonthly,
    annualPayrollHt: annualPayroll,
    annualAccountingHt: annualAccounting,
    annualPayrollAccountingHt: annualTotal,
    annualAccountingTtc: round(annualAccounting * (1 + vatRate)),
    annualPayrollAccountingTtc: round(annualTotal * (1 + vatRate)),
    annualTotalHt: annualTotal,
    annualTotalTtc: round(annualTotal * (1 + vatRate)),
    vatRate,
  };
}
