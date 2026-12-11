import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

test('MyUnisoft est intégré uniquement dans Novacab Process avec une fonction serveur dédiée', () => {
  const ui = read('src/integrations/ApiIntegrationsPage.jsx');
  const fn = read('supabase/functions/process-myunisoft/index.ts');
  assert.match(ui, /process-myunisoft/);
  assert.match(ui, /Novacab Compta/);
  assert.match(fn, /api\.myunisoft\.fr\/api\/v1/);
  assert.match(fn, /key\/info\?mode=extended/);
  assert.match(fn, /entries\?type=e/);
});

test('les secrets MyUnisoft ne sont pas lisibles par authenticated et sont chiffrés côté serveur', () => {
  const migration = read('supabase/migrations/20270120_process_myunisoft_connector.sql');
  const fn = read('supabase/functions/process-myunisoft/index.ts');
  assert.match(migration, /revoke all on public\.process_myunisoft_connections from anon, authenticated/i);
  assert.match(fn, /AES-GCM/);
  assert.match(fn, /MYUNISOFT_ENCRYPTION_KEY/);
  assert.doesNotMatch(read('src/integrations/ApiIntegrationsPage.jsx'), /localStorage|sessionStorage/);
});

test('la prévisualisation est non destructive et ne crée pas encore de règlements', () => {
  const fn = read('supabase/functions/process-myunisoft/index.ts');
  assert.match(fn, /entries_preview/);
  assert.match(fn, /aucune donnée métier Novacab modifiée/i);
  assert.doesNotMatch(fn, /pilotage_receipts/);
  assert.doesNotMatch(fn, /pilotage_invoices/);
});
