import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNovacabEbicsSyncPlan, normalizeNovacabEbicsBank } from '../src/administration/ebicsNovacabSync.js';
import { buildEbicsRegister } from '../src/administration/adminHub.js';

const client = (id, banks) => ({ id, nom: `Client ${id}`, administration: { tools: { ebicsBanks: banks } } });

test('la synchronisation rapproche une banque existante par identifiant source même si son nom change', () => {
  const clients = [client('c1', [{ id: 'bank-1', banque: 'Nouvelle banque', etapeEbics: 'en_cours' }])];
  const existing = [{ id: 'p1', client_id: 'c1', category: 'ebics', ebics_bank_name: 'Ancienne banque', ebics_source_data: { id: 'bank-1' } }];
  const plan = buildNovacabEbicsSyncPlan(clients, existing);
  assert.equal(plan.updates.length, 1);
  assert.equal(plan.creates.length, 0);
  assert.equal(plan.updates[0].existing.id, 'p1');
  assert.equal(plan.updates[0].status, 'in_progress');
});

test('la synchronisation crée uniquement les banques non encore suivies', () => {
  const clients = [client('c1', [{ id: 'bank-1', banque: 'Banque A' }, { id: 'bank-2', banque: 'Banque B' }])];
  const existing = [{ id: 'p1', client_id: 'c1', category: 'ebics', ebics_bank_name: 'Banque A' }];
  const plan = buildNovacabEbicsSyncPlan(clients, existing);
  assert.equal(plan.updates.length, 1);
  assert.equal(plan.creates.length, 1);
  assert.equal(plan.creates[0].bankName, 'Banque B');
});

test('les statuts Novacab sont convertis sans confondre banque inactive et refus client', () => {
  assert.equal(normalizeNovacabEbicsBank({ id: 'c1' }, { banque: 'A', etapeEbics: 'valide' }).status, 'validated');
  assert.equal(normalizeNovacabEbicsBank({ id: 'c1' }, { banque: 'B', etapeEbics: 'en_cours' }).status, 'in_progress');
  assert.equal(normalizeNovacabEbicsBank({ id: 'c1' }, { banque: 'C', etapeEbics: 'refuse' }).status, 'blocked');
  assert.equal(normalizeNovacabEbicsBank({ id: 'c1' }, { banque: 'D', lifecycle: 'supprimee', active: false }).status, 'removed');
});


test('une banque sans statut actif explicite remonte comme banque à suivre, non supprimée', () => {
  const item = normalizeNovacabEbicsBank({ id: 'c1' }, { id: 'bank-no-active', banque: 'CELIA' });
  assert.equal(item.bankName, 'CELIA');
  assert.equal(item.present, true);
  assert.equal(item.active, true);
  assert.equal(item.status, 'not_started');
  assert.equal(item.sourceData.lifecycle, 'active');
});

test('une banque inactive reste présente dans le suivi sans être considérée comme supprimée', () => {
  const item = normalizeNovacabEbicsBank({ id: 'c1' }, { id: 'bank-inactive', banque: 'CELIA', active: false, lifecycle: 'inactive' });
  assert.equal(item.present, true);
  assert.equal(item.active, false);
  assert.equal(item.status, 'not_started');
  assert.equal(item.sourceData.lifecycle, 'inactive');
});

test('le registre affiche une banque inactive et ne la classe pas comme supprimée ou équipée', () => {
  const rows = buildEbicsRegister({
    clients: [{ id: 'c1', nom: 'Client CELIA' }],
    procedures: [{
      id: 'p1', client_id: 'c1', category: 'ebics', ebics_bank_name: 'CELIA',
      ebics_bank_status: 'not_started', ebics_is_active: false,
      ebics_source_data: { lifecycle: 'inactive' },
    }],
  });
  assert.equal(rows[0].banks.length, 1);
  assert.equal(rows[0].banks[0].name, 'CELIA');
  assert.equal(rows[0].banks[0].status, 'not_started');
  assert.equal(rows[0].banks[0].active, false);
  assert.equal(rows[0].covered, false);
});

test('seule une suppression explicite transforme la banque en banque retirée', () => {
  const byLifecycle = normalizeNovacabEbicsBank({ id: 'c1' }, { banque: 'A', lifecycle: 'supprimee' });
  const byStage = normalizeNovacabEbicsBank({ id: 'c1' }, { banque: 'B', etapeEbics: 'supprime' });
  assert.equal(byLifecycle.present, false);
  assert.equal(byLifecycle.status, 'removed');
  assert.equal(byStage.present, false);
  assert.equal(byStage.status, 'removed');
});

test('une banque absente du tableau source ne déclenche aucune suppression automatique', () => {
  const plan = buildNovacabEbicsSyncPlan([client('c1', [])], [
    { id: 'p1', client_id: 'c1', category: 'ebics', ebics_bank_name: 'Banque historique' },
  ]);
  assert.equal(plan.sourceBanks.length, 0);
  assert.equal(plan.creates.length, 0);
  assert.equal(plan.updates.length, 0);
});

test('le bouton Actualiser de l’administration relit Novacab avant de synchroniser les banques', async () => {
  const fs = await import('node:fs');
  const page = fs.readFileSync(new URL('../src/administration/AdministrationHubPage.jsx', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.match(page, /onClick=\{refreshAndSync\}/);
  assert.match(page, /await onRefreshWorkspace\(\)/);
  assert.match(page, /synchronizeNovacabEbics\(/);
  assert.match(main, /onRefreshWorkspace=\{refreshWorkspace\}/);
});
