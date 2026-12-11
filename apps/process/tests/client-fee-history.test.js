import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261231_pilotage_client_fee_history.sql'), 'utf8');
const cockpit = fs.readFileSync(path.join(root, 'src/FinanceCockpit.jsx'), 'utf8');
const profile = fs.readFileSync(path.join(root, 'src/clients/ClientProfilePage.jsx'), 'utf8');

test('l’historique des honoraires conserve les instantanés et leurs dates d’effet', () => {
  assert.match(migration, /create table if not exists public\.pilotage_client_fee_history/i);
  assert.match(migration, /after insert or update on public\.pilotage_client_profiles/i);
  assert.match(migration, /jsonb_build_object[\s\S]*?is not distinct from jsonb_build_object/i);
  assert.match(migration, /effective_day := coalesce\(effective_day, current_date\)/i);
});

test('le cockpit financier compare les honoraires historisés par exercice', () => {
  assert.match(cockpit, /FeeHistoryComparison/);
  assert.match(cockpit, /Écart vs exercice précédent/);
  assert.match(cockpit, /Évolution/);
  assert.match(cockpit, /pilotage_client_fee_history/);
});

test('l’historique des tarifs reste conservé mais n’est plus affiché dans Finances', () => {
  assert.match(profile, /pilotage_client_fee_history/);
  assert.match(profile, /function FeeHistorySection/);
  const financeRender = profile.match(/\{tab==='finance'&&[^\n]*/)?.[0] || '';
  assert.doesNotMatch(financeRender, /FeeHistorySection/);
});
