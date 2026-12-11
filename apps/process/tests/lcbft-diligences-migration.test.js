import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../supabase/migrations/20261124_pilotage_lcbft_diligences.sql', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/lcbft/DiligencesPanel.jsx', import.meta.url), 'utf8');
const root = readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');

test('diligences are scoped to an LCB-FT case and client portfolio', () => {
  assert.match(sql, /case_id uuid not null references public\.lcbft_cases/);
  assert.match(sql, /portefeuille_id=public\.pilotage_my_portefeuille\(\)/);
  assert.match(sql, /c\.client_id=lcbft_diligences\.client_id/);
  assert.match(sql, /document_id is null or exists/);
});

test('diligences have controlled statuses and immutable audit history', () => {
  assert.match(sql, /'planned','in_progress','completed','not_applicable'/);
  assert.match(sql, /create table if not exists public\.lcbft_diligence_history/);
  assert.match(sql, /after insert or update on public\.lcbft_diligences/);
  assert.match(sql, /revoke update,delete on public\.lcbft_diligence_history/);
});

test('Diligences module is reachable from the LCB-FT case summary', () => {
  assert.match(root, /view==='diligences'/);
  assert.match(root, /setView\('diligences'\)/);
  assert.match(page, /Plan de diligences/);
  assert.match(page, /Historique des diligences/);
});

test('Diligences use a compact list-first view with an explicit create action', () => {
  const css = readFileSync(new URL('../src/lcbft/lcbft.css', import.meta.url), 'utf8');
  assert.match(page, /Nouvelle diligence/);
  assert.match(page, /\{showForm&&<form className="dl-form"/);
  assert.match(page, /dl-hero/);
  assert.match(css, /\.dl-hero/);
});
