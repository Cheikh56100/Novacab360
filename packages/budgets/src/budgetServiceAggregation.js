// Agrège les prestations versionnées en une ligne de cockpit, sans mélanger
// les anciens montants importés avec le nouveau référentiel pour un même dossier/exercice.
export function mergeBudgetServiceRows(legacyRows = [], serviceRows = [], year = 2026) {
  const legacyByClient = new Map();
  for (const row of legacyRows) {
    if (Number(row.budget_year) === Number(year) && row.client_id != null) legacyByClient.set(String(row.client_id), row);
  }
  const grouped = new Map();
  for (const row of serviceRows || []) {
    if (row.budget_year != null && Number(row.budget_year) !== Number(year)) continue;
    const clientId = String(row.client_id ?? '');
    const code = String(row.service_code ?? '');
    if (!clientId || !['comptabilite', 'box', 'paie', 'bilan', 'ag_ago'].includes(code)) continue;
    const amount = Number(row.annual_ht);
    if (!Number.isFinite(amount)) continue;
    if (!grouped.has(clientId)) grouped.set(clientId, { comptabilite: 0, box: 0, paie: 0, bilan: 0, ag_ago: 0 });
    grouped.get(clientId)[code] += amount;
  }
  const result = new Map(legacyByClient);
  for (const [clientId, services] of grouped) {
    const legacy = legacyByClient.get(clientId) || {};
    const annualTotalHt = Object.values(services).reduce((sum, amount) => sum + amount, 0);
    // La périodicité de facturation est distincte de la fréquence des prestations.
    // En l'absence de mode explicitement mensuel, ne jamais afficher de mensualités calculées.
    const legacyMode = String(legacy.billing_mode ?? '').trim();
    const isMonthlyBilling = /^mens/i.test(legacyMode);
    const isAnnualBilling = /^annu/i.test(legacyMode);
    const annualPayrollHt = services.paie;
    // Le sous-total historique « comptabilité avec AGO inclus » comprend aussi
    // les prestations annuelles Bilan et AG/AGO, tout en les gardant séparées
    // dans service_breakdown pour éviter toute fusion métier.
    const annualAccountingHt = services.comptabilite + services.box + services.bilan + services.ag_ago;
    const vatRate = Number(legacy.vat_billing_rate ?? 20);
    const safeVatRate = Number.isFinite(vatRate) && vatRate >= 0 && vatRate <= 100 ? vatRate : 20;
    const annualTtc = Number((annualTotalHt * (1 + safeVatRate / 100)).toFixed(2));
    result.set(clientId, {
      ...legacy,
      id: legacy.id || `versioned:${clientId}:${year}`,
      client_id: clientId,
      budget_year: Number(year),
      billing_mode: isMonthlyBilling ? 'Mensuel' : isAnnualBilling ? 'Annuel' : 'À confirmer',
      budget_source: 'versioned_services',
      service_breakdown: { ...services },
      annual_payroll_ht: Number(annualPayrollHt.toFixed(2)),
      annual_accounting_ht: Number(annualAccountingHt.toFixed(2)),
      annual_total_ht: Number(annualTotalHt.toFixed(2)),
      annual_accounting_ttc: Number((annualAccountingHt * (1 + safeVatRate / 100)).toFixed(2)),
      annual_total_ttc: annualTtc,
      total_monthly_ht: isMonthlyBilling ? Number((annualTotalHt / 12).toFixed(2)) : null,
      total_accounting_monthly_ht: isMonthlyBilling ? Number((annualAccountingHt / 12).toFixed(2)) : null,
      payroll_ht: isMonthlyBilling ? Number((annualPayrollHt / 12).toFixed(2)) : null,
      vat_billing_rate: safeVatRate,
      dossier_status: legacy.dossier_status || 'Prestations versionnées',
    });
  }
  return [...result.values()];
}
