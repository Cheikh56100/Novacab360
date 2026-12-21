import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261206_pilotage_lcbft_diligence_documents.sql', import.meta.url), 'utf8');
const panel = readFileSync(new URL('../src/lcbft/DiligencesPanel.jsx', import.meta.url), 'utf8');
const docs = readFileSync(new URL('../docs/LCBFT-DILIGENCES.md', import.meta.url), 'utf8');
const dashboard = readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');

test('les pièces justificatives disposent d’un cycle de vie contrôlé', () => {
  for (const status of ['not_required', 'expected', 'received', 'verified', 'rejected']) assert.match(migration, new RegExp(status));
  assert.match(migration, /document_status not in \('received','verified'\) or document_id is not null/);
});

test('la validation d’une pièce enregistre automatiquement le contrôleur et la date', () => {
  assert.match(migration, /document_checked_at := now\(\)/);
  assert.match(migration, /document_checked_by_user_id := auth\.uid\(\)/);
  assert.match(migration, /before insert or update on public\.lcbft_diligences/);
});

test('l’interface affiche le suivi des pièces et exige un justificatif reçu ou validé', () => {
  assert.match(panel, /Statut de la pièce/);
  assert.match(panel, /required=\{\['received','verified'\]\.includes\(form\.document_status\)\}/);
  assert.match(panel, /Pièces attendues \/ à régulariser/);
  assert.match(panel, /Pièce :/);
  assert.match(docs, /cycle de vie des pièces/);
});

test('le tableau de bord remonte les pièces attendues ou à régulariser, même si la diligence est terminée', () => {
  assert.match(dashboard, /document_status/);
  assert.match(dashboard, /\['expected','rejected'\]\.includes\(row\.document_status\)/);
  assert.match(dashboard, /pendingDiligenceDocuments/);
});
