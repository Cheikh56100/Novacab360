import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration = fs.readFileSync(new URL('../supabase/migrations/20270206_pilotage_fe_platform_history.sql', import.meta.url), 'utf8');
const api = fs.readFileSync(new URL('../src/administration/administrationApi.js', import.meta.url), 'utf8');
const ui = fs.readFileSync(new URL('../src/administration/AdministrationHubPage.jsx', import.meta.url), 'utf8');

test('historique FE : journal append-only déclenché par les changements de plateformes', () => {
  assert.match(migration, /create table if not exists public\.pilotage_fe_platform_history/i);
  assert.match(migration, /after insert or update of pa_platforms, pa_name, pa_chosen_by_client/i);
  assert.match(migration, /old\.pa_platforms is distinct from new\.pa_platforms/i);
  assert.match(migration, /event_type.*'baseline'.*'changed'/s);
  assert.match(migration, /revoke insert, update, delete on public\.pilotage_fe_platform_history from anon, authenticated/i);
  assert.match(migration, /public\.is_super_admin\(\)/);
});

test('historique FE : consultation API et chronologie dans le détail du suivi', () => {
  assert.match(api, /export async function listFePlatformHistory/);
  assert.match(api, /from\('pilotage_fe_platform_history'\)/);
  assert.match(ui, /Historique des plateformes électroniques/);
  assert.match(ui, /Les choix antérieurs ne sont pas reconstitués/);
  assert.match(ui, /loadPlatformHistory\(r\)/);
});
