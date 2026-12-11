import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(resolve(root, 'src/clients/ClientProfilePage.jsx'), 'utf8');
test('fiche client : banques EBICS, comptes et procédures sont éditables', () => {
  for (const text of ['Banques & procédures EBICS','Ajouter une banque','Étape EBICS / activité EBICS','Statut banque','Comptes bancaires','Procédures (','Ouverture EBICS','Renouvellement certificat','Personnalisée']) assert.ok(page.includes(text), `missing ${text}`);
});
test('fiche client : les banques EBICS sont enregistrées dans le référentiel client lu par Process', () => {
  assert.match(page, /administration:\{\.\.\.currentAdministration,tools:\{\.\.\.currentTools,ebicsBanks\}\}/);
  assert.match(page, /administration\?\.tools\?\.ebicsBanks/);
  assert.match(page, /rpc\('novacab_sync_client_profile'/);
  assert.match(page, /p_client_data_patch:clientDataPatch/);
  assert.match(page, /p_expected_version:Number\(clientRow\.sync_version/);
  assert.match(page, /select\('id,data,sync_version'\)/);
  assert.doesNotMatch(page, /select\('id,data,administration'\)/);
});
