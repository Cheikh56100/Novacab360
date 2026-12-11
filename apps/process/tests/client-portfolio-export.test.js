import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const helper = fs.readFileSync(new URL('../../../packages/clients/src/clientPortfolioExport.js', import.meta.url), 'utf8');
test('le registre propose un export complet des fiches clients et récupère les profils détaillés', () => {
  assert.match(main, /Exporter les fiches clients/);
  assert.match(main, /pilotage_client_profiles['"]\)\.select\('\*'\)/);
  assert.match(main, /downloadClientPortfolioXlsx\(/);
  assert.match(helper, /SIREN/);
  assert.match(helper, /Forme juridique/);
  for (const label of ['Collaborateur', 'Chef de mission (CDM)', 'Expert-comptable', 'Code APE / NAF', 'Activité correspondant au code NAF']) assert.ok(helper.includes(label), label);
  assert.match(helper, /client\.responsableName/);
  assert.match(helper, /client\.chefMissionName/);
  assert.match(helper, /client\.expertName/);
  assert.match(helper, /activity\.naf_label/);
  assert.match(helper, /IDENTITÉ DES CLIENTS/);
  assert.match(helper, /CONTACTS & DIRIGEANTS/);
  assert.match(helper, /Date de nomination/);
  assert.match(helper, /Date de création/);
  assert.match(helper, /shareholders.*beneficial_owners/);
  assert.match(helper, /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/);
  assert.match(helper, /Capital social/);
  assert.match(helper, /Service \/ département/);
  assert.doesNotMatch(helper, /styles\.xml|s=\"\$\{style\}\"/);
  assert.match(helper, /inlineStr/);
  assert.match(helper, /u0000/);
  assert.match(helper, /autoFilter/);
  assert.match(helper, /extraction-clients-.*xlsx/);
});

test('l’export Excel indique le statut réel du dossier et donne priorité à l’archivage', () => {
  assert.match(helper, /Statut du dossier/);
  assert.match(helper, /clientStatusLabel\(client\)/);
  assert.match(helper, /client\.archiveDossier/);
  assert.match(helper, /'Archivé'/);
  assert.match(helper, /'Inactif'/);
  assert.match(helper, /'Actif'/);
});
