import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('le rapprochement MyUnisoft conserve une file de contrôle séparée des factures et règlements', () => {
  const migration = read('../supabase/migrations/20270122_process_myunisoft_reconciliation_review.sql');
  assert.match(migration, /process_myunisoft_reconciliation_reviews/);
  assert.match(migration, /process_myunisoft_reconciliation_events/);
  assert.match(migration, /pilotage_myunisoft_save_reconciliation/);
  assert.match(migration, /pilotage_inventory_is_manager\(v_entry\.portefeuille_id\)/);
  assert.match(migration, /on delete restrict/i);
  assert.match(migration, /pg_advisory_xact_lock/);
});

test('l’enregistrement d’un rapprochement vérifie le portefeuille et la cohérence client-facture', () => {
  const migration = read('../supabase/migrations/20270122_process_myunisoft_reconciliation_review.sql');
  assert.match(migration, /where id = p_invoice_id and portefeuille_id = v_entry\.portefeuille_id/);
  assert.match(migration, /Le client sélectionné ne correspond pas à la facture/);
  assert.match(migration, /Le client ne relève pas de ce portefeuille/);
  assert.match(migration, /Un client doit être identifié pour rapprocher un règlement/);
});

test('la phase actuelle MyUnisoft prévisualise les écritures sans créer de facture ni de règlement', () => {
  const ui = read('../src/integrations/ApiIntegrationsPage.jsx');
  assert.match(ui, /Prévisualiser les écritures/);
  assert.match(ui, /Aucune facture ni aucun encaissement Novacab/);
  assert.doesNotMatch(ui, /from\('pilotage_receipts'\)\.insert/);
  assert.doesNotMatch(ui, /from\('pilotage_invoices'\)\.insert/);
});

test('les écritures MyUnisoft reçues sont conservées en staging avec identifiant stable avant rapprochement', () => {
  const fn = read('../supabase/functions/process-myunisoft/index.ts');
  assert.match(fn, /process_myunisoft_entries_staging'\)\.upsert/);
  assert.match(fn, /external_entry_id: String\(stableId\)/);
  assert.match(fn, /entries_without_stable_id/);
  assert.match(fn, /last_sync_run_id: run\.id/);
});

test('la file de rapprochement permet de contrôler manuellement client, facture, nature et montant', () => {
  const ui = read('../src/integrations/ApiIntegrationsPage.jsx');
  assert.match(ui, /File de rapprochement manuel/);
  assert.match(ui, /Nature de l’écriture/);
  assert.match(ui, /Client Novacab/);
  assert.match(ui, /Facture Novacab/);
  assert.match(ui, /Montant contrôlé/);
  assert.match(ui, /pilotage_myunisoft_save_reconciliation/);
  assert.match(ui, /process_myunisoft_reconciliation_events/);
  assert.match(ui, /Consulter l’écriture source complète/);
});

test('le rapprochement MyUnisoft ne crée ou ne modifie aucune facture ni aucun règlement', () => {
  const ui = read('../src/integrations/ApiIntegrationsPage.jsx');
  const fn = read('../supabase/functions/process-myunisoft/index.ts');
  assert.doesNotMatch(ui, /from\('pilotage_receipts'\)\.(insert|update)/);
  assert.doesNotMatch(ui, /from\('pilotage_invoices'\)\.(insert|update)/);
  assert.doesNotMatch(fn, /pilotage_receipts|pilotage_invoices/);
});

test('la fonction serveur vérifie que le dossier MyUnisoft demandé est accessible avant de lire ses écritures', () => {
  const fn = read('../supabase/functions/process-myunisoft/index.ts');
  assert.match(fn, /const societyCheck = await fetch\(`\$\{API_BASE\}\/society`/);
  assert.match(fn, /allowedSocieties\.some/);
  assert.match(fn, /Ce dossier MyUnisoft ne fait pas partie des dossiers accessibles/);
});
