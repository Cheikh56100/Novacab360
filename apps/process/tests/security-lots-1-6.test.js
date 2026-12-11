import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const lot1 = read('../supabase/migrations/20261129170000_novacab_lot01_identity_roles_invitations.sql');
const lot3 = read('../supabase/migrations/20261129170200_novacab_lot03_client_deletion_four_eyes.sql');
const lot4 = read('../supabase/migrations/20261129170300_novacab_lot04_lcbft_confidential_audit.sql');
const lot5 = read('../supabase/migrations/20261129170400_novacab_lot05_budgets_myunisoft.sql');
const lot6 = read('../supabase/migrations/20261129170500_novacab_lot06_engagement_letters_yousign_sharepoint.sql');
const inviteUi = read('../src/main.jsx');
const lcbftUi = read('../src/lcbft/ConfidentialDeclarationsPanel.jsx');
const yousignSync = read('../supabase/functions/yousign-sync/index.ts');
const sharepoint = read('../supabase/functions/sharepoint-scan/index.ts');

test('lot 1 : plus de bypass GUC générique et listing invitation sans effet de bord', () => {
  const trigger = lot1.match(/CREATE OR REPLACE FUNCTION public\.enforce_team_role_permissions\(\)[\s\S]*?\$function\$;/)?.[0] || '';
  assert.ok(trigger);
  assert.doesNotMatch(trigger, /roles_backfill|auth_team_sync/);
  assert.match(trigger, /process_is_platform_owner\(\)/);
  assert.match(lot1, /FOR UPDATE/);
  assert.match(lot1, /status='accepted'/);
  assert.match(lot1, /process_platform_list_users/);
  const list = lot1.match(/CREATE OR REPLACE FUNCTION public\.process_platform_list_users\(\)[\s\S]*?\$function\$;/)?.[0] || '';
  assert.doesNotMatch(list, /UPDATE public\.process_platform_user_invitations/);
  assert.match(inviteUi, /process_activate_invited_team_member/);
});

test('lot 2 : création des transitions uniquement par RPC et délégation nominative', () => {
  const sql = read('../supabase/migrations/20261129170100_novacab_lot02_transitions_delegations.sql');
  const ui = read('../src/transitions/TransitionPage.jsx');
  assert.match(sql, /pilotage_dossier_transfer_delegations/);
  assert.match(sql, /pilotage_manage_dossier_transfer_delegation/);
  assert.match(sql, /pilotage_list_dossier_transfer_delegations/);
  assert.match(read('../../../packages/workflows/src/transitionDelegationsApi.js'), /pilotage_manage_dossier_transfer_delegation/);
  assert.match(read('../src/transitions/delegationsApi.js'), /createTransitionDelegationsApi/);
  assert.match(sql, /pilotage_create_dossier_transitions/);
  assert.match(sql, /NEW\.status := 'awaiting_handover'/);
  assert.match(sql, /r\.created_by=auth\.uid\(\)/);
  assert.match(sql, /pilotage_client_assignment_history/);
  assert.match(ui, /pilotage_create_dossier_transitions/);
  assert.doesNotMatch(ui, /from\('pilotage_dossier_transitions'\)\.insert/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.pilotage_set_client_assignment/);
  const assignmentPanel = read('../src/clients/ClientTeamAssignmentsPanel.jsx');
  assert.doesNotMatch(assignmentPanel, /pilotage_set_client_assignment/);
  assert.match(assignmentPanel, /Toute modification doit désormais passer par l’onglet Transitions/);
});

test('lot 3 : DELETE direct sur clients révoqué et exécution interne non exposée', () => {
  assert.match(lot3, /REVOKE DELETE, TRUNCATE ON TABLE public\.clients FROM PUBLIC, anon, authenticated/);
  assert.match(lot3, /pilotage_delete_client_permanently_execute/);
  assert.match(lot3, /pilotage_approve_client_permanent_deletion/);
  assert.match(lot3, /has_table_privilege\('authenticated','public\.clients','DELETE'\)/);
});

test('lot 4 : lecture confidentielle LCBFT journalisée par RPC et tables non lisibles directement', () => {
  assert.match(lot4, /lcbft_list_confidential_declarations/);
  assert.match(lot4, /lcbft_list_confidential_declaration_history/);
  assert.match(lot4, /lcbft_save_confidential_declaration/);
  assert.match(lot4, /REVOKE ALL ON TABLE public\.lcbft_confidential_declarations FROM PUBLIC, anon, authenticated/);
  assert.match(lot4, /pg_catalog\.jsonb_build_object/);
  assert.match(lcbftUi, /lcbft_list_confidential_declarations/);
  assert.match(lcbftUi, /lcbft_save_confidential_declaration/);
  assert.doesNotMatch(lcbftUi, /from\('lcbft_confidential_declarations'\)/);
});

test('lot 5 : TRUNCATE MyUnisoft/budgets interdit et prestations datées indépendantes', () => {
  assert.match(lot5, /REVOKE TRUNCATE/);
  assert.match(lot5, /process_client_budget_services/);
  assert.match(lot5, /'bilan','ag_ago'/);
  assert.match(lot5, /p_effective_date date/);
  assert.match(lot5, /quantity\*s\.unit_price_ht/);
  assert.match(lot5, /pilotage_myunisoft_save_reconciliation/);
});

test('lot 6 : statut signé réservé à service_role et index SharePoint sans fausse preuve de signature', () => {
  assert.match(lot6, /coalesce\(auth\.role\(\),''\) <> 'service_role'/);
  assert.match(lot6, /GRANT EXECUTE ON FUNCTION public\.ldm_yousign_mark_signed[\s\S]*TO service_role/);
  assert.match(lot6, /La signature ne peut être déclarée que par la synchronisation serveur Yousign/);
  assert.match(lot6, /pilotage_sharepoint_letter_documents/);
  assert.match(yousignSync, /service\.rpc\('ldm_yousign_mark_signed'/);
  assert.match(sharepoint, /DP\/Lettre de mission/);
  assert.match(sharepoint, /ne certifie pas/);
});

test('les API front-end utilisent les RPC datées et l’index SharePoint sans modifier les statuts de signature', () => {
  const budgetApi = read('../src/strategic/budgetServicesApi.js');
  const sharepointApi = read('../src/engagement/sharepointApi.js');
  const sharedBudgetRepository = read('../../../packages/budgets/src/budgetServicesRepository.js');
  assert.match(budgetApi, /createBudgetServicesRepository/);
  assert.match(sharedBudgetRepository, /process_set_client_budget_service/);
  assert.match(sharedBudgetRepository, /effectiveDate/);
  assert.match(sharepointApi, /sharepoint-scan/);
  assert.match(sharepointApi, /pilotage_sharepoint_letter_documents/);
});

test('le nettoyage Storage échoué est conservé dans une file de reprise', () => {
  assert.match(lot3, /pilotage_client_deletion_storage_cleanup/);
  assert.match(lot3, /pilotage_record_client_storage_cleanup/);
  const deletionUi = read('../src/clients/ClientProfilePage.jsx');
  assert.match(deletionUi, /pilotage_record_client_storage_cleanup/);
  assert.match(deletionUi, /client-storage-cleanup/);
});
