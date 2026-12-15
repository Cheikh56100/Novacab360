import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deadlineState, workflowProgress, workflowPercent, transitionMission, missionStats, buildAlerts,
  isMissingDocument, documentPatch, summarizeDocuments, documentStats, timeAggregates, budgetComparison,
  daysBetween, addDays, fmtDuration, monthBounds,
} from './missionsLogic.js';

const TODAY = '2026-11-23';
const base = (o = {}) => ({
  id: 'm1', client_id: 'c1', espace: 'juridique', intitule: 'Modification statutaire', responsable_id: 'u1',
  statut: 'a_demarrer', documents_recus: 'non', date_demande: '2026-11-10', echeance: '2026-11-30', historique: [], nb_retours: 0, ...o,
});

test('dates : écarts et ajouts', () => {
  assert.equal(daysBetween('2026-11-23', '2026-11-30'), 7);
  assert.equal(daysBetween('2026-11-30', '2026-11-23'), -7);
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(fmtDuration(150), '2 h 30');
  assert.deepEqual(monthBounds('2026-12'), { start: '2026-12-01', endExclusive: '2027-01-01' });
});

test('échéance : retard, proche, ok, clôturée', () => {
  assert.equal(deadlineState(base({ echeance: '2026-11-20' }), TODAY).state, 'late');
  assert.equal(deadlineState(base({ echeance: '2026-11-20' }), TODAY).days, 3);
  assert.equal(deadlineState(base({ echeance: '2026-11-28' }), TODAY).state, 'soon');
  assert.equal(deadlineState(base({ echeance: '2027-01-15' }), TODAY).state, 'ok');
  assert.equal(deadlineState(base({ echeance: '2026-11-01', statut: 'controlee' }), TODAY).state, 'closed');
  assert.equal(deadlineState(base({ echeance: null }), TODAY).state, 'none');
  // Réalisée dans les délais mais pas encore contrôlée : pas un retard d'échéance.
  assert.equal(deadlineState(base({ echeance: '2026-11-20', statut: 'realisee', date_realisation: '2026-11-18' }), TODAY).state, 'done');
});

test('workflow : étapes dérivées des données', () => {
  const p = workflowProgress(base({ statut: 'en_cours', documents_recus: 'oui', date_debut: '2026-11-12' }));
  assert.deepEqual(p.map(s => s.done), [true, true, true, false, false]);
  assert.equal(p.find(s => s.current).id, 'realisee');
  assert.equal(workflowPercent(base({ statut: 'controlee', documents_recus: 'oui', date_realisation: '2026-11-20', date_controle: '2026-11-21' })), 100);
  const blocked = workflowProgress(base({ statut: 'en_attente', documents_recus: 'non' }));
  assert.equal(blocked.find(s => s.blocked).id, 'elements');
});

test('transition : cycle complet démarrer → réaliser → contrôler', () => {
  const ctx = { today: TODAY, actorId: 'u2', actorName: 'Contrôleur' };
  let m = base();
  let r = transitionMission(m, 'demarrer', {}, ctx);
  assert.equal(r.patch.statut, 'en_cours');
  assert.equal(r.patch.date_debut, TODAY);
  m = { ...m, ...r.patch };
  r = transitionMission(m, 'realiser', { date: '2026-11-22' }, ctx);
  assert.equal(r.patch.statut, 'realisee');
  assert.equal(r.patch.date_realisation, '2026-11-22');
  m = { ...m, ...r.patch };
  r = transitionMission(m, 'controler', {}, ctx);
  assert.equal(r.patch.statut, 'controlee');
  assert.equal(r.patch.controle_par, 'u2');
  assert.equal(r.patch.historique.length, 3);
});

test('transition : garde-fous', () => {
  const ctx = { today: TODAY, actorId: 'u1', actorName: 'Resp' };
  assert.ok(transitionMission(base(), 'controler', {}, ctx).error, 'contrôle impossible avant réalisation');
  assert.ok(transitionMission(base(), 'attente', {}, ctx).error, 'motif d’attente obligatoire');
  assert.ok(transitionMission(base(), 'realiser', { date: '2027-01-01' }, ctx).error, 'date future refusée');
  assert.ok(transitionMission(base(), 'realiser', { date: '2026-11-01' }, ctx).error, 'avant la demande refusée');
  const done = base({ statut: 'realisee', date_realisation: '2026-11-20' });
  assert.ok(transitionMission(done, 'controler', {}, ctx).warning, 'auto-contrôle à confirmer');
  assert.equal(transitionMission(done, 'controler', { confirmSelf: true }, ctx).patch.statut, 'controlee');
  assert.ok(transitionMission(done, 'renvoyer', {}, ctx).error, 'motif du renvoi obligatoire');
  const back = transitionMission(done, 'renvoyer', { note: 'Date erronée' }, ctx);
  assert.equal(back.patch.statut, 'en_cours');
  assert.equal(back.patch.nb_retours, 1);
  assert.equal(back.patch.date_realisation, null);
  assert.ok(transitionMission(base(), 'rouvrir', { note: 'x' }, ctx).error);
});

test('transition : attente puis reprise', () => {
  const ctx = { today: TODAY, actorId: 'u2' };
  const w = transitionMission(base({ statut: 'en_cours' }), 'attente', { motif: 'documents', note: 'PV signé attendu' }, ctx);
  assert.equal(w.patch.statut, 'en_attente');
  assert.equal(w.patch.attente_depuis, TODAY);
  const back = transitionMission({ ...base({ statut: 'en_cours' }), ...w.patch }, 'reprendre', {}, ctx);
  assert.equal(back.patch.statut, 'en_cours');
  assert.equal(back.patch.attente_motif, null);
});

