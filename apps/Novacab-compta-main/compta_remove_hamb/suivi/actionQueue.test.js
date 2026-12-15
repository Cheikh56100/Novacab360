import test from 'node:test';
import assert from 'node:assert/strict';
import { buildActionQueue, queueStats, topicForSourceKey } from './actionQueue.js';

const alert = (o) => ({ id: `a-${Math.random()}`, client_id: 'c1', niveau: 'important', titre: 'T', type: 'Type', detail: 'D', page: 'social', ...o });

test('plusieurs alertes de la même mission = un seul élément, au pire niveau', () => {
  const q = buildActionQueue({ alerts: [
    alert({ source: 'mission', ref: 'm1', niveau: 'important', type: 'Mission en retard', detail: 'retard 3 j' }),
    alert({ source: 'mission', ref: 'm1', niveau: 'critique', type: 'Problème signalé', detail: 'bloquée' }),
    alert({ source: 'mission', ref: 'm2', niveau: 'info' }),
  ] });
  assert.equal(q.length, 2);
  const m1 = q.find(i => i.key === 'mission:m1');
  assert.equal(m1.niveau, 'critique');
  assert.equal(m1.origins.length, 2);
  assert.match(m1.detail, /retard 3 j/);
  assert.match(m1.detail, /bloquée/);
});

test('alerte « bilan » + proposition « production:bilan » + point de suivi du même dossier = un seul élément', () => {
  const q = buildActionQueue({
    alerts: [alert({ source: 'bilan', ref: 'b1', niveau: 'important', titre: 'Bilan en retard' })],
    signals: [{ client_id: 'c1', source_key: 'production:bilan', gravite: 'elevee', titre: 'Bilan en retard (signal)', description: '2 bilans' }],
    flags: [{ id: 'f1', client_id: 'c1', source_key: 'production:bilan', statut: 'ouvert', gravite: 'critique', titre: 'Bilan', description: 'x' }],
  });
  assert.equal(q.length, 1);
  assert.equal(q[0].niveau, 'critique');
  assert.equal(q[0].duplicates, 2);
  assert.equal(q[0].target.type, 'dossier');
  assert.deepEqual(q[0].origins.map(o => o.kind).sort(), ['alerte', 'point', 'proposition']);
});

test('dossiers différents ne fusionnent jamais ; points fermés ignorés', () => {
  const q = buildActionQueue({
    flags: [
      { id: 'f1', client_id: 'c1', statut: 'ouvert', gravite: 'vigilance', titre: 'A' },
      { id: 'f2', client_id: 'c2', statut: 'ouvert', gravite: 'vigilance', titre: 'A' },
      { id: 'f3', client_id: 'c1', statut: 'regularise', gravite: 'critique', titre: 'Z' },
    ],
  });
  assert.equal(q.length, 2);
  assert.equal(topicForSourceKey('c1', 'paiement:echu'), null);
});

test('anomalies de révision : niveau selon gravité, corrigée = à surveiller, soldées ignorées', () => {
  const reviews = [{ id: 'r1', client_id: 'c9', responsable_id: 'u1', period_label: 'Exercice 2026' }];
  const q = buildActionQueue({ reviews, findings: [
    { id: 'x1', review_id: 'r1', statut: 'ouverte', gravite: 'majeure', titre: 'Écart banque' },
    { id: 'x2', review_id: 'r1', statut: 'corrigee', gravite: 'majeure', titre: 'Écart stock' },
    { id: 'x3', review_id: 'r1', statut: 'validee', gravite: 'majeure', titre: 'Soldée' },
    { id: 'x4', review_id: 'r1', statut: 'ouverte', gravite: 'mineure', titre: 'Retard', echeance: '2026-01-01' },
    { id: 'x5', review_id: 'inconnue', statut: 'ouverte', gravite: 'majeure', titre: 'Orpheline' },
  ] }, '2026-11-23');
  assert.equal(q.length, 3);
  assert.equal(q.find(i => i.key === 'revision:x1').niveau, 'critique');
  assert.equal(q.find(i => i.key === 'revision:x2').niveau, 'info');
  assert.equal(q.find(i => i.key === 'revision:x4').niveau, 'important');
  assert.equal(q.find(i => i.key === 'revision:x1').target.page, 'review');
  assert.deepEqual(q.map(i => i.niveau), ['critique', 'important', 'info']);
  const st = queueStats(q);
  assert.equal(st.total, 3);
  assert.equal(st.critique, 1);
});
