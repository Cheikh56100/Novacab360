import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../supabase/migrations/20261123_pilotage_lcbft_vigilance.sql', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');

test('vigilance : décisions versionnées, cloisonnées et append-only', () => {
  assert.match(sql, /create table if not exists public\.lcbft_vigilance_assessments/);
  assert.match(sql, /unique\(case_id, version_number\)/);
  assert.match(sql, /vigilance_level in \('simplified','standard','enhanced','undetermined'\)/);
  assert.match(sql, /public\.pilotage_my_portefeuille\(\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke update, delete on public\.lcbft_vigilance_assessments from authenticated/);
  assert.match(sql, /create or replace function public\.lcbft_vigilance_save/);
  assert.match(sql, /grant execute on function public\.lcbft_vigilance_save/);
});

test('interface : le parcours autonome de vigilance est retiré', () => {
  assert.doesNotMatch(page, /setView\('vigilance'\)/);
  assert.doesNotMatch(page, /VigilancePanel/);
});
