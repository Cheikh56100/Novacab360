import test from 'node:test';
import assert from 'node:assert/strict';
import { mapSharedTaskToCompta, toSharedTaskPayload, STATUS_TO_SHARED, PRIORITY_TO_SHARED } from './sharedTasksMapping.js';

test('convertit les statuts et priorités autorisés par Supabase vers le Planning Compta', () => {
  const cases = [
    ['to_do', 'a_faire'], ['in_progress', 'en_cours'], ['blocked', 'bloque'],
    ['completed', 'termine'], ['cancelled', 'annulee'],
  ];
  for (const [status, expected] of cases) {
    assert.equal(mapSharedTaskToCompta({ status, priority: 'urgent' }).statut, expected);
  }
  assert.equal(mapSharedTaskToCompta({ status: 'to_do', priority: 'low' }).priorite, 'faible');
  assert.equal(mapSharedTaskToCompta({ status: 'to_do', priority: 'normal' }).priorite, 'normale');
  assert.equal(mapSharedTaskToCompta({ status: 'to_do', priority: 'high' }).priorite, 'haute');
  assert.equal(mapSharedTaskToCompta({ status: 'to_do', priority: 'urgent' }).priorite, 'urgente');
});

test('convertit une tâche autonome du planning vers les valeurs SQL autorisées', () => {
  const draft = {
    nom: 'Relancer client', categorie: 'Administratif', client_id: '', responsable_id: 'team-1',
    statut: 'en_cours', priorite: 'haute', date_echeance: '2026-12-02', heure_debut: '10:00',
    duree_minutes: '30', commentaire: 'Appeler', element_attendu: 'Retour client',
    recurrence: 'hebdomadaire', recurrence_fin: '2027-01-01',
  };
  const payload = toSharedTaskPayload(draft, 'axe', 'user-1', 3);
  assert.equal(payload.mission_id, null);
  assert.equal(payload.portefeuille_id, 'axe');
  assert.equal(payload.status, 'in_progress');
  assert.equal(payload.priority, 'high');
  assert.equal(payload.duration_minutes, 30);
  assert.equal(payload.expected_item, 'Retour client');
  assert.equal(payload.recurrence_end, '2027-01-01');
  assert.equal(STATUS_TO_SHARED.annulee, 'cancelled');
  assert.equal(PRIORITY_TO_SHARED.urgente, 'urgent');
});

test('marque une tâche terminée avec completed_at et conserve les valeurs neutres', () => {
  const payload = toSharedTaskPayload({ nom: 'Clôturer', statut: 'termine', priorite: 'normale' }, 'axe', 'user-1');
  assert.equal(payload.status, 'completed');
  assert.ok(payload.completed_at);
  assert.equal(payload.priority, 'normal');
  const open = toSharedTaskPayload({ nom: 'Préparer', statut: 'a_faire', priorite: 'faible' }, 'axe', 'user-1');
  assert.equal(open.status, 'to_do');
  assert.equal(open.completed_at, null);
  assert.equal(open.priority, 'low');
});
