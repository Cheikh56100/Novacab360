import { supabase } from '../supabase';
import { normalizeLetterRow } from './engagementLetters';

const need = () => { if (!supabase) throw new Error('Connexion Supabase non configurée.'); return supabase; };
export const isMissingEngagementSchema = e => /PGRST205|42P01|does not exist|schema cache/i.test(`${e?.code || ''} ${e?.message || ''}`);

const COLUMNS = 'id,portefeuille_id,client_id,prospect_id,letter_type,label,sent,sent_at,client_signed,client_signed_at,expert_signed,expert_signed_at,notes,history,updated_at';
const toDb = p => {
  const row = {};
  if ('label' in p) row.label = String(p.label || '').trim() || null;
  if ('sent' in p) row.sent = p.sent === null || p.sent === undefined ? null : !!p.sent;
  if ('sentAt' in p) row.sent_at = p.sentAt || null;
  if ('clientSigned' in p) row.client_signed = !!p.clientSigned;
  if ('clientSignedAt' in p) row.client_signed_at = p.clientSignedAt || null;
  if ('expertSigned' in p) row.expert_signed = !!p.expertSigned;
  if ('expertSignedAt' in p) row.expert_signed_at = p.expertSignedAt || null;
  if ('notes' in p) row.notes = String(p.notes || '').trim() || null;
  return row;
};

export async function listForClient(portefeuilleId, clientId) {
  const { data, error } = await need().from('pilotage_engagement_letters').select(COLUMNS)
    .eq('portefeuille_id', portefeuilleId).eq('client_id', String(clientId)).order('created_at');
  if (error) throw error;
  return (data || []).map(normalizeLetterRow);
}

export async function listForProspect(prospectId) {
  const { data, error } = await need().from('pilotage_engagement_letters').select(COLUMNS)
    .eq('prospect_id', prospectId).order('created_at');
  if (error) throw error;
  return (data || []).map(normalizeLetterRow);
}

/** Toutes les lettres visibles par l'utilisateur (RLS : son portefeuille). */
export async function listAll() {
  const { data, error } = await need().from('pilotage_engagement_letters').select(COLUMNS).order('created_at').limit(5000);
  if (error) throw error;
  return (data || []).map(normalizeLetterRow);
}

export async function listProspectNames() {
  const { data, error } = await need().from('ldm_prospects').select('id,company_name,converted_client_id').limit(1000);
  if (error) throw error;
  return (data || []).map(p => ({ id: p.id, name: p.company_name, convertedClientId: p.converted_client_id || null }));
}

export async function createLetter({ portefeuilleId, clientId = null, prospectId = null, type, label = '', userId }) {
  const row = { portefeuille_id: portefeuilleId, letter_type: type, label: String(label || '').trim() || null, created_by_user_id: userId };
  if (clientId) row.client_id = String(clientId); else row.prospect_id = prospectId;
  const { data, error } = await need().from('pilotage_engagement_letters').insert(row).select(COLUMNS).single();
  if (error) throw error;
  return normalizeLetterRow(data);
}

export async function updateLetter(id, patch) {
  const { data, error } = await need().from('pilotage_engagement_letters').update(toDb(patch)).eq('id', id).select(COLUMNS).single();
  if (error) throw error;
  return normalizeLetterRow(data);
}

export async function deleteLetter(id) {
  const { error } = await need().from('pilotage_engagement_letters').delete().eq('id', id);
  if (error) throw error;
}
