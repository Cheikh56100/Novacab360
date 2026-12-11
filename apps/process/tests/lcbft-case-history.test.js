import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/lcbft/CaseHistoryPanel.jsx', import.meta.url), 'utf8');
const root = readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');
const knowledgeSql = readFileSync(new URL('../supabase/migrations/20261126_pilotage_lcbft_knowledge_history.sql', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/lcbft/lcbft.css', import.meta.url), 'utf8');

test('historique central : agrège les journaux des six rubriques du dossier', () => {
  for (const table of [
    'lcbft_case_events', 'lcbft_questionnaire_events', 'lcbft_risk_assessments',
    'lcbft_knowledge_snapshots', 'lcbft_knowledge_verifications', 'lcbft_knowledge_history',
    'lcbft_diligence_history', 'lcbft_sensitive_operation_history'
  ]) assert.match(page, new RegExp(table));
  assert.match(page, /merged\.sort/);
});

test('historique central : lecture seule, recherche, filtres et détails repliables', () => {
  assert.match(page, /setQuery/);
  assert.match(page, /setFilter/);
  assert.match(page, /setExpanded/);
  assert.match(page, /aucune donnée historique n’est modifiée ici/i);
});

test('historique central : ne reproduit pas les faits détaillés des opérations sensibles', () => {
  assert.match(page, /ne reproduit pas les faits détaillés ni les notes d'analyse/);
  assert.doesNotMatch(page, /snapshot: \{[^}]*description:/s);
  assert.doesNotMatch(page, /snapshot: \{[^}]*analysis:/s);
});

test('historique du dossier accessible depuis le parcours LCB-FT et vue stylée', () => {
  assert.match(root, /view==='history'/);
  assert.match(root, /setView\('history'\)/);
  assert.match(page, /ch-hero/);
  assert.match(css, /\.ch-hero/);
  assert.match(css, /\.ch-timeline/);
});

test('les modifications de la fiche connaissance client sont historisées de façon append-only et cloisonnée', () => {
  assert.match(knowledgeSql, /create table if not exists public\.lcbft_knowledge_history/);
  assert.match(knowledgeSql, /after insert or update on public\.lcbft_client_knowledge/);
  assert.match(knowledgeSql, /revoke all on public\.lcbft_knowledge_history from anon, authenticated/);
  assert.match(knowledgeSql, /portefeuille_id = public\.pilotage_my_portefeuille\(\)/);
});
