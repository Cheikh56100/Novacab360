import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calculateInitialClientBudget } from '../src/clients/clientBudgetCalculations.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Compta applique le taux facturé explicite indépendamment du régime déclaratif', () => {
  const result = calculateInitialClientBudget({ accountingHt: 100, vatRegime: 'CA3', vatBillingRate: '10' });
  assert.equal(result.annualTotalHt, 1200);
  assert.equal(result.annualTotalTtc, 1320);
});

test('Compta conserve la compatibilité historique lorsque le taux facturé est absent', () => {
  const franchise = calculateInitialClientBudget({ accountingHt: 100, vatRegime: 'Franchise en base' });
  const ca3 = calculateInitialClientBudget({ accountingHt: 100, vatRegime: 'CA3' });
  assert.equal(franchise.annualTotalTtc, 1200);
  assert.equal(ca3.annualTotalTtc, 1440);
});

test('l’écran de création Compta reprend les champs TVA du référentiel Process', async () => {
  const page = await read('../src/clients/ClientCreationPage.jsx');
  const api = await read('../src/clients/clientCreationApi.js');
  const repository = await read('../../../packages/clients/src/clientCreationRepository.js');
  const mapping = await read('../../../packages/clients/src/clientProspects.js');
  assert.match(page, /Régime déclaratif TVA/);
  assert.match(page, /Taux de TVA facturé/);
  assert.match(api, /createClientCreationRepository/);
  assert.match(mapping, /vat_billing_rate: data\.vatBillingRate/);
  assert.match(mapping, /vat_periodicity: data\.vatPeriodicity/);
  assert.match(repository, /pilotage_sync_initial_client_budget/);
});
