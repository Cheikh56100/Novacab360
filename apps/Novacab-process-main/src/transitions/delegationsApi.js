import { supabase } from '../supabase';

const client = () => {
  if (!supabase) throw new Error('Connexion Supabase non configurée.');
  return supabase;
};

export async function listTransferDelegations(portefeuilleId) {
  const { data, error } = await client().rpc('pilotage_list_dossier_transfer_delegations', {
    p_portefeuille_id: String(portefeuilleId),
  });
  if (error) throw error;
  return data || [];
}

export async function createTransferDelegation({ portefeuilleId, delegateMemberId, validFrom, validUntil, reason }) {
  if (!portefeuilleId || !delegateMemberId || !validFrom || !validUntil || !String(reason || '').trim()) {
    throw new Error('Délégataire, période et motif obligatoires.');
  }
  const { data, error } = await client().rpc('pilotage_manage_dossier_transfer_delegation', {
    p_action: 'create', p_delegate_member_id: String(delegateMemberId),
    p_valid_from: validFrom, p_valid_until: validUntil, p_reason: String(reason).trim(),
    p_delegation_id: null, p_portefeuille_id: String(portefeuilleId),
  });
  if (error) throw error;
  return data;
}

export async function revokeTransferDelegation({ portefeuilleId, delegationId }) {
  const { data, error } = await client().rpc('pilotage_manage_dossier_transfer_delegation', {
    p_action: 'revoke', p_delegate_member_id: null, p_valid_from: null, p_valid_until: null,
    p_reason: null, p_delegation_id: delegationId, p_portefeuille_id: String(portefeuilleId),
  });
  if (error) throw error;
  return data;
}
