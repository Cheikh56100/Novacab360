import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const settings=fs.readFileSync(new URL('../src/SettingsPage.jsx',import.meta.url),'utf8');
test('Novacab Process impose le mode clair et supprime le bouton de thème',()=>{
  assert.match(app,/dataset\.theme = 'light'/);
  assert.match(app,/className="app-shell theme-light" data-theme="light"/);
  assert.doesNotMatch(app,/className="theme-toggle"/);
  assert.doesNotMatch(app,/darkThemeCss/);
  assert.match(app,/removeItem\('novacab-process-theme'\)/);
});
test('les préférences ne proposent plus de mode sombre',()=>{
  assert.doesNotMatch(settings,/Mode sombre|<strong>Sombre<\/strong>/);
  assert.match(settings,/interface claire unique/);
});
