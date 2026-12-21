import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const sql = fs.readFileSync(new URL('../supabase/migrations/20261203_pilotage_encaissements_workflows.sql', import.meta.url), 'utf8');
const billingGuard = fs.readFileSync(new URL('../supabase/migrations/20261204_pilotage_billing_status_guard.sql', import.meta.url), 'utf8');
const collectionsPage = fs.readFileSync(new URL('../src/billing/CollectionsPage.jsx', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('règlement affecté et rapprochement bancaire sont atomiques côté SQL', () => {
  assert.match(sql, /pilotage_apply_receipt_allocation/);
  assert.match(sql, /for update/i);
  assert.match(sql, /paid_amount=v_paid/);
  assert.match(sql, /status=case when v_paid >= v_total/);
  assert.match(sql, /pilotage_confirm_bank_match/);
  assert.match(sql, /status='matched'/);
});

test('RPC vérifie authentification, portefeuille, facture et montant restant', () => {
  assert.match(sql, /Authentification requise/);
  assert.match(sql, /Accès refusé au portefeuille/);
  assert.match(sql, /Le règlement dépasse le solde restant dû/);
  assert.match(sql, /facture.*portefeuille_id.*client_id/is);
});

test('les documents émis ne peuvent pas redevenir brouillons ni être modifiés', () => {
  assert.match(billingGuard, /Un document émis est immuable/);
  assert.match(billingGuard, /new.status='draft' and old.status<>'draft'/);
  assert.match(billingGuard, /Transition de statut non autorisée/);
});

test('interface encaissements propose la saisie, le rapprochement confirmé et les préférences persistées', () => {
  assert.match(collectionsPage, /pilotage_register_receipt/);
  assert.match(collectionsPage, /pilotage_confirm_bank_match/);
  assert.match(collectionsPage, /upsert\(/);
  assert.match(collectionsPage, /Confirmer \{i.invoice_number\}/);
});

test('les anciennes passerelles facturation et encaissements restent masquées, LCB-FT est retiré du catalogue', () => {
  for (const id of ['billing','collections']) {
    const line = main.split('\n').find(x => x.includes(`id: '${id}'`));
    assert.ok(line, `module historique ${id} conservé`);
    assert.match(line, /state: 'Actif'/);
    assert.match(main, new RegExp(`HIDDEN_MODULE_IDS.*'${id}'`));
  }
  assert.doesNotMatch(main, /id: 'lcbft'/);
  assert.match(main, /HIDDEN_MODULE_IDS.*'lcbft'/);
});


test('import bancaire : valide toutes les lignes puis insère en lot avec déduplication SQL', () => {
  assert.match(collectionsPage, /const invalid=normalized\.filter/);
  assert.match(collectionsPage, /upsert\(records,\{onConflict:'portefeuille_id,deduplication_key',ignoreDuplicates:true\}\)/);
  assert.match(collectionsPage, /duplicate_count:dupes/);
});
