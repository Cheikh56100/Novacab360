import { findExistingClientBySiren as findExistingClientBySirenCore } from './clientIdentity.js';
import { mapProspectRow, buildProspectRow } from './clientProspects.js';

/** Fabrique le service de création/ouverture des dossiers. Les applications
 * injectent leur client Supabase et leurs paramètres d'approbation ; le seul
 * écart métier conservé est l'exposition de billing_mode dans Process.
 */
export function createClientCreationRepository({ supabase, defaultSettings, includeBillingMode = false, now = () => new Date().toISOString() } = {}) {
  const need = () => { if (!supabase) throw new Error('Connexion Supabase non configurée.'); return supabase; };
  return {
    isMissingSchema: e => /PGRST205|42P01|does not exist|schema cache/i.test(`${e?.code || ''} ${e?.message || ''}`),
    findExistingClientBySiren: (siren, portefeuilleId) => findExistingClientBySirenCore(need(), siren, portefeuilleId),
    async listProspects() {
      const { data, error } = await need().from('ldm_prospects').select('*').order('updated_at', { ascending: false }).limit(500);
      if (error) throw error;
      return (data || []).map(r => mapProspectRow(r, { includeBillingMode }));
    },
    async saveProspect({ id, data, userId, portefeuilleId }) {
      const row = buildProspectRow(data, { includeBillingMode, now: now() });
      if (id) {
        const { error } = await need().from('ldm_prospects').update(row).eq('id', id);
        if (error) throw error;
        return id;
      }
      const { data: created, error } = await need().from('ldm_prospects')
        .insert({ ...row, ...(portefeuilleId ? { portefeuille_id: portefeuilleId } : {}), created_by_user_id: userId }).select('id').single();
      if (error) throw error;
      return created.id;
    },
    async deleteProspect(prospectId) {
      const { data, error } = await need().rpc('pilotage_delete_prospect', { p_prospect_id: prospectId });
      if (error) throw error;
      return data;
    },
    async listOpeningPortfolios() {
      const { data, error } = await need().rpc('pilotage_list_opening_portfolios');
      if (error) throw error;
      return data || [];
    },
    async listOpeningTeam(prospectId) {
      const { data, error } = await need().rpc('pilotage_list_opening_team', { p_prospect_id: prospectId });
      if (error) throw error;
      return (data || []).map(t => ({ id: String(t.id), name: t.nom, role: t.role, roles: t.roles || [] }));
    },
    async requestClientOpening(prospectId, note = '') {
      const { data, error } = await need().rpc('pilotage_request_client_opening', { p_prospect_id: prospectId, p_note: note || null });
      if (error) throw error;
      return data;
    },
    async createClientFromProspect(prospectId) {
      const clientResult = await need().rpc('pilotage_create_client_from_prospect', { p_prospect_id: prospectId });
      if (clientResult.error) throw clientResult.error;
      const budgetResult = await need().rpc('pilotage_sync_initial_client_budget', { p_prospect_id: prospectId });
      if (budgetResult.error) throw new Error(`Le dossier client est créé, mais la synchronisation de son budget a échoué : ${budgetResult.error.message || 'erreur inconnue'}. Relancez la validation pour réessayer.`);
      return clientResult.data;
    },
    async rejectClientOpening(prospectId, note) {
      const { data, error } = await need().rpc('pilotage_reject_client_opening', { p_prospect_id: prospectId, p_note: note });
      if (error) throw error;
      return data;
    },
    async loadApprovalSettings() {
      const { data, error } = await need().from('ldm_settings').select('approver_roles,allow_self_approval').limit(1).maybeSingle();
      if (error) throw error;
      return data ? { approverRoles: data.approver_roles || defaultSettings.approverRoles, allowSelfApproval: !!data.allow_self_approval, stored: true } : { ...defaultSettings, stored: false };
    },
    async saveApprovalSettings(s) {
      const row = { approver_roles: s.approverRoles, allow_self_approval: !!s.allowSelfApproval, updated_at: now() };
      const { data: existing, error: readError } = await need().from('ldm_settings').select('portefeuille_id').limit(1).maybeSingle();
      if (readError) throw readError;
      const query = existing ? need().from('ldm_settings').update(row).eq('portefeuille_id', existing.portefeuille_id) : need().from('ldm_settings').insert(row);
      const { error } = await query;
      if (error) throw error;
    },
  };
}
