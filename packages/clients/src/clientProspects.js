/** Mapping commun des dossiers en préparation (ldm_prospects).
 * Process conserve le champ billingMode historique ; Compta garde son contrat actuel.
 */
export function mapProspectRow(r = {}, { includeBillingMode = false } = {}) {
  const mapped = {
    id: r.id, portefeuilleId: r.portefeuille_id, name: r.company_name, contact: r.contact_name || '', email: r.email || '', phone: r.phone || '',
    address: r.address || '', postalCode: r.postal_code || '', city: r.city || '', siren: r.siren || '', siret: r.siret || '',
    activity: r.activity || '', legalForm: r.legal_form || '', vatRegime: r.vat_regime || '', vatPeriodicity: r.vat_periodicity || '', vatDueDay: r.vat_due_day ?? '', vatBillingRate: r.vat_billing_rate ?? 20, leaders: r.leaders || '', tradeName: r.trade_name || '', nafCode: r.naf_code || '', workforceBand: r.workforce_band || '', administrativeStatus: r.administrative_status || '', addressExtra: r.address_extra || '', country: r.country || 'France',
    payrollCount: r.payroll_count ?? '', payrollUnitPrice: r.payroll_unit_price ?? '', payrollHt: r.payroll_ht ?? '', accountingHt: r.accounting_ht ?? '', bilanHt: r.bilan_ht ?? '', agHt: r.ag_ht ?? '', bilanAgMonthlyHt: r.bilan_ag_monthly_ht ?? '', totalAccountingMonthlyHt: r.total_accounting_monthly_ht ?? '', totalPayrollAccountingMonthlyHt: r.total_payroll_accounting_monthly_ht ?? '', annualPayrollHt: r.annual_payroll_ht ?? '', annualAccountingHt: r.annual_accounting_ht ?? '', annualPayrollAccountingHt: r.annual_payroll_accounting_ht ?? '', annualAccountingTtc: r.annual_accounting_ttc ?? '', annualPayrollAccountingTtc: r.annual_payroll_accounting_ttc ?? '',
    companyCreationDate: r.company_creation_date || '', firstFiscalYearEnd: r.first_fiscal_year_end || '',
    firstFiscalYearType: r.first_fiscal_year_type || 'court_31_12', software: r.software || 'MYUNISOFT',
    teamAssignment: r.team_assignment || {}, openingStatus: r.opening_status || 'not_requested',
    openingNote: r.opening_note || '', openingRequestedByUserId: r.opening_requested_by_user_id || null,
    openingDecidedByUserId: r.opening_decided_by_user_id || null, openingDecidedAt: r.opening_decided_at || null,
    notes: r.notes || '', convertedClientId: r.converted_client_id, createdAt: r.created_at, updatedAt: r.updated_at,
  };
  if (includeBillingMode) mapped.billingMode = r.billing_mode ?? '';
  return mapped;
}

const optionalNumber = value => value === '' || value === null || value === undefined ? null : Number(value);

/** Construit les colonnes communes sans toucher aux anciennes colonnes commerciales. */
export function buildProspectRow(data = {}, { includeBillingMode = false, now = new Date().toISOString() } = {}) {
  const row = {
    company_name: String(data.name || '').trim(), contact_name: data.contact || null, email: data.email || null, phone: data.phone || null,
    address: data.address || null, postal_code: data.postalCode || null, city: data.city || null, siren: data.siren || null, siret: data.siret || null,
    activity: data.activity || null, legal_form: data.legalForm || null, vat_regime: data.vatRegime || null, vat_periodicity: data.vatPeriodicity || null, vat_due_day: data.vatDueDay === '' || data.vatDueDay == null ? null : Number(data.vatDueDay), vat_billing_rate: data.vatBillingRate === '' || data.vatBillingRate == null ? 20 : Number(data.vatBillingRate), leaders: data.leaders || null, trade_name: data.tradeName || null, naf_code: data.nafCode || null, workforce_band: data.workforceBand || null, administrative_status: data.administrativeStatus || null, address_extra: data.addressExtra || null, country: data.country || 'France',
    payroll_count: optionalNumber(data.payrollCount), payroll_unit_price: optionalNumber(data.payrollUnitPrice), payroll_ht: optionalNumber(data.payrollHt), accounting_ht: optionalNumber(data.accountingHt), bilan_ht: optionalNumber(data.bilanHt), ag_ht: optionalNumber(data.agHt), bilan_ag_monthly_ht: optionalNumber(data.bilanAgMonthlyHt), total_accounting_monthly_ht: optionalNumber(data.totalAccountingMonthlyHt), total_payroll_accounting_monthly_ht: optionalNumber(data.totalPayrollAccountingMonthlyHt), annual_payroll_ht: optionalNumber(data.annualPayrollHt), annual_accounting_ht: optionalNumber(data.annualAccountingHt), annual_payroll_accounting_ht: optionalNumber(data.annualPayrollAccountingHt), annual_accounting_ttc: optionalNumber(data.annualAccountingTtc), annual_payroll_accounting_ttc: optionalNumber(data.annualPayrollAccountingTtc),
    company_creation_date: data.companyCreationDate || null, first_fiscal_year_end: data.firstFiscalYearEnd || null,
    first_fiscal_year_type: data.firstFiscalYearType || 'court_31_12', software: data.software || 'MYUNISOFT',
    team_assignment: data.teamAssignment || {}, notes: data.notes || null, updated_at: now,
  };
  if (includeBillingMode) row.billing_mode = ['Mensuel', 'Annuel'].includes(data.billingMode) ? data.billingMode : null;
  return row;
}
