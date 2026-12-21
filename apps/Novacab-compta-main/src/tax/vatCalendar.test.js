import test from 'node:test';
import assert from 'node:assert/strict';
import {
  vatDeclarationExercise,
  vatDeclarationMonth,
  vatYearScopedLegacyStatus,
  vatDueDate,
  vatCancellationPatch,
} from './vatCalendar.js';

test('une CA3 est rattachée à son mois de période, pas au mois de dépôt', () => {
  const january = {
    type: 'ca3', period_label: 'Janvier 2026',
    date_debut: '2026-01-01', date_fin: '2026-01-31', date_echeance: '2026-02-20',
    workflow_status: 'OK',
  };
  assert.equal(vatDeclarationExercise(january), 2026);
  assert.equal(vatDeclarationMonth(january), 0);
  assert.notEqual(vatDeclarationExercise(january), 2025);
});

test('la TVA de décembre 2025 reste rattachée à 2025 même si elle est exigible en janvier 2026', () => {
  const december = {
    type: 'ca3', period_label: 'Décembre 2025',
    date_echeance: '2026-01-20', workflow_status: 'OK',
  };
  assert.equal(vatDeclarationExercise(december), 2025);
  assert.equal(vatDeclarationMonth(december), 11);
});

test('une CA12 déposée en mai N+1 reste rattachée à son exercice N', () => {
  const ca12 = {
    type: 'ca12', period_label: 'Exercice 2025',
    date_debut: '2025-01-01', date_fin: '2025-12-31', date_echeance: '2026-05-03',
  };
  assert.equal(vatDeclarationExercise(ca12), 2025);
  assert.equal(vatDeclarationMonth(ca12), 4);
  assert.equal(vatDueDate({}, 'CA12', 4, 2025), '2026-05-03');
});

test('les anciens statuts mensuels sans année ne sont pas recopiés sur chaque exercice', () => {
  const legacy = { Janvier: 'OK', Février: 'FAIT' };
  assert.equal(vatYearScopedLegacyStatus(legacy, 2025, 'Janvier', 0), '');
  assert.equal(vatYearScopedLegacyStatus(legacy, 2026, 'Janvier', 0), '');
});

test('les statuts legacy explicitement indexés par année restent isolés', () => {
  const legacy = {
    2025: { Janvier: 'OK', Février: 'OK' },
    2026: { Janvier: 'OK' },
  };
  assert.equal(vatYearScopedLegacyStatus(legacy, 2025, 'Février', 1), 'OK');
  assert.equal(vatYearScopedLegacyStatus(legacy, 2026, 'Février', 1), '');
});

test('annuler une validation remet la déclaration à préparer sans supprimer la ligne', () => {
  assert.deepEqual(vatCancellationPatch('2026-12-21T12:00:00.000Z'), {
    workflow_status: null,
    workflow_commentaire: null,
    statut: 'a_preparer',
    date_transmission: null,
    updated_at: '2026-12-21T12:00:00.000Z',
  });
});
