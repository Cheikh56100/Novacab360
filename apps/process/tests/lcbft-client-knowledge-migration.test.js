import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../supabase/migrations/20261122_pilotage_lcbft_client_knowledge.sql', import.meta.url), 'utf8');

test('connaissance client : tables dédiées, cloisonnement portefeuille et journal des vérifications', () => {
  assert.match(sql, /create table if not exists public\.lcbft_client_knowledge/);
  assert.match(sql, /create table if not exists public\.lcbft_knowledge_verifications/);
  assert.match(sql, /next_review_at date/);
  assert.doesNotMatch(sql, /unique\(portefeuille_id, client_id\)/);
  assert.match(sql, /verified_by_user_id uuid not null default auth\.uid\(\)/);
  assert.match(sql, /document_id uuid references public\.pilotage_client_documents/);
  assert.match(sql, /public\.pilotage_my_portefeuille\(\)/);
  assert.match(sql, /enable row level security/);
});

test('instantanés append-only et rattachables aux évaluations de risques', () => {
  assert.match(sql, /create table if not exists public\.lcbft_knowledge_snapshots/);
  assert.match(sql, /revoke update, delete on public\.lcbft_knowledge_snapshots from authenticated/);
  assert.match(sql, /alter table public\.lcbft_risk_assessments add column if not exists knowledge_snapshot_id uuid references public\.lcbft_knowledge_snapshots/);
});
