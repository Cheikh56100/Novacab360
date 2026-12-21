import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('le tableau de bord ne demande pas invoice_id à pilotage_receipts', async () => {
  const source = await readFile(new URL('../src/billing/DashboardPage.jsx', import.meta.url), 'utf8');
  assert.match(source, /from\('pilotage_receipts'\)\.select\('id,client_id,receipt_date,amount,payment_method,payer_label'\)/);
  assert.doesNotMatch(source, /from\('pilotage_receipts'\)\.select\([^)]*invoice_id/);
});

