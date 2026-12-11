import { supabase } from './supabase';
import { createBillingRepository } from '@novacab/billing';

const billingRepository = createBillingRepository(() => supabase);

/** Factures Novacab : lecture seule, aucune modification des données de facturation. */
export async function fetchFinanceInvoices(portefeuilleId) {
  const rows = await billingRepository.listInvoices(portefeuilleId, { limit: 5000 });
  return rows.map(({ id, client_id, invoice_number, status, issue_date, due_date, issued_at, totals, paid_amount, client_snapshot }) => ({ id, client_id, invoice_number, status, issue_date, due_date, issued_at, totals, paid_amount, client_snapshot }));
}
export async function fetchExpenses(portefeuilleId) {
  const { data, error } = await supabase.from('process_finance_expenses').select('*').eq('portefeuille_id', portefeuilleId).order('start_date', { ascending: false }).limit(2000);
  if (error) throw error;
  return data || [];
}
export async function saveExpense({ id, portefeuilleId, createdBy, values }) {
  const row = {
    kind: values.kind, category: values.category, label: values.label.trim(), supplier: (values.supplier || '').trim(),
    amount_ht: Number(String(values.amount_ht).replace(',', '.')), recurrence: values.recurrence,
    start_date: values.start_date, end_date: values.end_date || null, renewal_date: values.renewal_date || null,
    client_id: values.client_id || null, status: values.status, cancellation_date: values.cancellation_date || null,
    notes: (values.notes || '').trim(), updated_at: new Date().toISOString(),
  };
  if (!row.label) throw new Error('Le libellé est obligatoire.');
  if (!Number.isFinite(row.amount_ht) || row.amount_ht < 0) throw new Error('Le montant HT est invalide.');
  if (!row.start_date) throw new Error('La date de début est obligatoire.');
  if (row.end_date && row.end_date < row.start_date) throw new Error('La date de fin précède la date de début.');
  const query = id
    ? supabase.from('process_finance_expenses').update(row).eq('id', id).eq('portefeuille_id', portefeuilleId)
    : supabase.from('process_finance_expenses').insert({ ...row, portefeuille_id: portefeuilleId, created_by: createdBy });
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return data;
}
export async function deleteExpense(id, portefeuilleId) {
  const { error } = await supabase.from('process_finance_expenses').delete().eq('id', id).eq('portefeuille_id', portefeuilleId);
  if (error) throw error;
}
