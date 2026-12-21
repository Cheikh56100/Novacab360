import { supabase } from './supabase';
import { hasSoftwareAccess } from '@novacab/software-access';

const PAGE_SIZE = 500;



export { normalizeNovacabClientRow, normalizeNovacabTeamRow } from './novacabMapping';
import { normalizeNovacabClientRow, normalizeNovacabTeamRow } from './novacabMapping';
import { isTrashedNovacabClient } from './clientStatus';

/**
 * Charge le contexte de l'utilisateur connecté et les références clients.
 * Toutes les requêtes utilisent la session de l'utilisateur courant et
 * restent soumises aux politiques RLS du projet Supabase Novacab.
 */
export async function loadNovacabReferenceData(expectedUserId, softwareSlug = 'novacab-process') {
  if (!supabase) throw new Error('La connexion Supabase n’est pas configurée.');

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const user = authData?.user;
  if (!user?.id || (expectedUserId && user.id !== expectedUserId)) {
    throw new Error('La session Novacab a changé. Veuillez vous reconnecter.');
  }

  // La politique team_select_authenticated autorise l'utilisateur à lire sa
  // propre ligne. On ne charge jamais l'annuaire complet des collaborateurs.
  const { data: teamRow, error: teamError } = await supabase
    .from('team')
    .select('id,nom,email,role,roles,statut,portefeuille_id,auth_user_id,cabinet_nom')
    .eq('auth_user_id', user.id)
    .limit(1)
    .maybeSingle();

  if (teamError) throw new Error(`Lecture du profil Novacab impossible : ${teamError.message}`);
  if (!teamRow) throw new Error('Aucun profil Novacab actif n’est rattaché à ce compte.');
  const softwareAccess = softwareSlug === 'novacab-process'
    ? await hasSoftwareAccess(supabase, teamRow, 'novacab-process')
    : await hasSoftwareAccess(supabase, teamRow, softwareSlug);
  if (!softwareAccess) {
    throw new Error('Votre cabinet ne dispose pas de la licence nécessaire pour ouvrir ce logiciel. Contactez le Super Admin NOVACAB.');
  }

  // La RLS de public.clients reste la seule autorité pour le périmètre visible.
  // La projection JSON ne demande que nom, raison sociale, SIREN et SIRET.
  const clients = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from('clients')
      .select('id,portefeuille_id,sync_version,logiciel:data->>logiciel,sharepoint_url:data->>sharepointUrl,sharepoint_url_legacy:data->>lienSharepoint,sharepoint_url_snake:data->>sharepoint_url,sharepoint_url_legacy_snake:data->>lien_sharepoint,nom:data->>nom,raison_sociale:data->>raisonSociale,siren:data->>siren,siret:data->>siret,dossier_number:data->>nDossier,dossier_number_alt:data->>numeroDossier,dossier_number_snake:data->>n_dossier,account_number:data->>nCompte,account_number_alt:data->>numeroCompte,account_number_snake:data->>n_compte,statut_dossier:data->>statutDossier,billing_suspended:data->billingSuspended,archive_dossier:data->archiveDossier,corbeille_dossier:data->corbeilleDossier,collaborateur_id:data->>collaborateur_id,collab:data->>collab,expert_id:data->>expert_id,expert:data->>expert,directeurMission_id:data->>directeurMission_id,directeurMission:data->>directeurMission,chefMission_id:data->>chefMission_id,chefMission:data->>chefMission,collaborateurAssistant_id:data->>collaborateurAssistant_id,collaborateurAssistant:data->>collaborateurAssistant,responsable_id:data->>responsable_id,responsable_id_camel:data->>responsableId,age_ago_history:data->ageAgoHistory,age_extraordinaire:data->ageExtraordinaire,annual_data:data->annualData,administration:data->administration,forme_juridique:data->>formeJuridique,date_ouverture_exercice:data->>dateOuvertureExercice,date_cloture:data->>dateCloture,type_premier_exercice:data->>typePremierExercice,date_creation:data->>dateCreation,date_sortie:data->>dateSortie')
      .order('id', { ascending: true })
      .range(from, to);

    if (error) throw new Error(`Lecture des clients Novacab impossible : ${error.message}`);
    const rows = data || [];
    clients.push(...rows.map(normalizeNovacabClientRow));
    if (rows.length < PAGE_SIZE) break;
  }

  // Le lien SharePoint canonique est partagé dans relationship.sharepoint_url.
  // On le lit en priorité, puis on conserve les clés historiques de clients.data en repli.
  if (teamRow?.portefeuille_id) {
    const {data:profiles,error:profilesError}=await supabase.from('pilotage_client_profiles')
      .select('client_id,relationship,legal,activity,leaders,contacts').eq('portefeuille_id',String(teamRow.portefeuille_id));
    if (!profilesError) {
      const byClient=new Map((profiles||[]).map(row=>[String(row.client_id),{relationship:row.relationship||{},legal:row.legal||{},activity:row.activity||{},leaders:row.leaders||[],contacts:row.contacts||[]} ]));
      for (let index=0;index<clients.length;index+=1) {
        const profile=byClient.get(String(clients[index].id))||{};
        const relationship=profile.relationship||{};
        const sharepointUrl=String(relationship.sharepoint_url||clients[index].sharepointUrl||'').trim();
        clients[index]={...clients[index],sharepointUrl,clientProfile:profile};
      }
    } else {
      console.warn('Lecture des liens SharePoint du profil client indisponible :',profilesError.message);
    }
  }

  clients.sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));
  const member = teamRow ? normalizeNovacabTeamRow(teamRow) : null;
  // Novacab place un dossier supprimé dans la corbeille via data.corbeilleDossier.
  // Ce n'est pas une suppression SQL : Process doit donc appliquer le même filtre.
  const trashedClients = clients.filter(client => isTrashedNovacabClient(client));
  const nonTrashedClients = clients.filter(client => !isTrashedNovacabClient(client));
  const visibleClients = nonTrashedClients;
  // Diagnostic non nominatif : distingue le périmètre renvoyé par Supabase
  // (donc déjà soumis à RLS) du filtrage complémentaire appliqué dans Process.
  const bankStats = visibleClients.reduce((acc, client) => {
    const tools = client.administration?.tools || {};
    const status = String(tools.ebics || '').trim().toLowerCase();
    const active = status === 'en_cours' || status === 'installe';
    const banks = tools.ebicsBanks;
    if (active) acc.clientsWithActiveEbicsStatus += 1;
    if (status === 'supprime') acc.clientsWithRemovedEbicsStatus += 1;
    if (status === 'a_installer') acc.clientsWithEbicsToInstallStatus += 1;
    if (!Array.isArray(banks)) { acc.clientsWithoutEbicsArray += 1; if (active) acc.activeEbicsWithoutBankArray += 1; return acc; }
    acc.clientsWithEbicsArray += 1;
    acc.totalBanks += banks.length;
    const namedActiveBanks = banks.filter(bank => bank && bank.lifecycle !== 'supprimee' && bank.active !== false && String(bank.banque || '').trim());
    if (namedActiveBanks.length) acc.clientsWithBanks += 1;
    if (active && namedActiveBanks.length === 0) acc.activeEbicsWithoutBanks += 1;
    return acc;
  }, { clientsWithEbicsArray: 0, clientsWithoutEbicsArray: 0, clientsWithBanks: 0, totalBanks: 0, clientsWithActiveEbicsStatus: 0, clientsWithRemovedEbicsStatus: 0, clientsWithEbicsToInstallStatus: 0, activeEbicsWithoutBankArray: 0, activeEbicsWithoutBanks: 0 });

  return {
    user: { id: user.id, email: user.email || '' },
    member,
    clients: visibleClients,
    diagnostics: {
      authUserResolved: Boolean(user?.id),
      teamRowResolved: Boolean(teamRow),
      teamRole: member?.role || null,
      teamRoles: member?.roles || [],
      teamStatus: member?.statut || null,
      portfolioResolved: Boolean(member?.portefeuilleId),
      supabaseRowsReturned: clients.length,
      clientsInNovacabTrash: trashedClients.length,
      clientsAfterTrashFilter: nonTrashedClients.length,
      clientsAfterRoleFilter: visibleClients.length,
      clientsAfterRlsAndTrashFilter: visibleClients.length,
      clientsRemovedByTrashFilter: trashedClients.length,
      clientsRemovedByRoleFilter: 0,
      ...bankStats,
    },
    loadedAt: new Date().toISOString(),
  };
}
