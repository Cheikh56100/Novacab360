import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../src/PlanningPage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
test('Planning KPI are accessible interactive buttons with drilldown filters', () => {
  assert.ok(source.includes('function PlanningStat') && source.includes('<button type="button" className={`stat-card stat-card-clickable planning-stat-button'));
  for (const filter of ['active','overdue','soon','done']) assert.ok(source.includes(`onClick={()=>chooseStatFilter('${filter}')}`));
  assert.ok(source.includes('matchesStat'));
  assert.ok(source.includes('const clearStatFilter'));
  assert.ok(source.includes('aria-pressed={selected}'));
  assert.ok(css.includes('planning-stat-button:focus-visible'));
  assert.ok(css.includes('planning-stat-button.is-selected'));
});
