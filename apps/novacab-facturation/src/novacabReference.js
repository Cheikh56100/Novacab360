import { normalizeClientAddress } from './clientAddress.js';
import { supabase } from './supabase.js';
import { hasSoftwareAccess } from '@novacab/software-access';

const PAGE_SIZE = 500;

export function normalizeClient(row = {}) {
  const data = row.data && typeof row.data === 'object' ? row.data : {};
  const nom = String(row.nom || data.nom || data.raisonSociale || '').trim();
  const normalized = normalizeClientAddress(data, row.profile_legal || {});
  return {
    id: String(row.id || ''),
    portefeuilleId: row.portefeuille_id == null ? null : String(row.portefeuille_id),
    nom: nom || 'Dossier sans dénomination',
    raisonSociale: String(data.raisonSociale || row.nom || ''),
    raison_sociale: String(data.raisonSociale || row.nom || ''),
    siren: String(data.siren || row.profile_legal?.siren || ''),
    siret: String(data.siret || row.profile_legal?.siret || ''),
    ...normalized,
    numeroTVA: String(data.numeroTVA || data.tva || ''),
    vat_number: String(data.numeroTVA || data.tva || ''),
    codeClient: String(data.codeClient || data.nCompte || data.nDossier || ''),
    code_client: String(data.codeClient || data.nCompte || data.nDossier || ''),
    code: String(data.codeClient || data.nCompte || data.nDossier || ''),
    rum: String(data.rum || data.RUM || ''),
    administration: data.administration && typeof data.administration === 'object' ? data.administration : {},
    archiveDossier: data.archiveDossier ?? null,
    corbeilleDossier: data.corbeilleDossier ?? null,
    statutDossier: String(data.statutDossier || 'actif').toLowerCase(),
  };
}

export async function loadFacturationReferenceData(expectedUserId) {
  if (!supabase) throw new Error('La connexion Supabase n’est pas configurée.');
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const user = authData?.user;
  if (!user?.id || (expectedUserId && user.id !== expectedUserId)) {
    throw new Error('La session NOVACAB a changé. Veuillez vous reconnecter.');
  }

  const { data: teamRow, error: teamError } = await supabase
    .from('team')
    .select('id,nom,email,role,roles,statut,portefeuille_id,auth_user_id,cabinet_nom')
    .eq('auth_user_id', user.id).limit(1).maybeSingle();
  if (teamError) throw new Error(`Lecture du profil NOVACAB impossible : ${teamError.message}`);
  if (!teamRow) throw new Error('Aucun profil NOVACAB actif n’est rattaché à ce compte.');

  const member = {
    id: String(teamRow.id),
    authUserId: String(teamRow.auth_user_id || ''),
    nom: String(teamRow.nom || ''),
    email: String(teamRow.email || ''),
    role: String(teamRow.role || ''),
    roles: Array.isArray(teamRow.roles) ? teamRow.roles : [],
    statut: String(teamRow.statut || ''),
    portefeuilleId: teamRow.portefeuille_id == null ? null : String(teamRow.portefeuille_id),
    cabinetNom: String(teamRow.cabinet_nom || ''),
  };
  if (!await hasSoftwareAccess(supabase, teamRow, 'encaissement')) {
    throw new Error('Votre cabinet ne dispose pas de l’accès à NOVACAB Facturation. Contactez le Super Admin NOVACAB.');
  }

  const clients = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase.from('clients')
      .select('id,portefeuille_id,data')
      .order('id', { ascending: true }).range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Lecture des clients NOVACAB impossible : ${error.message}`);
    const rows = data || [];
    clients.push(...rows.map(normalizeClient).filter(c => !c.corbeilleDossier));
    if (rows.length < PAGE_SIZE) break;
  }
  // La fiche détaillée NOVACAB conserve les coordonnées du siège dans
  // pilotage_client_profiles. On les fusionne avec clients.data pour que
  // Facturation et les PDF reprennent la même adresse que la fiche client.
  const { data: profiles, error: profilesError } = await supabase.from('pilotage_client_profiles')
    .select('client_id,legal').eq('portefeuille_id', member.portefeuilleId);
  if (profilesError) throw new Error(`Lecture des adresses des fiches clients impossible : ${profilesError.message}`);
  const legalByClient = new Map((profiles || []).map(profile => [String(profile.client_id), profile.legal || {}]));
  for (const client of clients) {
    const legal = legalByClient.get(String(client.id));
    if (!legal) continue;
    Object.assign(client, normalizeClientAddress(client, legal));
  }
  clients.sort((a,b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));
  return { user: { id: user.id, email: user.email || '' }, member, clients };
}
