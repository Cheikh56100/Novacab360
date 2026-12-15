import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('la passerelle générique Procédures clients est retirée de la navigation et du routage principal', () => {
  const app = read('src/main.jsx');
  assert.doesNotMatch(app, /title: 'Procédures clients'/);
  assert.doesNotMatch(app, /<span>Procédures clients<\/span>/);
  assert.doesNotMatch(app, /active==='procedures'&&<ProceduresPage/);
  assert.match(app, /active === 'procedures'\) setActive\('overview'\)/);
});

test('les fonctions EBICS et les rapports conservent le moteur et les données historiques', () => {
  const admin = read('src/administration/AdministrationHubPage.jsx');
  const ebics = read('src/procedures/EbicsPage.jsx');
  const reports = read('src/procedures/ReportsPage.jsx');
  assert.match(admin, /from '\.\.\/procedures\/EbicsPage'/);
  assert.match(ebics, /mode="ebics"/);
  assert.match(reports, /from\('pilotage_procedures'\)/);
});
