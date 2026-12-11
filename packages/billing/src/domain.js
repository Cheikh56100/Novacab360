/** Domaine financier partagé NOVACAB 360. Les montants sont manipulés au centime. */
export const BILLING_TABLES = Object.freeze({
  quotes: 'pilotage_quotes', invoices: 'pilotage_invoices', receipts: 'pilotage_receipts',
  allocations: 'pilotage_receipt_allocations', bankImports: 'pilotage_bank_imports',
  bankTransactions: 'pilotage_bank_transactions', bankMatches: 'pilotage_bank_matches',
  legacyFeeInvoices: 'fee_invoices',
});
export const INVOICE_OPEN_STATUSES = Object.freeze(['issued', 'sent', 'partially_paid', 'overdue']);
export const INVOICE_BILLED_STATUSES = Object.freeze([...INVOICE_OPEN_STATUSES, 'paid']);
export const PAYMENT_METHODS = Object.freeze(['transfer', 'direct_debit', 'card', 'cheque', 'cash', 'other']);
const number = value => { const n = Number(value); return Number.isFinite(n) ? n : 0; };
export const roundMoney = value => Math.round((number(value) + Number.EPSILON) * 100) / 100;

/** Calcul ligne par ligne, puis agrégation HT/TVA/TTC, arrondi au centime. */
export function calculateCommercialTotals(lines = []) {
  if (!Array.isArray(lines)) throw new Error('Les lignes du document sont invalides.');
  const rows = lines.map(line => {
    const quantity = Number(line.quantity), unit = Number(line.unit_price_ht);
    const discount = Number(line.discount_rate || 0), vatRate = Number(line.vat_rate || 0);
    if (![quantity, unit, discount, vatRate].every(Number.isFinite) || quantity < 0 || unit < 0 || discount < 0 || discount > 100 || vatRate < 0) {
      throw new Error('Une ligne contient une quantité, un prix, une remise ou une TVA invalide.');
    }
    const gross = Math.round(quantity * unit * 100);
    const htCents = Math.round(gross * (1 - discount / 100));
    const vatCents = Math.round(htCents * vatRate / 100);
    return { ...line, total_ht: htCents / 100, vat_amount: vatCents / 100, total_ttc: (htCents + vatCents) / 100 };
  });
  const sum = key => Math.round(rows.reduce((acc, line) => acc + Math.round(line[key] * 100), 0));
  const ht = sum('total_ht'), vat = sum('vat_amount');
  return { lines: rows, ht: ht / 100, vat: vat / 100, ttc: (ht + vat) / 100 };
}
export const invoiceHt = invoice => number(invoice?.totals?.ht);
export const invoiceTtc = invoice => number(invoice?.totals?.ttc);
export const invoicePaid = invoice => number(invoice?.paid_amount);
export const invoiceOutstanding = invoice => Math.max(0, roundMoney(invoiceTtc(invoice) - invoicePaid(invoice)));
export function isInvoiceOverdue(invoice, today = new Date()) {
  if (!INVOICE_OPEN_STATUSES.includes(invoice?.status) || invoiceOutstanding(invoice) <= 0) return false;
  if (invoice.status === 'overdue') return true;
  return Boolean(invoice.due_date && new Date(`${invoice.due_date}T23:59:59`) < today);
}
export function summarizeReceivables(invoices = [], today = new Date()) {
  const open = invoices.filter(row => INVOICE_OPEN_STATUSES.includes(row.status) && invoiceOutstanding(row) > 0);
  const overdue = open.filter(row => isInvoiceOverdue(row, today));
  const total = rows => roundMoney(rows.reduce((sum, row) => sum + invoiceOutstanding(row), 0));
  return { open, overdue, openTotal: total(open), overdueTotal: total(overdue) };
}
export function validateReceipt(input = {}) {
  if (!input.portefeuilleId || !input.clientId) throw new Error('Portefeuille et client obligatoires pour enregistrer un règlement.');
  if (!input.receiptDate) throw new Error('La date du règlement est obligatoire.');
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Le montant du règlement doit être positif.');
  if (!PAYMENT_METHODS.includes(input.paymentMethod)) throw new Error('Le mode de règlement est invalide.');
  return { amount: roundMoney(amount), receiptDate: input.receiptDate };
}
