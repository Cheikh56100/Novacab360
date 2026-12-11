import test from 'node:test';
import assert from 'node:assert/strict';
import { compareMissionReviews } from '../src/maintien/comparison.js';

test('sans revue N-1, la comparaison est explicitement indisponible', () => {
  assert.deepEqual(compareMissionReviews(null, { exercice: 2026 }), { status: 'no-previous', changes: [], previousYear: null, currentYear: 2026 });
});

test('compare les réponses et niveaux de risque, en distinguant ajout, retrait et changement', () => {
  const result = compareMissionReviews(
    { exercice: 2025, answers: { meeting: { value: 'yes' }, activity_risk: { risk: 'Faible' }, competence: { value: 'yes' } }, decision: 'maintain' },
    { exercice: 2026, answers: { meeting: { value: 'no' }, activity_risk: { risk: 'Élevé' }, resources: { value: 'yes' } }, decision: 'stop' },
  );
  assert.equal(result.status, 'changes');
  assert.deepEqual(result.changes.map(x => [x.id, x.kind]), [
    ['activity_risk.risk', 'changed'], ['competence.value', 'removed'], ['meeting.value', 'changed'], ['resources.value', 'added'], ['decision', 'changed'],
  ]);
});

test('les commentaires de section ne sont pas assimilés à des réponses comparables', () => {
  const result = compareMissionReviews({ exercice: 2025, answers: { section_0_comment: { value: 'Ancien commentaire' } } }, { exercice: 2026, answers: { section_0_comment: { value: 'Nouveau commentaire' } } });
  assert.equal(result.status, 'unchanged');
});
