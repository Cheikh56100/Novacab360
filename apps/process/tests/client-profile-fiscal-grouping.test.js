import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = readFileSync(resolve(process.cwd(), 'src/clients/ClientProfilePage.jsx'), 'utf8');

test('les paramètres déclaratifs sont regroupés dans Situation fiscale', () => {
  assert.equal((source.match(/title="Situation fiscale"/g) || []).length, 1);
  assert.equal((source.match(/title="Paramètres déclaratifs et clôture"/g) || []).length, 0);
  for (const field of ['vat_regime', 'vat_billing_rate', 'vat_periodicity', 'vat_due_day', 'accounting_regime', 'fiscal_year_start', 'fiscal_year_end']) {
    assert.ok(source.includes(`profile.legal.${field}`), `champ conservé : ${field}`);
  }
});

test('le secteur d’activité n’est affiché qu’une seule fois dans la fiche', () => {
  assert.equal((source.match(/\['sector','Secteur d’activité'\]/g) || []).length, 1);
});
