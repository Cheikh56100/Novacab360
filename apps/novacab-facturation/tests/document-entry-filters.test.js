import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('devis et factures utilisent les listes de missions et de périodes', async () => {
  const source = await readFile(new URL('../src/billing/BillingPage.jsx', import.meta.url), 'utf8');
  assert.match(source, /<span>Rubrique \/ famille<\/span><select/);
  assert.match(source, /<span>Période facturée<\/span><select/);
  assert.match(source, /MISSION_FAMILIES\.map/);
  assert.match(source, /monthPeriodOptions\.map/);
  assert.doesNotMatch(source, /<span>Rubrique \/ famille<\/span><input/);
  assert.doesNotMatch(source, /<span>Période facturée<\/span><input/);
});

test('les filtres de listes couvrent client, mission, dates, statut et recherche', async () => {
  const source = await readFile(new URL('../src/billing/BillingPage.jsx', import.meta.url), 'utf8');
  for (const token of ['invoiceClientFilter','invoiceMissionFilter','invoiceDateFrom','invoiceDateTo','invoiceStatusFilter','invoiceSearch']) {
    assert.ok(source.includes(token), `filtre manquant : ${token}`);
  }
  assert.match(source, /visibleQuotes=useMemo/);
  assert.match(source, /visibleInvoices=useMemo/);
});
