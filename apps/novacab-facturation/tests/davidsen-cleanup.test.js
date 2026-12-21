import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const billing = fs.readFileSync(path.join(root, 'src/billing/BillingPage.jsx'), 'utf8');
const migrationDir = path.resolve(root, '../../supabase/migrations');
const migrations = fs.readdirSync(migrationDir).filter(name => name.includes('davidsen_test_cleanup'));

test('aucune commande de suppression temporaire DAVIDSEN ne reste exposée dans la facturation', () => {
  assert.doesNotMatch(billing, /cleanupDavidsenTestInvoices/);
  assert.doesNotMatch(billing, /pilotage_delete_davidsen_test_invoices/);
  assert.doesNotMatch(billing, /Supprimer les factures test DAVIDSEN/);
});

test('les statuts proposés respectent les transitions autorisées pour une facture envoyée', () => {
  assert.match(billing, /r\.status==='sent'\?\[\['sent','Envoyée'\],\['partially_paid','Partiellement payée'\]/);
});
