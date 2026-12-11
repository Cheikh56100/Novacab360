import { supabase } from '../supabase';

const db = () => {
  if (!supabase) throw new Error('Connexion Supabase non configurée.');
  return supabase;
};

export async function scanSharePointLetters(portefeuilleId) {
  const { data, error } = await db().functions.invoke('sharepoint-scan', {
    body: { portefeuille_id: String(portefeuilleId) },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function listDetectedSharePointLetters(portefeuilleId, clientId) {
  const { data, error } = await db().from('pilotage_sharepoint_letter_documents')
    .select('id,client_id,file_name,relative_path,web_url,modified_at,detected_at,last_seen_at,scan_status')
    .eq('portefeuille_id', String(portefeuilleId))
    .eq('client_id', String(clientId))
    .order('modified_at', { ascending: false });
  if (error) throw error;
  return data || [];
}
