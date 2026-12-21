const asDate = value => {
  if (!value) return null;
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};
const inYear = (value, year) => {
  const date = asDate(value);
  return Boolean(date && date.getUTCFullYear() === Number(year));
};
const amount = value => Number.isFinite(Number(value)) ? Number(value) : 0;

/**
 * Consolide les données Process déjà validées : factures émises, encaissements
 * reçus et temps validés. Les coûts horaires restent inconnus tant que le
 * temps productif annuel n'a pas été paramétré pour le collaborateur.
 */
export function buildClientProfitability({ clients = [], budgets = [], invoices = [], receipts = [], timeEntries = [], collaboratorCosts = [], year }) {
  const budgetByClient = new Map();
  budgets.filter(row => Number(row.budget_year) === Number(year) && row.client_id)
    .forEach(row => budgetByClient.set(String(row.client_id), row));
  const costByMember = new Map(collaboratorCosts.map(row => [String(row.team_member_id), row]));
  const activeInvoices = invoices.filter(row => row.status !== 'draft' && String(row.status).toLowerCase() !== 'cancelled' && (String(row.status).toLowerCase() !== 'credited' || row.source_metadata?.document_type === 'credit_note') && inYear(row.issue_date, year));
  const annualReceipts = receipts.filter(row => inYear(row.receipt_date, year));
  const validatedTime = timeEntries.filter(row => row.status === 'validated' && inYear(row.work_date, year));

  return clients.map(client => {
    const id = String(client.id);
    const clientInvoices = activeInvoices.filter(row => String(row.client_id) === id);
    const clientReceipts = annualReceipts.filter(row => String(row.client_id) === id);
    const clientTime = validatedTime.filter(row => String(row.client_id) === id);
    const invoicedHt = clientInvoices.reduce((sum, row) => sum + (row.source_metadata?.document_type === 'credit_note' ? -Math.abs(amount(row.totals?.ht)) : amount(row.totals?.ht)), 0);
    const collected = clientReceipts.reduce((sum, row) => sum + amount(row.amount), 0);
    const minutes = clientTime.reduce((sum, row) => sum + amount(row.duration_minutes), 0);
    let productionCost = 0;
    let pricedMinutes = 0;
    const unpricedMembers = new Set();
    for (const entry of clientTime) {
      const cost = costByMember.get(String(entry.team_member_id));
      const annualCost = amount(cost?.annual_employer_cost);
      const annualHours = amount(cost?.annual_productive_hours);
      if (annualCost <= 0 || annualHours <= 0) {
        unpricedMembers.add(String(entry.team_member_id));
        continue;
      }
      productionCost += (annualCost / annualHours) * (amount(entry.duration_minutes) / 60);
      pricedMinutes += amount(entry.duration_minutes);
    }
    const budget = budgetByClient.get(id);
    return {
      clientId: id,
      clientName: client.raisonSociale || client.nom || client.name || id,
      budgetHt: budget ? amount(budget.annual_total_ht) : null,
      invoicedHt,
      collected,
      validatedMinutes: minutes,
      productionCost: minutes === 0 || unpricedMembers.size ? null : productionCost,
      pricedMinutes,
      unpricedMembers: [...unpricedMembers],
      grossMargin: minutes === 0 || unpricedMembers.size ? null : invoicedHt - productionCost,
      budgetVariance: budget ? invoicedHt - amount(budget.annual_total_ht) : null,
      missingBudget: !budget,
      missingTimeCost: unpricedMembers.size > 0,
      missingTimeData: minutes === 0,
    };
  });
}
