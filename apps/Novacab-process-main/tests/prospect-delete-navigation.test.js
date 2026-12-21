import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
test('suppression prospect : bouton confirmé, bloqué uniquement pour les dossiers créés', () => {
  const page = read('../src/clients/ClientCreationPage.jsx');
  assert.match(page, /api\.deleteProspect\(r\.id\)/);
  assert.match(page, /window\.confirm\(/);
  assert.match(page, /!r\?\.id \|\| r\.convertedClientId/);
  const api = read('../src/clients/clientCreationApi.js');
  const repository = read('../../../packages/clients/src/clientCreationRepository.js');
  assert.match(api, /createClientCreationRepository/);
  assert.match(repository, /pilotage_delete_prospect/);
});
test('les passerelles « Création de clients » et « Administration » sont distinctes ; les lettres se gèrent dans Administration', () => {
  const main = read('../src/main.jsx');
  assert.match(main, /active==='prospects'&&<ClientCreationPage/);
  assert.match(main, /active==='admin-hub'&&<AdministrationHubPage/);
  assert.doesNotMatch(main, /active==='letters'/);
  assert.doesNotMatch(main, /LettersPage[^E]*initialSection/);
});
test('migration : qualification de lp.id et suppression limitée aux prospects non convertis', () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261221113228_novacab_reintegrate_prospect_creation_20261221_fix_privileges.sql', import.meta.url), 'utf8');
  assert.match(sql, /where lp\.id = p_prospect_id/);
  assert.match(sql, /converted_client_id is not null/);
  assert.match(sql, /opening_status = 'pending'/);
  assert.match(sql, /delete from public\.ldm_prospects lp/);
  assert.doesNotMatch(sql, /delete from public\.clients/i);
});
