import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(file, 'utf8');

test('EBICS n’est plus une passerelle métier séparée : tout se gère dans Administration', () => {
  const app = read('src/main.jsx');
  assert.doesNotMatch(app, /EbicsPage/);
  assert.doesNotMatch(app, /go\('ebics'\)/);
  assert.doesNotMatch(app, /active==='ebics'/);
  const hub = read('src/administration/AdministrationHubPage.jsx');
  assert.match(hub, /import EbicsPage from '\.\.\/procedures\/EbicsPage'/);
  assert.match(hub, /<EbicsPage key=\{bankClient \|\| 'all'\}/);
  assert.match(hub, /Gérer les banques/);
});

test('les procédures générales ne mélangent plus les banques EBICS', () => {
  const page = read('src/procedures/ProceduresPage.jsx');
  assert.match(page, /mode==='ebics'\?p\.category==='ebics':p\.category!=='ebics'/);
  assert.match(page, /mode==='ebics'\?'Gestion EBICS':'Procédures clients'/);
});

test('les deux listes de dossiers appliquent la règle actif ET validé sur au moins une banque', () => {
  const page = read('src/procedures/ProceduresPage.jsx');
  assert.match(page, /p\.ebics_is_active!==false&&p\.ebics_bank_status==='validated'/);
  assert.match(page, /Dossiers EBICS actifs/);
  assert.match(page, /Dossiers EBICS non actifs/);
  assert.match(page, /ebicsCoveredClients\.map/);
  assert.match(page, /visibleUncoveredClients\.map/);
});
