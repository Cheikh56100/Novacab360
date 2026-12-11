import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration = fs.readFileSync(
  'supabase/migrations/20270112_pilotage_ldm_active_membership_guard.sql',
  'utf8'
);

test('les fonctions LDM ne résolvent le portefeuille que depuis une fiche team active', () => {
  const fn = migration.match(/create or replace function public\.pilotage_my_portefeuille\(\)[\s\S]*?\$\$;/i)?.[0] || '';
  assert.match(fn, /t\.auth_user_id\s*=\s*auth\.uid\(\)/i);
  assert.match(fn, /lower\(coalesce\(t\.statut,\s*'actif'\)\)\s*=\s*'actif'/i);
});

test('les rôles LDM sont également lus uniquement depuis une fiche team active', () => {
  const fn = migration.match(/create or replace function public\.pilotage_my_roles\(\)[\s\S]*?\$\$;/i)?.[0] || '';
  assert.match(fn, /t\.auth_user_id\s*=\s*auth\.uid\(\)/i);
  assert.match(fn, /lower\(coalesce\(t\.statut,\s*'actif'\)\)\s*=\s*'actif'/i);
  assert.match(fn, /jsonb_array_elements_text/i);
});

test('le correctif conserve les fonctions et droits SQL sans suppression de données ou de policies', () => {
  assert.match(migration, /security definer/i);
  assert.match(migration, /set search_path\s*=\s*public,\s*pg_temp/i);
  assert.match(migration, /revoke all on function public\.pilotage_my_portefeuille\(\) from public, anon/i);
  assert.match(migration, /grant execute on function public\.pilotage_my_portefeuille\(\) to authenticated/i);
  assert.doesNotMatch(migration, /\bdrop\s+(table|policy|function)\b/i);
});
