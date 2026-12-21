import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const page = fs.readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
test('fiche client enregistre les paramètres TVA dans le référentiel client partagé', () => {
  for (const field of ['vat_regime','vat_periodicity','vat_due_day','accounting_regime','fiscal_year_start','fiscal_year_end']) assert.ok(page.includes(field), field);
  for (const field of ['tvaRegime','tvaPeriodicite','tvaExig','regimeBilan','dateOuvertureExercice','dateClotureExercice']) assert.ok(page.includes(field), field);
});
test('le tableau TVA exploite la périodicité et les paramètres du dossier', () => {
  assert.ok(app.includes('tvaPeriodicite'));
  assert.ok(app.includes('Trimestrielle'));
  assert.ok(app.includes('c.data&&typeof c.data'));
});
test('la grille TVA suit le workflow par clic sans ouvrir le formulaire de déclaration', () => {
  assert.ok(app.includes("onCellClick={startVatWorkflow}"));
  assert.ok(app.includes("onWorkflowChange={updateVatWorkflow}"));
  assert.ok(!app.includes('onOpen={openVatCell}'));
  for (const status of ['FAIT', 'CONTROLE', 'NON_VALIDE', 'OK', 'RETARD']) assert.ok(app.includes(status), status);
  assert.ok(app.includes('Exercice ${year}') || app.includes('Exercice ${vatYear}'));
  assert.ok(app.includes("vatDueDate(raw,regime.toUpperCase(),month,vatYear)"));
});
test('la migration TVA ajoute les états du workflow, l’historique et les notifications ciblées', () => {
  const migration = fs.readFileSync(new URL('../supabase/migrations/20261124_novacab_tva_workflow_cells.sql', import.meta.url), 'utf8');
  for (const value of ['FAIT', 'CONTROLE', 'NON_VALIDE', 'OK', 'workflow_commentaire']) assert.ok(migration.includes(value), value);
  assert.ok(migration.includes('chefMission_id'));
  assert.ok(migration.includes('responsable_id'));
  assert.ok(migration.includes('public.notifications'));
  assert.ok(migration.includes('tax_declaration_events'));
});
test('le module fiscal conserve uniquement TVA, IS, IR, CFE et CVAE et synchronise les suivis avec la fiche client', () => {
  for (const module of ["['tva','TVA']", "['IS','IS']", "['IR','IR']", "['CFE','CFE']", "['CVAE','CVAE']"]) assert.ok(app.includes(module), module);
  assert.ok(app.includes("fiscaliteSuivi:nextTracking"));
  assert.ok(app.includes("legal.fiscal_tracking=patch.fiscaliteSuivi"));
  assert.ok(!app.includes('Nouvelle obligation'));
  assert.ok(!app.includes('Travaux par dossier'));
  assert.ok(!app.includes('Échéances & déclarations'));
});
test('la grille TVA sépare dossier, régime et jour de déclaration avec périodicité CA3 modifiable', () => {
  assert.ok(app.includes('SIREN : {x.client.siren'));
  assert.ok(app.includes('EXIGIBLE'));
  assert.ok(app.includes('vat-regime-cell'));
  assert.ok(app.includes('vat-day-cell'));
  assert.ok(app.includes('<option value="mensuelle">Mensuelle</option>'));
  assert.ok(app.includes('<option value="trimestrielle">Trimestrielle</option>'));
  assert.ok(app.includes('data-month={m}'));
});
test('la fiche client expose le même suivi fiscal IS, IR, CFE et CVAE et le sauvegarde dans clients.data', () => {
  assert.ok(page.includes("['fiscal','Fiscalité',ReceiptText]"));
  assert.ok(page.includes('FiscalTrackingClientEditor'));
  assert.ok(page.includes('fiscaliteSuivi:readFiscalTracking'));
  assert.ok(page.includes('fiscal_tracking:readFiscalTracking'));
  for (const field of ['annualAmount','dividendsAmount','juneDepositEnabled','declaration1330Status','liquidationDeclared']) assert.ok(page.includes(field), field);
});
