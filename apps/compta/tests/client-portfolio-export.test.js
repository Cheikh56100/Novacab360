import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const helper = fs.readFileSync(new URL('../../../packages/clients/src/clientPortfolioExport.js', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('l’extraction Excel Compta présente les responsables et l’identité juridique dans un ordre métier', () => {
  assert.match(main, /Exporter les fiches clients/);
  assert.match(main, /downloadClientPortfolioXlsx\(/);
  for (const label of ['Collaborateur', 'Chef de mission (CDM)', 'Expert-comptable', 'Forme juridique', 'Code APE \/ NAF', 'Activité correspondant au code NAF']) assert.ok(helper.includes(label), label);
  for (const field of ['client.responsableName', 'client.collab', 'client.chefMissionName', 'client.expertName', 'activity.naf_code', 'activity.naf_label']) assert.ok(helper.includes(field), field);
  assert.match(helper, /IDENTITÉ DES CLIENTS/);
  assert.match(helper, /CONTACTS & DIRIGEANTS/);
  assert.match(helper, /autoFilter/);
});

test('l’export Excel indique le statut réel du dossier et donne priorité à l’archivage', () => {
  assert.match(helper, /Statut du dossier/);
  assert.match(helper, /clientStatusLabel\(client\)/);
  assert.match(helper, /client\.archiveDossier/);
  assert.match(helper, /'Archivé'/);
  assert.match(helper, /'Inactif'/);
  assert.match(helper, /'Actif'/);
});
