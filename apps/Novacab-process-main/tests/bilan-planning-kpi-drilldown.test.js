import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/bilans/bilans.css', import.meta.url), 'utf8');

test('les cinq KPI du planning sont cliquables et ouvrent leur filtre correspondant', () => {
  for (const status of ['all', 'has-date', 'unplanned', 'done', 'overdue']) {
    assert.ok(page.includes(`openPlanningKpi('${status}')`), `KPI absent pour ${status}`);
  }
  assert.match(page, /bilans-planning-kpis"><button/);
  assert.match(page, /setTab\('planning'\)/);
});

test('le drill-down des KPI réinitialise les filtres secondaires', () => {
  const handler = page.slice(page.indexOf('const openPlanningKpi='), page.indexOf('const nav='));
  for (const setter of ['setPlanningSearch', 'setPlanningCollaborator', 'setPlanningCdm', 'setPlanningBudget', 'setPlanningSort']) {
    assert.ok(handler.includes(setter), `Réinitialisation manquante : ${setter}`);
  }
});

test('le statut dates fixées correspond à toute date prévisionnelle et les boutons sont accessibles', () => {
  assert.match(page, /planningStatus==='has-date'&&Boolean\(item\.planned\)/);
  assert.match(page, /aria-pressed=\{planningStatus===/);
  assert.match(css, /bilans-planning-kpis>button:focus-visible/);
  assert.match(css, /bilans-planning-kpis>button\[aria-pressed="true"\]/);
});
