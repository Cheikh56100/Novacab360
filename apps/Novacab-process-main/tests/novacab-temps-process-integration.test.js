import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(path, 'utf8');

test('Process lit NOVACAB Temps et non le référentiel parallèle pour la rentabilité', () => {
  const component = read('src/strategic/CollaboratorProfitabilityPanel.jsx');
  assert.match(component, /from\('novacab_time_entries'\)/);
  assert.match(component, /from\('novacab_time_week_validations'\)/);
  assert.match(component, /toValidatedProfitabilityEntries/);
  assert.doesNotMatch(component, /from\('process_client_time_entries'\)/);
  assert.match(component, /annual_productive_hours/);
  assert.match(component, /buildClientProfitability/);
});

test('la migration accorde uniquement la lecture des temps aux responsables habilités', () => {
  const sql = read('supabase/migrations/20261219013140_process_novacab_temps_profitability_read.sql');
  assert.match(sql, /for select to authenticated/i);
  assert.match(sql, /process_can_manage_collaborator_costs\(portefeuille_id\)/);
  assert.doesNotMatch(sql, /for insert|for update|for delete/i);
});

test('les budgets horaires sont distincts des budgets financiers et protégés par RLS', () => {
  const sql = read('../../supabase/migrations/20261219013952_process_time_budgets.sql');
  const component = read('src/strategic/CollaboratorProfitabilityPanel.jsx');
  assert.match(sql, /create table if not exists public\.process_time_budgets/i);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /process_is_admin\(portefeuille_id\)/i);
  assert.match(sql, /pilotage_can_access_client_id\(portefeuille_id,\s*client_id\)/i);
  assert.match(sql, /mission_task_id uuid null references public\.novacab_mission_tasks/i);
  assert.match(component, /from\('process_time_budgets'\)/);
  const calculations = read('src/strategic/timeUtilization.js');
  assert.match(calculations, /Seuil.*atteint/);
  assert.match(calculations, /Dépassement/);
  assert.match(component, /budget_minutes/);
});
