import { validateTransferDelegationDraft } from './transitions.js';

function getClient(supabase) {
  if (!supabase) throw new Error('Connexion Supabase non configurée.');
  return supabase;
}

export function createTransitionDelegationsApi(supabase) {
  return {
    async listTransferDelegations(portefeuilleId) {
      if (!portefeuilleId) throw new Error('Portefeuille introuvable.');
      const { data, error } = await getClient(supabase).rpc('pilotage_list_dossier_transfer_delegations', {
        p_portefeuille_id: String(portefeuilleId),
      });
      if (error) throw error;
      return data || [];
    },
    async createTransferDelegation({ portefeuilleId, delegateMemberId, validFrom, validUntil, reason }) {
      const validation = validateTransferDelegationDraft({ delegateMemberId, validFrom, validUntil, reason });
      if (!portefeuilleId || validation) throw new Error(validation || 'Portefeuille introuvable.');
      const { data, error } = await getClient(supabase).rpc('pilotage_manage_dossier_transfer_delegation', {
        p_action: 'create', p_delegate_member_id: String(delegateMemberId),
        p_valid_from: validFrom, p_valid_until: validUntil, p_reason: String(reason).trim(),
        p_delegation_id: null, p_portefeuille_id: String(portefeuilleId),
      });
      if (error) throw error;
      return data;
    },
    async revokeTransferDelegation({ portefeuilleId, delegationId }) {
      if (!portefeuilleId || !delegationId) throw new Error('Portefeuille et délégation obligatoires.');
      const { data, error } = await getClient(supabase).rpc('pilotage_manage_dossier_transfer_delegation', {
        p_action: 'revoke', p_delegate_member_id: null, p_valid_from: null, p_valid_until: null,
        p_reason: null, p_delegation_id: delegationId, p_portefeuille_id: String(portefeuilleId),
      });
      if (error) throw error;
      return data;
    },
  };
}

