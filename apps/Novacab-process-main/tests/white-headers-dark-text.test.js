import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(resolve(here, p), 'utf8');
const main = read('../src/main.jsx');
const styles = read('../src/styles.css');
const theme = read('../../../packages/ui/src/novacab-light-theme.css');

test('les KPI du portefeuille sont des cartes blanches sans variante colorée', () => {
  assert.match(main, /<button className="overview-kpi" onClick=/);
  assert.doesNotMatch(main, /overview-kpi primary/);
  assert.doesNotMatch(styles, /\.overview-kpi\.primary/);
});

test('Pilotage & Performance, Planning, Administration et Missions utilisent l’en-tête de page de Compta', () => {
  assert.match(read('../src/strategic/PilotagePerformancePage.jsx'), /className="page-heading pp-hero"><div><div className="eyebrow">/);
  assert.match(read('../src/PlanningPage.jsx'), /className="page-heading planning-hero"/);
  assert.match(read('../src/AdministrationPage.jsx'), /className="page-heading admin-hero"/);
  assert.match(read('../src/missions/MissionsPage.jsx'), /className="page-heading ms-head"/);
  assert.doesNotMatch(read('../src/strategic/pilotage-performance.css'), /\.pp-hero\{[^}]*background/);
});

test('seul le bandeau Budget (présent dans Compta) reste un bandeau dégradé', () => {
  for (const cls of ['planning-hero', 'admin-hero', 'dl-hero', 'ch-hero', 'so-hero', 'cd-hero']) assert.ok(!theme.includes(`.${cls}`), `${cls} encore dans le bandeau sombre partagé`);
  assert.match(theme, /\.budget-hero\{[^}]*gradient/);
});
