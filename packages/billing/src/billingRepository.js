import { BILLING_TABLES, validateReceipt } from './domain.js';

/** Adaptateur Supabase injecté : aucune configuration ou session globale dans le domaine. */
export function createBillingRepository(getSupabase) {
  const db = () => {
    const client = typeof getSupabase === 'function' ? getSupabase() : getSupabase;
    if (!client) throw new Error('Connexion Supabase non configurée.');
    return client;
  };
  const scope = portefeuilleId => {
    if (!portefeuilleId) throw new Error('Portefeuille Novacab obligatoire.');
    return String(portefeuilleId);
  };
  return Object.freeze({
    async listQuotes(portefeuilleId, clientId, limit = 50) {
      let query = db().from(BILLING_TABLES.quotes).select('*').eq('portefeuille_id', scope(portefeuilleId));
      if (clientId) query = query.eq('client_id', String(clientId));
      const { data, error } = await query.order('created_at', { ascending: false }).limit(limit);
      if (error) throw error; return data || [];
    },
    async listInvoices(portefeuilleId, { clientId, statuses, limit = 5000 } = {}) {
      let query = db().from(BILLING_TABLES.invoices).select('*').eq('portefeuille_id', scope(portefeuilleId));
      if (clientId) query = query.eq('client_id', String(clientId));
      if (Array.isArray(statuses) && statuses.length) query = query.in('status', statuses);
      const { data, error } = await query.order('created_at', { ascending: false }).limit(limit);
      if (error) throw error; return data || [];
    },
    async listCollections(portefeuilleId) {
      const portfolio = scope(portefeuilleId);
      const [invoices, transactions, receipts, settings] = await Promise.all([
        db().from(BILLING_TABLES.invoices).select('id,client_id,invoice_number,issue_date,due_date,status,totals,paid_amount,client_snapshot').eq('portefeuille_id', portfolio).in('status', ['issued','sent','partially_paid','overdue']).order('due_date'),
        db().from(BILLING_TABLES.bankTransactions).select('*').eq('portefeuille_id', portfolio).order('transaction_date', { ascending: false }).limit(200),
        db().from(BILLING_TABLES.receipts).select('*').eq('portefeuille_id', portfolio).order('receipt_date', { ascending: false }).limit(100),
        db().from('pilotage_collection_settings').select('*').eq('portefeuille_id', portfolio),
      ]);
      for (const result of [invoices, transactions, receipts, settings]) if (result.error) throw result.error;
      return { invoices: invoices.data || [], transactions: transactions.data || [], receipts: receipts.data || [], settings: settings.data || [] };
    },
    async registerReceipt(input) {
      const { amount, receiptDate } = validateReceipt(input);
      const { data, error } = await db().rpc('pilotage_register_receipt', {
        p_portefeuille_id: scope(input.portefeuilleId), p_client_id: String(input.clientId),
        p_invoice_id: input.invoiceId || null, p_receipt_date: receiptDate, p_amount: amount,
        p_payment_method: input.paymentMethod, p_bank_reference: input.bankReference || '',
        p_payer_label: input.payerLabel || '', p_note: input.note || '',
      });
      if (error) throw error; return data;
    },
    async confirmBankMatch({ transactionId, invoiceId }) {
      if (!transactionId || !invoiceId) throw new Error('Mouvement bancaire et facture obligatoires.');
      const { data, error } = await db().rpc('pilotage_confirm_bank_match', {
        p_transaction_id: transactionId, p_invoice_id: invoiceId,
      });
      if (error) throw error; return data;
    },
  });
}
