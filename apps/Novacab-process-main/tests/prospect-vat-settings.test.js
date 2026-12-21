import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('la fiche client distingue le régime déclaratif, la périodicité et le taux de TVA facturé', async () => {
  const profile = await read('../src/clients/ClientProfilePage.jsx');
  const rules = await read('../src/clients/clientBillingRules.js');
  assert.match(profile, /Régime TVA/);
  assert.match(profile, /Périodicité de déclaration/);
  assert.match(profile, /Taux de TVA facturé/);
  assert.match(profile, /vat_billing_rate/);
  assert.match(rules, /resolveVatBillingRate/);
  assert.match(rules, /vatBillingRate \?\? input\.vat_billing_rate/);
});

test('la migration normalise les anciens régimes et synchronise les paramètres vers le client', async () => {
  const migration = await read('../supabase/migrations/20270125_pilotage_prospect_vat_declarative_settings.sql');
  assert.match(migration, /add column if not exists vat_periodicity text/i);
  assert.match(migration, /add column if not exists vat_due_day smallint/i);
  assert.match(migration, /when lower\(coalesce\(vat_regime,''\)\) like '%simplifi%' then 'CA12'/i);
  assert.match(migration, /when lower\(coalesce\(vat_regime,''\)\) like '%mensuel%'[\s\S]*?then 'CA3'/i);
  assert.match(migration, /'tauxTvaFacture', coalesce\(new\.vat_billing_rate, 20\)/i);
  assert.match(migration, /after insert or update of vat_regime, vat_periodicity, vat_due_day, vat_billing_rate, converted_client_id/i);
});

test('la fiche client permet de modifier le taux facturé sans toucher au régime déclaratif', async () => {
  const profile = await read('../src/clients/ClientProfilePage.jsx');
  assert.match(profile, /Taux de TVA facturé/);
  assert.match(profile, /tauxTvaFacture:Number\(profile\.legal\?\.vat_billing_rate/);
});
