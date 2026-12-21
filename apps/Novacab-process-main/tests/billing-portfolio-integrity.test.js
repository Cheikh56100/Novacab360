import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migration = readFileSync(fileURLToPath(new URL('../supabase/migrations/20261218160000_pilotage_collection_portfolio_integrity.sql', import.meta.url)), 'utf8');

test('les prévisions ne peuvent référencer une facture d’un autre client ou portefeuille', () => {
  assert.match(migration, /pilotage_collection_forecasts/);
  assert.match(migration, /v_parent_portfolio is distinct from new\.portefeuille_id/);
  assert.match(migration, /v_parent_client is distinct from new\.client_id/);
});

test('les affectations de règlements vérifient le portefeuille du règlement et de la facture', () => {
  assert.match(migration, /pilotage_receipt_allocations/);
  assert.match(migration, /Le règlement affecté doit appartenir au même portefeuille/);
  assert.match(migration, /La facture affectée doit appartenir au même client et portefeuille/);
});

test('les mouvements bancaires et rapprochements contrôlent les portefeuilles parents', () => {
  assert.match(migration, /pilotage_bank_transactions/);
  assert.match(migration, /Le mouvement bancaire doit appartenir au même portefeuille que son import/);
  assert.match(migration, /pilotage_bank_matches/);
  assert.match(migration, /La facture rapprochée doit appartenir au même portefeuille/);
  assert.match(migration, /Le règlement et la facture rapprochés doivent concerner le même client/);
});
