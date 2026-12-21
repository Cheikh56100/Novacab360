import { resolveMissionCategory } from './myUnisoftExcel.js';
import { invoiceOutstandingAfterCredits } from './creditNotes.js';

import { MISSION_FAMILIES } from '../../../../packages/billing/src/missionFamilies.js';
export { MISSION_FAMILIES };

export const invoiceMissionCategories = invoice => [...new Set((invoice?.lines || [])
  .map(line => resolveMissionCategory(line?.source_mission, line?.source_activity, line?.category))
  .filter(Boolean))];

export function filterInvoices(invoices = [], { clientId = 'all', mission = 'all', status = 'all' } = {}) {
  return invoices.filter(invoice => {
    if (clientId !== 'all' && String(invoice.client_id) !== String(clientId)) return false;
    if (status !== 'all' && invoice.status !== status) return false;
    if (mission !== 'all' && !invoiceMissionCategories(invoice).includes(mission)) return false;
    return true;
  });
}

const amount = value => Number(value || 0);
const inRange = (date, from, to) => Boolean(date && (!from || date >= from) && (!to || date <= to));
const isCredit = invoice => invoice?.source_metadata?.document_type === 'credit_note' || invoice?.status === 'credited';
const isCountable = invoice => !['draft', 'cancelled'].includes(invoice?.status);
const clientLabel = invoice => invoice?.client_snapshot?.name || invoice?.client_snapshot?.raisonSociale || 'Client sans nom';

export function buildDashboardMetrics({ invoices = [], receipts = [], from = '', to = '', today = new Date().toISOString().slice(0, 10) }) {
  const active = invoices.filter(isCountable);
  const periodDocs = active.filter(invoice => inRange(invoice.issue_date, from, to));
  const regular = periodDocs.filter(invoice => !isCredit(invoice));
  const credits = periodDocs.filter(isCredit);
  const turnoverHT = regular.reduce((sum, invoice) => sum + Math.abs(amount(invoice.totals?.ht)), 0)
    - credits.reduce((sum, invoice) => sum + Math.abs(amount(invoice.totals?.ht)), 0);
  const turnoverTTC = regular.reduce((sum, invoice) => sum + Math.abs(amount(invoice.totals?.ttc)), 0)
    - credits.reduce((sum, invoice) => sum + Math.abs(amount(invoice.totals?.ttc)), 0);
  const collected = receipts.filter(receipt => inRange(receipt.receipt_date, from, to))
    .reduce((sum, receipt) => sum + amount(receipt.amount), 0);

  const issued = invoices.filter(invoice => !isCredit(invoice) && isCountable(invoice));
  const creditNotes = invoices.filter(isCredit);
  const outstandingByInvoice = issued.map(invoice => ({
    invoice,
    outstanding: invoiceOutstandingAfterCredits(invoice, creditNotes)
  })).filter(item => item.outstanding > 0.009);
  const outstanding = outstandingByInvoice.reduce((sum, item) => sum + item.outstanding, 0);
  const overdueItems = outstandingByInvoice.filter(({ invoice }) => invoice.due_date && invoice.due_date < today);
  const overdue = overdueItems.reduce((sum, item) => sum + item.outstanding, 0);

  const monthly = new Map();
  for (const invoice of periodDocs) {
    const month = String(invoice.issue_date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    const signed = (isCredit(invoice) ? -1 : 1) * Math.abs(amount(invoice.totals?.ht));
    monthly.set(month, (monthly.get(month) || 0) + signed);
  }
  const byClient = new Map();
  const byMission = new Map();
  for (const invoice of periodDocs) {
    const sign = isCredit(invoice) ? -1 : 1;
    const ht = Math.abs(amount(invoice.totals?.ht)) * sign;
    const client = clientLabel(invoice);
    byClient.set(client, (byClient.get(client) || 0) + ht);
    const lines = Array.isArray(invoice.lines) ? invoice.lines : [];
    for (const line of lines) {
      const category = resolveMissionCategory(line?.source_mission, line?.source_activity, line?.category) || 'Autres';
      const lineHT = amount(line?.total_ht ?? (amount(line?.quantity || 1) * amount(line?.unit_price_ht)));
      byMission.set(category, (byMission.get(category) || 0) + sign * Math.abs(lineHT));
    }
  }
  const sortDesc = map => [...map.entries()].map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
  return {
    turnoverHT, turnoverTTC, collected, outstanding, overdue,
    invoiceCount: regular.length, overdueCount: overdueItems.length,
    monthly: [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, value]) => ({ month, value })),
    byClient: sortDesc(byClient).slice(0, 8),
    byMission: sortDesc(byMission).filter(item => Math.abs(item.value) > 0.009)
  };
}
