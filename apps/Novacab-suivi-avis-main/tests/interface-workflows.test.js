import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

test('Suivi Avis initialise les métadonnées d’import et restaure le dernier import', () => {
  assert.match(source, /\[importMeta,setImportMeta\]=useState\(null\)/);
  assert.match(source, /async function refreshLatest\(/);
  assert.match(source, /novacab_tax_notice_imports/);
  assert.match(source, /novacab_tax_notice_records/);
});

test('Suivi Avis expose le détail des avis et les actions métier via les RPC sécurisées', () => {
  assert.match(source, /setSelectedRow\(row\)/);
  assert.match(source, /pilotage_upsert_tax_notice_work_item/);
  assert.match(source, /pilotage_add_tax_notice_work_comment/);
  assert.match(source, /a_traiter.*en_cours.*en_attente.*terminee/);
});

test('Suivi Avis rattache les PDF CFE au dossier, à l’import et au stockage privé', () => {
  assert.match(source, /novacab_tax_notice_documents/);
  assert.match(source, /novacab-tax-notice-pdfs/);
  assert.match(source, /createSignedUrl/);
  assert.match(source, /application\/pdf/);
});

test('les vues détail restent adaptées aux écrans mobiles', () => {
  assert.match(styles, /notice-drawer/);
  assert.match(styles, /@media\(max-width:600px\)/);
});

test('les migrations Suivi Avis appliquent l’habilitation logicielle aux métadonnées et au bucket PDF', () => {
  const rls = readFileSync(new URL('../../../supabase/migrations/20261216203437_novacab_suivi_avis_rls_entitlement_read_documents_20261216.sql', import.meta.url), 'utf8');
  const storage = readFileSync(new URL('../../../supabase/migrations/20261216203536_novacab_suivi_avis_storage_entitlement_scope_20261216.sql', import.meta.url), 'utf8');
  assert.ok((rls.match(/novacab_has_software_access\('suivi-avis'\)/g) || []).length >= 7);
  assert.ok((storage.match(/novacab_has_software_access\('suivi-avis'\)/g) || []).length >= 4);
  assert.match(storage, /bucket_id='novacab-tax-notice-pdfs'/);
});

test('Suivi Avis réserve l’annuaire et l’affectation aux profils de management', () => {
  assert.match(source, /hasFullNovacabDossierAccess/);
  assert.match(source, /canManageAssignments&&<label className="notice-assignee-field">Affecter à/);
  assert.match(source, /pilotage_list_portfolio_collaborators_v2/);
  assert.match(source, /pilotage_list_portfolio_collaborators/);
  assert.match(source, /activeIds\.has\(String\(p\.user_id\)\)/);
  assert.match(source, /p_assigned_to:canManageAssignments\?/);
  assert.match(source, /updateAction\(item,item\.status,e\.target\.value\)/);
});

test('Suivi Avis ne déclare pas deux fois le même import de contrôle des droits', () => {
  const source = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
  const imports = source.match(/import\{hasFullNovacabDossierAccess\}from'..\/..\/Novacab-process-main\/src\/novacabMapping\.js';/g) || [];
  assert.equal(imports.length, 1);
});

test('les RPC Suivi Avis vérifient l’habilitation logicielle avant chaque écriture', () => {
  const wrappers = readFileSync(new URL('../../../supabase/migrations/20261216202638_novacab_suivi_avis_enforce_entitlement_all_workflows_20261216.sql', import.meta.url), 'utf8');
  assert.equal((wrappers.match(/not private\.novacab_has_software_access\('suivi-avis'\)/g) || []).length, 3);
  assert.match(wrappers, /pilotage_upsert_tax_notice_work_item_unchecked_legacy/);
  assert.match(wrappers, /pilotage_add_tax_notice_work_comment_unchecked_legacy/);
  assert.match(wrappers, /novacab_delete_tax_notice_import_unchecked_legacy/);
});

test('les tables Suivi Avis et les PDF imposent le périmètre du portefeuille et du dossier', () => {
  const rls = readFileSync(new URL('../../../supabase/migrations/20261216203437_novacab_suivi_avis_rls_entitlement_read_documents_20261216.sql', import.meta.url), 'utf8');
  const storage = readFileSync(new URL('../../../supabase/migrations/20261216203536_novacab_suivi_avis_storage_entitlement_scope_20261216.sql', import.meta.url), 'utf8');
  assert.match(rls, /portefeuille_id=current_portefeuille_id\(\)/);
  assert.match(rls, /pilotage_can_access_client_id\(portefeuille_id,client_id\)/);
  assert.match(storage, /bucket_id='novacab-tax-notice-pdfs'/);
  assert.match(storage, /pilotage_can_access_client_id\(d\.portefeuille_id,d\.client_id\)/);
});
