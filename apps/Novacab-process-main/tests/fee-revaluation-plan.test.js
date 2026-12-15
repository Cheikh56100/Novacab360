import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const finance = readFileSync(new URL('../src/FinanceCockpit.jsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20270101_process_fee_revaluation_plan.sql', import.meta.url), 'utf8');
const release = readFileSync(new URL('../EVOLUTION-0.6.103-PLAN-ANNUEL-REVALORISATION.md', import.meta.url), 'utf8');

test('le cockpit présente le plan annuel avec les taux, la date d’effet et les clients sélectionnés', () => {
  assert.match(finance, /AnnualFeeRevaluationPlan/);
  assert.match(finance, /value="5"/);
  assert.match(finance, /value="10"/);
  assert.match(finance, /value="15"/);
  assert.match(finance, /effectiveDate/);
});

test('une proposition attend validation et ne modifie pas immédiatement les honoraires', () => {
  assert.match(finance, /status:'a_valider'/);
  assert.match(finance, /process_fee_revaluation_plans/);
  assert.match(finance, /status==='validee'/);
  assert.match(finance, /process_apply_fee_revaluation/);
  assert.match(migration, /status text not null default 'a_valider'/);
  assert.match(migration, /Seule une proposition validée peut être appliquée/);
});

test('l’application vérifie la date et le snapshot puis historise via le profil client', () => {
  assert.match(migration, /v_plan\.effective_date > current_date/);
  assert.match(migration, /coalesce\(v_profile\.honoraires,'\{\}'::jsonb\) is distinct from v_plan\.current_honoraires/);
  assert.match(migration, /update public\.pilotage_client_profiles/);
  assert.match(migration, /public\.process_is_admin\(v_plan\.portefeuille_id\)/);
});

test('la migration documente une politique RLS direction et la procédure de mise en place', () => {
  assert.match(migration, /enable row level security/);
  assert.match(migration, /process_is_admin\(portefeuille_id\)/);
  assert.match(release, /20270101_process_fee_revaluation_plan\.sql/);
});