test('statistiques de mission', () => {
  const ms = [
    base({ id: 'a', echeance: '2026-11-01', statut: 'en_cours' }),
    base({ id: 'b', statut: 'en_attente', attente_motif: 'client' }),
    base({ id: 'c', statut: 'realisee', date_realisation: '2026-11-20' }),
    base({ id: 'd', statut: 'controlee', date_realisation: '2026-11-15', date_controle: '2026-11-16' }),
    base({ id: 'e', statut: 'annulee' }),
  ];
  assert.deepEqual(missionStats(ms, TODAY), { open: 3, late: 1, waiting: 1, toControl: 1, controlled: 1, problems: 0 });
});

test('documents : manquants, patchs et synthèse', () => {
  const late = { id: 'd1', client_id: 'c1', libelle: 'Relevés', statut: 'attendu', date_attendue: '2026-11-10' };
  const future = { id: 'd2', client_id: 'c1', libelle: 'Factures', statut: 'attendu', date_attendue: '2026-12-10' };
  const got = { id: 'd3', client_id: 'c1', libelle: 'Caisse', statut: 'recu', date_reception: '2026-11-20' };
  const ok = { id: 'd4', client_id: 'c2', libelle: 'Kbis', statut: 'controle' };
  const na = { id: 'd5', client_id: 'c2', libelle: 'Autre', statut: 'non_applicable' };
  assert.equal(isMissingDocument(late, TODAY), true);
  assert.equal(isMissingDocument(future, TODAY), false);
  assert.equal(documentPatch(late, 'controle', TODAY).date_controle, TODAY);
  assert.equal(documentPatch(got, 'manquant', TODAY).date_reception, null);
  const sum = summarizeDocuments([late, future, got, ok, na], TODAY);
  const c1 = sum.find(s => s.client_id === 'c1');
  assert.deepEqual([c1.total, c1.manquant, c1.attendu, c1.recu], [3, 1, 1, 1]);
  assert.equal(sum.find(s => s.client_id === 'c2').pct, 100);
  const st = documentStats([late, future, got, ok, na], TODAY);
  assert.deepEqual([st.total, st.missing, st.expected, st.toControl, st.controlled], [4, 1, 1, 1, 1]);
});

test('temps : agrégats et budget prévu / réalisé', () => {
  const entries = [
    { user_id: 'u1', client_id: 'c1', activite: 'juridique', minutes: 90, facturable: true, work_date: '2026-11-02', mission_id: 'm1' },
    { user_id: 'u1', client_id: 'c2', activite: 'social', minutes: 30, facturable: false, work_date: '2026-11-02' },
    { user_id: 'u2', client_id: 'c1', activite: 'juridique', minutes: 60, facturable: true, work_date: '2026-11-03', mission_id: 'm1' },
  ];
  const agg = timeAggregates(entries);
  assert.equal(agg.total, 180);
  assert.equal(agg.billable, 150);
  assert.equal(agg.days, 2);
  assert.equal(agg.byUser[0].key, 'u1');
  const cmp = budgetComparison([base({ temps_prevu_minutes: 120 })], new Map([['m1', 150]]));
  assert.equal(cmp[0].over, true);
});

test('alertes : agrégation multi-sources triée par gravité', () => {
  const alerts = buildAlerts({
    missions: [
      base({ id: 'late', echeance: '2026-11-05', statut: 'en_cours' }),
      base({ id: 'wait', statut: 'en_attente', attente_motif: 'client', attente_depuis: '2026-11-05' }),
      base({ id: 'ctrl', statut: 'realisee', date_realisation: '2026-11-10' }),
      base({ id: 'noecheance', echeance: null }),
      base({ id: 'done', statut: 'controlee', echeance: '2026-01-01', date_realisation: '2026-01-02', date_controle: '2026-01-03' }),
    ],
    documents: [{ id: 'doc', client_id: 'c1', libelle: 'Relevés', statut: 'attendu', date_attendue: '2026-10-01', nb_relances: 0 }],
    anomalies: [
      { id: 'an1', client_id: 'c1', titre: 'Oubli de dépôt', type: 'oubli', gravite: 'important', statut: 'ouverte', echeance: '2026-11-15' },
      { id: 'an2', client_id: 'c1', titre: 'Réglée', type: 'autre', gravite: 'critique', statut: 'resolue' },
    ],
    closings: [{ id: 'cl', client_id: 'c1', exercice: 2025, statut: 'en_preparation', date_previsionnelle_sortie: '2026-11-15' }],
    productions: [{ id: 'p1', client_id: 'c1', period_label: 'Octobre 2026', statut: 'bloque', blocage: 'Banque non transmise' }],
  }, TODAY);
  const ids = alerts.map(a => a.id);
  assert.ok(ids.includes('mission:retard:late'));
  assert.ok(ids.includes('mission:attente:wait'));
  assert.ok(ids.includes('mission:controle:ctrl'));
  assert.ok(ids.includes('mission:sans-echeance:noecheance'));
  assert.ok(!ids.some(i => i.endsWith(':done')), 'mission contrôlée : aucune alerte');
  assert.ok(ids.includes('document:manquant:doc'));
  assert.ok(ids.includes('anomalie:an1'));
  assert.ok(!ids.includes('anomalie:an2'));
  assert.ok(ids.includes('bilan:retard:cl'));
  assert.ok(ids.includes('production:bloque:p1'));
  assert.equal(alerts.find(a => a.id === 'anomalie:an1').niveau, 'critique', 'anomalie échue : escalade');
  assert.equal(alerts.find(a => a.id === 'mission:retard:late').niveau, 'critique', 'retard > 7 jours');
  assert.equal(alerts[0].niveau, 'critique');
  const ranks = alerts.map(a => ({ critique: 0, important: 1, info: 2 })[a.niveau]);
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
});
