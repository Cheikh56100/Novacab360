import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration = fs.readFileSync(new URL('../supabase/migrations/20261207_pilotage_lcbft_declarations_confidentielles.sql', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');
const panel = fs.readFileSync(new URL('../src/lcbft/ConfidentialDeclarationsPanel.jsx', import.meta.url), 'utf8');

test('déclarations de soupçon dans des tables distinctes du registre atypique', () => {
  assert.match(migration, /create table if not exists public\.lcbft_confidential_declarations/);
  assert.match(migration, /create table if not exists public\.lcbft_confidential_declaration_history/);
  assert.doesNotMatch(migration, /lcbft_sensitive_operations/);
});

test('RLS restreint la lecture et les écritures aux rôles habilités actifs', () => {
  assert.match(migration, /enable row level security/);
  assert.match(migration, /array\['expert','associe','admin','super_admin'\]/);
  assert.match(migration, /coalesce\(t\.statut,'actif'\)='actif'/);
  assert.match(migration, /revoke all on public\.lcbft_confidential_declarations from public, anon, authenticated/);
  assert.match(migration, /grant select, insert, update on public\.lcbft_confidential_declarations to authenticated/);
});

test('historique append-only et rattachement du dossier immuable', () => {
  assert.match(migration, /revoke all on public\.lcbft_confidential_declaration_history from public, anon, authenticated/);
  assert.match(migration, /grant select on public\.lcbft_confidential_declaration_history to authenticated/);
  assert.match(migration, /new\.case_id is distinct from old\.case_id/);
  assert.match(migration, /after insert or update/);
});

test('interface confidentielle absente du tableau de bord et des workstreams ordinaires', () => {
  assert.match(page, /canAccessConfidentialDeclarations/);
  assert.match(page, /view==='confidential'/);
  assert.doesNotMatch(page, /dashboardData\.confidential/);
  assert.match(panel, /Référence dans le coffre-fort sécurisé/);
  assert.match(panel, /ne collez pas ici le texte intégral/);
});
