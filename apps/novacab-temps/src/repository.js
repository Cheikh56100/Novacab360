import { validateEntryDraft, validateAbsenceDraft } from './logic.js';

export function createTimeRepository(supabase) {
  if (!supabase) throw new Error('Client Supabase requis.');

  function requirePortfolio(portefeuilleId) {
    const value = String(portefeuilleId || '').trim();
    if (!value) throw new Error('Portefeuille actif requis pour accéder aux temps.');
    return value;
  }

  async function loadWeek(weekStart, portefeuilleId) {
    const portfolio = requirePortfolio(portefeuilleId);
    const end = new Date(`${weekStart}T12:00:00`);
    end.setDate(end.getDate() + 6);
    const endIso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
    const [entries, absences, validation] = await Promise.all([
      supabase.from('novacab_time_entries').select('*').eq('portefeuille_id', portfolio)
        .gte('entry_date', weekStart).lte('entry_date', endIso).order('entry_date').order('created_at'),
      supabase.from('novacab_time_absences').select('*').eq('portefeuille_id', portfolio)
        .gte('absence_date', weekStart).lte('absence_date', endIso).order('absence_date'),
      supabase.from('novacab_time_week_validations').select('*').eq('portefeuille_id', portfolio)
        .eq('week_start', weekStart).maybeSingle(),
    ]);
    for (const result of [entries, absences, validation]) if (result.error) throw result.error;
    return { entries: entries.data || [], absences: absences.data || [], validation: validation.data || null };
  }

  async function addEntry(draft) {
    const portfolio = requirePortfolio(draft?.portefeuille_id);
    const validated = validateEntryDraft(draft);
    const payload = { ...validated, portefeuille_id: portfolio,
      client_id: validated.client_id || null, mission_id: validated.mission_id || null, mission_task_id: validated.mission_task_id || null,
      internal_category: validated.internal_category || null, client_label_snapshot: validated.client_label_snapshot || null,
      mission_label_snapshot: validated.mission_label_snapshot || null };
    const { data, error } = await supabase.from('novacab_time_entries').insert(payload).select('*').single();
    if (error) throw error;
    return data;
  }

  async function deleteEntry(id, portefeuilleId) {
    const portfolio = requirePortfolio(portefeuilleId);
    const { error } = await supabase.from('novacab_time_entries').delete().eq('id', id).eq('portefeuille_id', portfolio);
    if (error) throw error;
  }

  async function addAbsence(draft) {
    const portfolio = requirePortfolio(draft?.portefeuille_id);
    const payload = { ...validateAbsenceDraft(draft), portefeuille_id: portfolio };
    const { data, error } = await supabase.from('novacab_time_absences').insert(payload).select('*').single();
    if (error) throw error;
    return data;
  }

  async function deleteAbsence(id, portefeuilleId) {
    const portfolio = requirePortfolio(portefeuilleId);
    const { error } = await supabase.from('novacab_time_absences').delete().eq('id', id).eq('portefeuille_id', portfolio);
    if (error) throw error;
  }

  async function invalidateWeek(weekStart, portefeuilleId) {
    const portfolio = requirePortfolio(portefeuilleId);
    const { error } = await supabase.from('novacab_time_week_validations').delete()
      .eq('portefeuille_id', portfolio).eq('week_start', weekStart);
    if (error) throw error;
  }

  async function validateWeek(weekStart, summary, portefeuilleId) {
    const portfolio = requirePortfolio(portefeuilleId || summary?.portefeuille_id);
    const { data, error } = await supabase.from('novacab_time_week_validations').upsert({
      portefeuille_id: portfolio, week_start: weekStart, worked_minutes: summary.worked,
      expected_minutes: summary.expected, is_complete: summary.complete, validated_at: new Date().toISOString()
    }, { onConflict: 'owner_id,portefeuille_id,week_start' }).select('*').single();
    if (error) throw error;
    return data;
  }

  return { loadWeek, addEntry, deleteEntry, addAbsence, deleteAbsence, invalidateWeek, validateWeek };
}
