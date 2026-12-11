import { buildClientProfilePatch, normalizeClientAssignments, normalizeClientReference } from './clientReference.js';

const need = value => { if (!value) throw new Error('Connexion Supabase non configurée.'); return value; };

export async function loadClientReference(supabase, clientId, portefeuilleId) {
  need(supabase);
  if (!clientId || !portefeuilleId) throw new Error('Dossier ou portefeuille manquant.');
  const [clientResult, profileResult] = await Promise.all([
    supabase.from('clients').select('id,portefeuille_id,data').eq('id', String(clientId)).eq('portefeuille_id', String(portefeuilleId)).single(),
    supabase.from('pilotage_client_profiles').select('*').eq('client_id', String(clientId)).eq('portefeuille_id', String(portefeuilleId)).maybeSingle(),
  ]);
  if (clientResult.error) throw clientResult.error;
  if (profileResult.error && !['42P01', 'PGRST205'].includes(profileResult.error.code)) throw profileResult.error;
  const data = clientResult.data?.data && typeof clientResult.data.data === 'object' ? clientResult.data.data : {};
  return {
    ...normalizeClientReference({ ...clientResult.data, ...data, id: clientResult.data.id, portefeuille_id: clientResult.data.portefeuille_id, data }, profileResult.data || {}),
    rawClient: clientResult.data,
    profile: profileResult.data || null,
  };
}

export async function saveClientProfile(supabase, { clientId, portefeuilleId, userId, patch }) {
  need(supabase);
  if (!clientId || !portefeuilleId || !userId) throw new Error('Dossier, portefeuille et utilisateur sont obligatoires.');
  const safePatch = buildClientProfilePatch(patch);
  const { data, error } = await supabase.from('pilotage_client_profiles').upsert({
    portefeuille_id: String(portefeuilleId),
    client_id: String(clientId),
    ...safePatch,
    updated_by: String(userId),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'portefeuille_id,client_id' }).select('*').single();
  if (error) throw error;
  return data;
}

export async function loadClientAssignmentHistory(supabase, clientId, portefeuilleId, limit = 100) {
  need(supabase);
  if (!clientId || !portefeuilleId) throw new Error('Dossier ou portefeuille manquant.');
  const { data, error } = await supabase.from('pilotage_client_assignment_history')
    .select('id,assignment_key,previous_member_id,previous_member_name,new_member_id,new_member_name,changed_by,changed_by_name,changed_at')
    .eq('client_id', String(clientId)).eq('portefeuille_id', String(portefeuilleId))
    .order('changed_at', { ascending: false }).limit(Math.min(Math.max(Number(limit) || 100, 1), 500));
  if (error && !['42P01', 'PGRST205'].includes(error.code)) throw error;
  return data || [];
}

export async function loadClientTeamAssignments(supabase, clientId, portefeuilleId) {
  need(supabase);
  if (!clientId || !portefeuilleId) throw new Error('Dossier ou portefeuille manquant.');
  const { data, error } = await supabase.from('clients').select('id,data,portefeuille_id')
    .eq('id', String(clientId)).eq('portefeuille_id', String(portefeuilleId)).single();
  if (error) throw error;
  const raw = data?.data && typeof data.data === 'object' ? data.data : {};
  return normalizeClientAssignments(raw);
}
