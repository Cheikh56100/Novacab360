import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { mapSharedMissionToCompta } from '../missionsRepository';

// Toutes les tables nécessaires aux vues « Dossiers sensibles », « Alertes » et « À traiter », chargées UNE seule fois.
export const SUIVI_TABLES = {
  flags: 'dossier_flags', actions: 'dossier_flag_actions', invoices: 'fee_invoices', profiles: 'dossier_client_profile',
  missions: 'novacab_missions', timeEntries: 'mission_time_entries', taxes: 'tax_declarations',
  anomalies: 'mission_anomalies', reviews: 'accounting_reviews', findings: 'accounting_review_findings',
  // Sources dont l'écran de saisie a été retiré de Novacab Normal (voir RETIRED_SOURCES) :
  closings: 'annual_closings', productions: 'production_periods', documents: 'mission_documents',
};

/**
 * Sources historiques : leurs écrans (Bilans & Liasses fiscales, Suivi de production, Documents & Pièces comptables)
 * ont été retirés, plus personne ne peut les mettre à jour dans Normal. Les laisser alimenter les alertes produirait
 * des alertes figées impossibles à résorber. Les TABLES ET LEURS DONNÉES RESTENT INTACTES dans Supabase.
 * Pour les réactiver dans les alertes : vider ce tableau.
 * À rebrancher : bilans → pilotage_depots_bilans(_exercices) ; pièces → documentary_checklist_items.
 */
export const RETIRED_SOURCES = ['closings', 'productions', 'documents'];

export const FOLLOW_TABLE_NAMES = ['dossier_flags', 'dossier_flag_actions', 'fee_invoices', 'dossier_client_profile', 'mission_documents', 'novacab_missions', 'mission_time_entries', 'annual_closings', 'tax_declarations'];
export const ALERT_TABLE_NAMES = ['novacab_missions', 'mission_documents', 'mission_anomalies', 'annual_closings', 'production_periods'];

export function useSuiviData() {
  const [data, setData] = useState({});
  const [unavailable, setUnavailable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!supabase) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    setError('');
    const keys = Object.keys(SUIVI_TABLES).filter(k => !RETIRED_SOURCES.includes(k));
    const results = await Promise.all(keys.map(k => supabase.from(SUIVI_TABLES[k]).select('*').limit(5000)));
    const next = {}, missing = [];
    Object.keys(SUIVI_TABLES).forEach(k => { next[k] = []; });
    keys.forEach((k, i) => { if (results[i].error) missing.push(SUIVI_TABLES[k]); else next[k] = results[i].data || []; });
    if (next.missions?.length) {
      const ids = next.missions.map(m => m.id);
      const [taskResult, eventResult] = await Promise.all([
        supabase.from('novacab_mission_tasks').select('*').in('mission_id', ids).is('archived_at', null),
        supabase.from('novacab_mission_events').select('*').in('mission_id', ids).order('created_at', { ascending: true }),
      ]);
      const tasks = taskResult.error ? [] : (taskResult.data || []);
      const events = eventResult.error ? [] : (eventResult.data || []);
      next.missions = next.missions.map(m => mapSharedMissionToCompta(m, tasks, events));
      if (taskResult.error) missing.push('novacab_mission_tasks');
      if (eventResult.error) missing.push('novacab_mission_events');
    }
    setData(next); setUnavailable(missing); setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  return { data, unavailable, loading, error, reload: load };
}
