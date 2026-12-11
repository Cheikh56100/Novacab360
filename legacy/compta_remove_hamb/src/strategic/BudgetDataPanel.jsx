import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { supabase } from '../supabase';
import { fetchAllPages } from '../utils/fetchAllPages';

// Charge les budgets et transmet les lignes au tableau principal.
// La synthèse (compteur, totaux et bouton d'actualisation) a été retirée :
// le tableau principal constitue désormais le point d'entrée du module Budget.
export default function BudgetDataPanel({ workspace, onRowsChange }) {
  const portfolioId = workspace?.member?.portefeuilleId;
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!portfolioId) return;
    setError('');
    const columns = 'id,budget_year,client_name,client_id,cdm,billing_mode,invoice_count,box_ht,bilan_ag_ht,payroll_count,unit_price_ht,payroll_ht,accounting_ht,bilan_ag_monthly_ht,total_accounting_monthly_ht,total_monthly_ht,annual_payroll_ht,annual_accounting_ht,annual_total_ht,annual_accounting_ttc,annual_total_ttc,dossier_status,imported_at,updated_at,import_batch_id';
    try {
      const allRows = await fetchAllPages(() => supabase.from('process_client_budgets')
        .select(columns).eq('portefeuille_id', portfolioId).order('client_name').order('budget_year'));
      onRowsChange?.(allRows);
    } catch (queryError) {
      setError(/relation|does not exist|schema cache/i.test(queryError.message) ? 'La table des budgets n’est pas encore installée. Appliquez la migration 20270106_process_client_budgets.sql dans Supabase.' : queryError.message);
    }
  }, [portfolioId, workspace?.loadedAt, onRowsChange]);
  useEffect(() => { load(); }, [load]);
  if (!error) return null;
  return <div className="admin-alert error"><AlertCircle size={16}/>{error}</div>;
}
