import { EBICS_STEPS } from '../procedures/ebicsInitialData.js';

const clean = value => String(value ?? '').trim();
const normalizeBankName = value => clean(value).toLocaleLowerCase('fr');

export function normalizeNovacabEbicsBank(client, bank) {
  const name = clean(bank?.banque);
  if (!name) return null;

  // Une banque renseignée existe dans le suivi même si elle n'est pas active.
  // Seule une suppression explicite (cycle de vie ou étape) la marque comme retirée.
  const lifecycle = clean(bank.lifecycle).toLowerCase() || (bank.active === false ? 'inactive' : 'active');
  const stage = clean(bank.etapeEbics || 'a_faire').toLowerCase();
  const deleted = lifecycle === 'supprimee' || stage === 'supprime';
  const active = !deleted && lifecycle !== 'inactive' && bank.active !== false;
  const sourceData = {
    id: bank.id || null,
    banque: name,
    active,
    lifecycle: deleted ? 'supprimee' : lifecycle,
    dateAjout: /^\d{4}-\d{2}-\d{2}$/.test(String(bank.dateAjout || '')) ? bank.dateAjout : null,
    dateSuppression: /^\d{4}-\d{2}-\d{2}$/.test(String(bank.dateSuppression || '')) ? bank.dateSuppression : null,
    etapeEbics: bank.etapeEbics || 'a_faire',
    accounts: (Array.isArray(bank.accounts) ? bank.accounts : []).map(a => ({
      id: a.id || null, label: a.label || '', type: a.type || '', iban: a.iban || '',
      bic: a.bic || '', titulaire: a.titulaire || '', active: a.active !== false,
    })),
    procedures: (Array.isArray(bank.procedures) ? bank.procedures : []).map(p => ({
      id: p.id || null, type: p.type || '', label: p.label || '', status: p.status || '',
      createdAt: p.createdAt || null, updatedAt: p.updatedAt || null,
    })),
  };
  const status = deleted ? 'removed'
    : stage === 'valide' ? 'validated'
    : stage === 'refuse' || stage === 'suspendu' ? 'blocked'
    : stage === 'en_cours' || stage === 'attente_banque' ? 'in_progress'
    : 'not_started';
  return { client, bankName: name, present: !deleted, active, status, sourceData };
}

export function buildNovacabEbicsSyncPlan(clients = [], existingProcedures = []) {
  const sourceBanks = (clients || []).flatMap(client =>
    (Array.isArray(client?.administration?.tools?.ebicsBanks) ? client.administration.tools.ebicsBanks : [])
      .map(bank => normalizeNovacabEbicsBank(client, bank)).filter(Boolean));
  const existing = (existingProcedures || []).filter(p => p.category === 'ebics' && p.client_id);
  const match = item => existing.find(p => String(p.client_id) === String(item.client.id) && (
    (item.sourceData.id && String(p.ebics_source_data?.id || '') === String(item.sourceData.id)) ||
    normalizeBankName(p.ebics_bank_name) === normalizeBankName(item.bankName)
  ));
  return {
    sourceBanks,
    updates: sourceBanks.map(item => ({ ...item, existing: match(item) })).filter(item => item.existing),
    creates: sourceBanks.filter(item => !match(item)),
  };
}

export async function synchronizeNovacabEbics({ supabase, clients, existingProcedures, portefeuilleId, userId }) {
  if (!supabase) throw new Error('Connexion Supabase non configurée.');
  if (!portefeuilleId || !userId) throw new Error('Portefeuille ou compte utilisateur introuvable.');
  const plan = buildNovacabEbicsSyncPlan(clients, existingProcedures);
  let inserted = 0;
  if (plan.creates.length) {
    const payload = plan.creates.map(item => ({
      client_id: item.client.id,
      client_name: item.client.nom,
      bank_name: item.bankName,
      // Le RPC historique exige un booléen de présence. Une banque inactive
      // mais non supprimée doit donc être créée comme présente, puis son vrai
      // statut actif/inactif est appliqué dans la mise à jour ci-dessous.
      bank_status: item.present ? 'validée' : 'supprimée',
      active: item.present,
    }));
    const steps = EBICS_STEPS.map((step, position) => ({ ...step, position }));
    const { data, error } = await supabase.rpc('pilotage_import_ebics_banks', {
      p_portefeuille_id: portefeuilleId, p_banks: payload, p_steps: steps,
    });
    if (error) throw error;
    inserted = Number(data?.inserted || 0);
  }

  const { data: rows, error: listError } = await supabase.from('pilotage_procedures')
    .select('id,client_id,ebics_bank_name,ebics_bank_status,ebics_is_active,ebics_bank_added_at,ebics_bank_removed_at,ebics_source_data,status')
    .eq('portefeuille_id', portefeuilleId).eq('category', 'ebics').limit(5000);
  if (listError) throw listError;

  let updated = 0;
  for (const item of plan.sourceBanks) {
    const sourceId = String(item.sourceData.id || '');
    const target = (rows || []).find(row => String(row.client_id) === String(item.client.id) && (
      (sourceId && String(row.ebics_source_data?.id || '') === sourceId) ||
      normalizeBankName(row.ebics_bank_name) === normalizeBankName(item.bankName)
    ));
    if (!target) continue;
    const patch = {
      client_name: item.client.nom,
      ebics_bank_name: item.bankName,
      ebics_bank_status: item.status,
      ebics_is_active: item.active,
      ebics_bank_added_at: item.sourceData.dateAjout,
      ebics_bank_removed_at: item.sourceData.dateSuppression,
      ebics_source_data: item.sourceData,
      updated_by: userId,
    };
    const changed = target.ebics_bank_name !== patch.ebics_bank_name ||
      target.ebics_bank_status !== patch.ebics_bank_status ||
      target.ebics_is_active !== patch.ebics_is_active ||
      (target.ebics_bank_added_at || null) !== patch.ebics_bank_added_at ||
      (target.ebics_bank_removed_at || null) !== patch.ebics_bank_removed_at ||
      JSON.stringify(target.ebics_source_data || null) !== JSON.stringify(patch.ebics_source_data);
    if (!changed) continue;
    const { error } = await supabase.from('pilotage_procedures').update(patch).eq('id', target.id);
    if (error) throw error;
    updated++;
    const isNew = !(existingProcedures || []).some(p => String(p.id) === String(target.id));
    if (isNew) {
      const procedureStatus = item.status === 'validated' ? 'completed' : item.status === 'removed' ? 'cancelled' : 'in_progress';
      const stepStatus = item.status === 'validated' ? 'completed' : item.status === 'removed' ? 'not_applicable' : item.status === 'blocked' ? 'blocked' : 'todo';
      const { error: statusError } = await supabase.from('pilotage_procedures').update({ status: procedureStatus }).eq('id', target.id);
      if (statusError) throw statusError;
      const { error: stepsError } = await supabase.from('pilotage_procedure_steps').update({ status: stepStatus }).eq('procedure_id', target.id);
      if (stepsError) throw stepsError;
    }
    // Pour les lignes existantes, les étapes et le statut opérationnel Process restent intacts.
  }
  return {
    inserted,
    updated,
    sourceCount: plan.sourceBanks.length,
    // Une banque disparue du tableau source n'est pas supprimée automatiquement :
    // elle peut avoir été retirée par erreur et son historique Process doit rester intact.
    deletionPolicy: 'preserve_missing_source_banks',
  };
}
