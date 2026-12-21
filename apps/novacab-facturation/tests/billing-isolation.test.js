import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = async relative => readFile(path.join(appRoot, relative), 'utf8');

test('Facturation ne dépend plus des sources applicatives Process ou Compta', async () => {
  const files = ['src/App.jsx', 'src/billing/BillingPage.jsx', 'src/billing/CollectionsPage.jsx', 'src/novacabReference.js'];
  for (const file of files) {
    const text = await source(file);
    assert.equal(text.includes('Novacab-process-main') || text.includes('Novacab-compta-main'), false, file);
  }
});

test('Facturation possède son propre client Supabase via le package partagé', async () => {
  const text = await source('src/supabase.js');
  assert.ok(text.includes('@novacab/database'));
  assert.equal(text.toLowerCase().includes('service_role'), false);
});

test('les écrans de facturation et d’encaissement sont locaux à l’application', async () => {
  const app = await source('src/App.jsx');
  assert.ok(app.includes("from './billing/BillingPage.jsx'"));
  assert.ok(app.includes("from './billing/CollectionsPage.jsx'"));
  assert.ok(app.includes('loadFacturationReferenceData'));
});
