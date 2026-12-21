import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/billing/CollectionsPage.jsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../../../supabase/migrations/20261219100000_novacab_facturation_collection_accounts.sql', import.meta.url), 'utf8');

test('encaissement guidé : facture, montant, mode et compte destinataire', () => {
  for (const fragment of [
    'Facture à encaisser', 'Montant encaissé (€)', 'Type de règlement',
    'Banque destinataire', 'Caisse destinataire', 'pilotage_register_receipt_with_account',
    'p_bank_account_id:account?.id||null', 'pilotage_collection_accounts'
  ]) assert.ok(page.includes(fragment), `missing ${fragment}`);
});

test('comptes de règlement isolés par portefeuille et vérifiés côté serveur', () => {
  assert.match(migration, /create table if not exists public\.pilotage_collection_accounts/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /foreign key \(bank_account_id\)/i);
  assert.match(migration, /Sélectionnez le compte bancaire ou la caisse destinataire/);
  assert.match(migration, /v_account\.account_type<>'cash'/);
  assert.match(migration, /v_account\.account_type<>'bank'/);
  assert.match(migration, /pilotage_register_receipt\(/);
});
