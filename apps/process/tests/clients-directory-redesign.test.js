import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync('src/main.jsx', 'utf8');
const css = fs.readFileSync('src/styles.css', 'utf8');
test('Clients Novacab : tableau portefeuille et filtres par statut', () => {
  assert.match(app, /client-portfolio-table/);
  assert.match(app, /Dossiers actifs/);
  assert.match(app, /Dossiers inactifs/);
  assert.match(app, /Dossiers transférés/);
  assert.match(app, /Dossiers archivés/);
  assert.match(app, /client\.chefMissionName \|\| client\.expertName/);
  assert.doesNotMatch(app, /chefMissionName \|\| client\.directeurMissionName/);
  assert.match(app, /responsableName \|\| client\.collaborateurAssistantName/);
  assert.match(app, /onSelect\(client\.id\)/);
  assert.match(css, /\.client-portfolio-table/);
  assert.match(app, /<th>Logiciel comptable<\/th>/);
  assert.match(app, /client\.logiciel/);
});
