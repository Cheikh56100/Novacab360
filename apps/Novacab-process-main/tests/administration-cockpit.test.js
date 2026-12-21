import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('le cockpit Administration & Direction est raccordé à la navigation Novacab Process', () => {
  const app = read('src/main.jsx');
  assert.match(app, /import AdministrationPage from '\.\/AdministrationPage'/);
  assert.match(app, /active==='administration'&&<AdministrationPage/);
  assert.match(app, /onClick=\{\(\)=>\{go\('administration'\);setNavExpanded\(false\);\}\}/);
  assert.match(app, /AdministrationPage/);
});

test('le collaborateur dispose de ses demandes et notifications ; les responsables ont le cockpit', () => {
  const page = read('src/AdministrationPage.jsx');
  assert.match(page, /const manager = isManager\(member\)/);
  assert.match(page, /Historique de mes demandes/);
  assert.match(page, /Retours et mises à jour de l’administration/);
  assert.match(page, /Administration & Direction/);
  assert.match(page, /Centralisez les demandes, les validations et les actions administratives/);
  assert.doesNotMatch(page, /Cockpit financier|Coûts & charges|Facturation/);
  assert.match(page, /admin-quick-card/);
  assert.match(page, /Centre de demandes/);
  assert.match(page, /Créer une demande/);
});

test('le composant de statut utilisé dans les demandes est défini et gère les statuts inconnus', () => {
  const page = read('src/AdministrationPage.jsx');
  assert.match(page, /function Status\(\{ status \}\)/);
  assert.match(page, /className=\{`admin-status \${tone}`\}/);
});

test('la sortie client génère une checklist incluant EBICS, box, facturation, accès et archivage', () => {
  const workflow = read('src/administrationWorkflow.js');
  for (const term of ['EBICS', 'box', 'facturation récurrente', 'Retirer les accès', 'Archiver le dossier']) assert.ok(workflow.includes(term), `élément manquant : ${term}`);
  assert.match(workflow, /type === ADMIN_REQUEST_TYPES\.EXIT \? EXIT_CHECKLIST/);
});

test('la migration isole les demandes et notifications par portefeuille et par utilisateur', () => {
  const sql = read('supabase/migrations/20261116_administration_direction_cockpit.sql');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /created_by = auth\.uid\(\)/);
  assert.match(sql, /process_is_admin\(portefeuille_id\)/);
  assert.match(sql, /user_id = auth\.uid\(\)/);
  assert.match(sql, /process_notify_admin_request/);
  assert.match(sql, /after insert or update on public\.process_admin_requests/);
});

test('une clôture simple exige une checklist complète et une clôture avec réserves exige un compte rendu', () => {
  const page = read('src/AdministrationPage.jsx');
  assert.match(page, /includes\(status\) && remaining>0/);
  assert.match(page, /status==='termine_avec_reserves' && remaining>0 && !closeNote.trim\(\)/);
  assert.match(page, /Compte rendu \/ actions restant à faire/);
});


test('les demandes ont des actions, une validation à double confirmation et une fonction de relance', () => {
  const workflow = read('src/administrationWorkflow.js');
  const page = read('src/AdministrationPage.jsx');
  const sql = read('supabase/migrations/20261116_administration_operational_followup.sql');
  assert.match(workflow, /DEFAULT_REQUEST_ACTIONS/);
  assert.match(workflow, /requested_close_status/);
  assert.match(page, /À valider par le collaborateur/);
  assert.match(page, /Confirmer et clôturer/);
  assert.match(page, /fetchAdminActivity/);
  assert.match(sql, /process_admin_request_collaborator_response/);
  assert.match(sql, /process_admin_send_overdue_reminders/);
  assert.match(sql, /process_admin_activity/);
});


test('les composants visuels KPI et les raccourcis du cockpit administratif sont présents', () => {
  const page = read('src/AdministrationPage.jsx');
  assert.match(page, /function Kpi\(\{ icon: Icon, label, value, detail, tone = '' \}\)/);
  assert.match(page, /admin-quick-card primary/);
  assert.match(page, /className="admin-kpi-icon"/);
  assert.match(page, /className="admin-quick-icon"/);
});
