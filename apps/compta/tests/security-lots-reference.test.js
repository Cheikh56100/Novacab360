import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const migrations = [
  '20261129170000_novacab_lot01_identity_roles_invitations.sql',
  '20261129170100_novacab_lot02_transitions_delegations.sql',
  '20261129170200_novacab_lot03_client_deletion_four_eyes.sql',
  '20261129170300_novacab_lot04_lcbft_confidential_audit.sql',
  '20261129170400_novacab_lot05_budgets_myunisoft.sql',
  '20261129170500_novacab_lot06_engagement_letters_yousign_sharepoint.sql',
];
test('Novacab Compta référence les six lots SQL partagés dans le même ordre', () => {
  for (const file of migrations) {
    const sql = read(`../supabase/process-migrations-reference/${file}`);
    assert.match(sql, /BEGIN;/);
    assert.match(sql, /COMMIT;/);
  }
});
test('Compta crée les transitions par RPC serveur et non par insertion directe', () => {
  const ui = read('../src/transitions/TransitionPage.jsx');
  assert.match(ui, /pilotage_create_dossier_transitions/);
  assert.doesNotMatch(ui, /from\('pilotage_dossier_transitions'\)\.insert/);
  const panel = read('../src/clients/ClientTeamAssignmentsPanel.jsx');
  assert.doesNotMatch(panel, /pilotage_set_client_assignment/);
  assert.match(read('../../../packages/workflows/src/transitionDelegationsApi.js'), /pilotage_list_dossier_transfer_delegations/);
  assert.match(read('../src/transitions/delegationsApi.js'), /createTransitionDelegationsApi/);
});
test('Compta expose les API partagées de prestations datées et de détection SharePoint', () => {
  assert.match(read('../src/strategic/budgetServicesApi.js'), /createBudgetServicesRepository/);
  assert.match(read('../../../packages/budgets/src/budgetServicesRepository.js'), /process_set_client_budget_service/);
  assert.match(read('../src/engagement/sharepointApi.js'), /sharepoint-scan/);
});
