import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/bilans/bilans.css', import.meta.url), 'utf8');

test('les cinq KPI du planning sont accessibles et ouvrent un filtre dédié', () => {
  for (const status of ['all', 'has-date', 'unplanned', 'done', 'overdue']) {
    assert.ok(page.includes(`openPlanningKpi('${status}')`), `missing KPI drilldown ${status}`);
    assert.ok(page.includes(`planningStatus==='${status}'`), `missing selected state ${status}`);
  }
  assert.equal((page.match(/className="bilans-planning-kpis"/g) || []).length, 1);
  assert.ok(page.includes('aria-pressed={planningStatus==='));
});

test('le KPI dates fixées inclut toutes les dates, même terminées ou dépassées', () => {
  assert.ok(page.includes("(planningStatus==='has-date'&&Boolean(item.planned))"));
  assert.ok(page.includes('<option value="has-date">Dates prévisionnelles fixées</option>'));
});

test('un drill-down réinitialise les filtres secondaires et ouvre le planning', () => {
  const helper = page.slice(page.indexOf('const openPlanningKpi='), page.indexOf('const nav='));
  for (const token of ['setPlanningSearch(\'\')', "setPlanningCollaborator('all')", "setPlanningCdm('all')", "setPlanningBudget('all')", "setPlanningSort('date-asc')", "setTab('planning')"]) {
    assert.ok(helper.includes(token), `missing reset/navigation ${token}`);
  }
});

test('les KPI sont des boutons avec état actif, survol et focus clavier', () => {
  assert.ok(css.includes('.bilans-planning-kpis>button:hover'));
  assert.ok(css.includes('.bilans-planning-kpis>button:focus-visible'));
  assert.ok(css.includes('.bilans-planning-kpis>button[aria-pressed="true"]'));
});
