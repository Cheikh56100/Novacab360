import test from 'node:test';
import assert from 'node:assert/strict';
import {
  planFromPlaybook, flagState, planProgress, needsEscalation, transitionFlag, riskScore,
  invoiceBalance, invoiceState, feeSummary, pieceBehaviour, companyObligations,
  complexityAuto, clientOverview, detectSignals, rankClients, PLAYBOOKS, FLAG_CATEGORIES,
} from './followLogic.js';

const TODAY = '2026-11-23';
const flag = (o = {}) => ({ id: 'f1', client_id: 'c1', categorie: 'paiement', gravite: 'vigilance', titre: 'Impayés', statut: 'ouvert', historique: [], created_at: '2026-11-01T10:00:00Z', ...o });
const inv = (o = {}) => ({ id: 'i1', client_id: 'c1', reference: 'F1', date_emission: '2026-09-01', date_echeance: '2026-10-01', montant_ttc: 1200, montant_regle: 0, nb_relances: 0, statut: 'emise', ...o });

test('chaque catégorie a un plan type', () => {
  for (const k of Object.keys(FLAG_CATEGORIES)) assert.ok(PLAYBOOKS[k]?.length >= 3, k);
});

test('plan type : étapes datées à partir de la date de départ', () => {
  const p = planFromPlaybook('paiement', '2026-11-23', 'u1');
  assert.equal(p[0].ordre, 1);
  assert.equal(p[0].echeance, '2026-11-26');
  assert.equal(p.at(-1).echeance, '2026-12-23');
  assert.ok(p.every(s => s.responsable_id === 'u1' && s.statut === 'a_faire'));
  assert.ok(planFromPlaybook('inconnue').length > 0);
});

test('état d’un point et avancement du plan', () => {
  assert.equal(flagState(flag({ echeance: '2026-11-20' }), TODAY).state, 'late');
  assert.equal(flagState(flag({ echeance: '2026-12-20' }), TODAY).state, 'ok');
  assert.equal(flagState(flag({ statut: 'clos', echeance: '2026-11-01' }), TODAY).state, 'closed');
  const p = planProgress([{ statut: 'fait' }, { statut: 'a_faire', echeance: '2026-11-01' }, { statut: 'abandonne' }], TODAY);
  assert.deepEqual(p, { total: 2, done: 1, late: 1, pct: 50 });
});

test('escalade : point élevé ou critique sans plan', () => {
  assert.equal(needsEscalation(flag({ gravite: 'critique', created_at: '2026-11-10T00:00:00Z' }), [], TODAY), true);
  assert.equal(needsEscalation(flag({ gravite: 'critique', created_at: '2026-11-22T00:00:00Z' }), [], TODAY), false);
  assert.equal(needsEscalation(flag({ gravite: 'critique', created_at: '2026-11-01T00:00:00Z' }), [{ statut: 'a_faire' }], TODAY), false);
  assert.equal(needsEscalation(flag({ gravite: 'vigilance', created_at: '2026-01-01T00:00:00Z' }), [], TODAY), false);
});

test('transitions : plan, surveillance, régularisation, clôture, réouverture', () => {
  const f = flag({ gravite: 'elevee' });
  assert.equal(transitionFlag(f, 'start_plan', {}, { actions: [], today: TODAY }).ok, false);
  const started = transitionFlag(f, 'start_plan', {}, { actions: [{ statut: 'a_faire' }], today: TODAY });
  assert.equal(started.ok, true);
  assert.equal(started.patch.statut, 'plan_en_cours');
  assert.equal(started.patch.historique.length, 1);

  assert.equal(transitionFlag(f, 'watch', { comment: 'x' }, { actions: [], today: TODAY }).ok, false, 'élevé sans plan');
  assert.equal(transitionFlag(flag(), 'watch', { comment: '' }, { actions: [], today: TODAY }).ok, false, 'motif obligatoire');
  assert.equal(transitionFlag(flag(), 'watch', { comment: 'Client s’est engagé' }, { actions: [], today: TODAY }).ok, true);

  const acts = [{ statut: 'fait' }, { statut: 'a_faire' }];
  assert.equal(transitionFlag(f, 'regularize', { resolution: 'ok' }, { actions: acts, today: TODAY }).ok, false, 'étape non faite');
  assert.equal(transitionFlag(f, 'regularize', { resolution: '' }, { actions: [{ statut: 'fait' }], today: TODAY }).ok, false);
  assert.equal(transitionFlag(f, 'regularize', { resolution: 'ok', date: '2026-12-01' }, { actions: [{ statut: 'fait' }], today: TODAY }).ok, false, 'date future');
  const reg = transitionFlag(f, 'regularize', { resolution: 'Réglé en totalité' }, { actions: [{ statut: 'fait' }, { statut: 'abandonne' }], today: TODAY });
  assert.equal(reg.ok, true);
  assert.equal(reg.patch.date_regularisation, TODAY);

  assert.equal(transitionFlag(flag(), 'close', {}, { today: TODAY }).ok, false);
  assert.equal(transitionFlag(flag({ statut: 'regularise' }), 'close', {}, { today: TODAY }).patch.statut, 'clos');
  assert.equal(transitionFlag(flag({ statut: 'clos' }), 'reopen', {}, { today: TODAY }).ok, false);
  assert.equal(transitionFlag(flag({ statut: 'clos' }), 'reopen', { comment: 'Nouvel impayé' }, { today: TODAY }).patch.statut, 'ouvert');
  assert.equal(transitionFlag(flag(), 'regravity', { gravite: 'critique', comment: '' }, { today: TODAY }).ok, false);
  assert.equal(transitionFlag(flag(), 'regravity', { gravite: 'critique', comment: 'Mise en demeure' }, { today: TODAY }).patch.gravite, 'critique');
});

test('score de risque : pondération, échéance dépassée, point critique', () => {
  assert.equal(riskScore([], new Map(), TODAY).band, 'sain');
  assert.equal(riskScore([flag({ gravite: 'info' })], new Map(), TODAY).band, 'sain');
  assert.equal(riskScore([flag()], new Map(), TODAY).band, 'a_surveiller');
  assert.equal(riskScore([flag({ gravite: 'elevee' })], new Map([['f1', [{ statut: 'a_faire' }]]]), TODAY).band, 'a_surveiller');
  assert.equal(riskScore([flag({ gravite: 'elevee', echeance: '2026-11-01' }), flag({ id: 'f2', gravite: 'elevee' })], new Map([['f1', [{ statut: 'a_faire' }]], ['f2', [{ statut: 'a_faire' }]]]), TODAY).band, 'sensible');
  const crit = riskScore([flag({ gravite: 'critique', created_at: '2026-11-22T00:00:00Z' })], new Map(), TODAY);
  assert.equal(crit.band, 'critique');
  assert.ok(crit.reasons[0].includes('critique'));
  assert.equal(riskScore([flag({ statut: 'regularise', gravite: 'critique' })], new Map(), TODAY).band, 'sain');
});

test('honoraires : solde, état d’une facture', () => {
  assert.equal(invoiceBalance(inv({ montant_regle: 200 })), 1000);
  assert.equal(invoiceBalance(inv({ montant_regle: 5000 })), 0);
  assert.equal(invoiceState(inv(), TODAY).state, 'echue');
  assert.equal(invoiceState(inv(), TODAY).days, 53);
  assert.equal(invoiceState(inv({ date_echeance: '2026-12-15' }), TODAY).state, 'a_echoir');
  assert.equal(invoiceState(inv({ montant_regle: 1200 }), TODAY).state, 'soldee');
  assert.equal(invoiceState(inv({ statut: 'litige' }), TODAY).state, 'litige');
});

test('honoraires : synthèse et état du payeur', () => {
  assert.equal(feeSummary([], TODAY).etat, 'inconnu');
  const bon = feeSummary([inv({ montant_regle: 1200, date_dernier_reglement: '2026-10-01' })], TODAY);
  assert.equal(bon.etat, 'bon');
  assert.equal(bon.avgDelay, 0);
  const lent = feeSummary([inv({ date_echeance: '2026-11-13' })], TODAY);
  assert.equal(lent.etat, 'lent');
  assert.equal(lent.echu, 1200);
  const lentHist = feeSummary([inv({ date_echeance: '2026-09-01', montant_regle: 1200, date_dernier_reglement: '2026-09-25' })], TODAY);
  assert.equal(lentHist.etat, 'lent', 'retard moyen de 24 jours');
  assert.equal(feeSummary([inv({ date_echeance: '2026-10-10' })], TODAY).etat, 'impayes');
  assert.equal(feeSummary([inv({ date_echeance: '2026-08-01' })], TODAY).etat, 'risque');
  assert.equal(feeSummary([inv({ statut: 'litige' })], TODAY).etat, 'risque');
  assert.equal(feeSummary([inv({ statut: 'annulee' })], TODAY).etat, 'inconnu');
  const partiel = feeSummary([inv({ date_echeance: '2026-11-01', montant_regle: 200 })], TODAY);
  assert.equal(partiel.echu, 1000);
  assert.equal(partiel.encours, 1000);
});

test('pièces : régulier, à relancer, défaillant', () => {
  const d = (o = {}) => ({ statut: 'controle', date_attendue: '2026-11-10', date_reception: '2026-11-09', nb_relances: 0, ...o });
  assert.equal(pieceBehaviour([], [], TODAY).etat, 'inconnu');
  assert.equal(pieceBehaviour([d()], [], TODAY).etat, 'regulier');
  assert.equal(pieceBehaviour([d()], [], TODAY).onTimePct, 100);
  assert.equal(pieceBehaviour([d({ statut: 'attendu', date_attendue: '2026-11-20' })], [], TODAY).missing, 1);
  assert.equal(pieceBehaviour([d({ statut: 'attendu', date_attendue: '2026-11-20' })], [], TODAY).etat, 'a_relancer');
  assert.equal(pieceBehaviour([d({ statut: 'manquant', date_attendue: '2026-09-01', nb_relances: 1 })], [], TODAY).etat, 'defaillant');
  assert.equal(pieceBehaviour([d({ statut: 'manquant', date_attendue: '2026-11-20', nb_relances: 3 })], [], TODAY).etat, 'defaillant');
  assert.equal(pieceBehaviour([d()], [{ statut: 'en_attente', attente_motif: 'client' }], TODAY).etat, 'a_relancer');
  assert.equal(pieceBehaviour([d({ statut: 'non_applicable' })], [], TODAY).etat, 'inconnu');
});

test('obligations du client envers son entreprise', () => {
  assert.equal(companyObligations({}, TODAY).etat, 'na');
  const ok = companyObligations({ closings: [{ statut: 'depose', date_previsionnelle_sortie: '2026-06-01' }], taxes: [{ statut: 'cloturee', date_echeance: '2026-10-19', montant_du: 100, montant_paye: 100 }] }, TODAY);
  assert.equal(ok.etat, 'ok');
  const late = companyObligations({ closings: [{ statut: 'en_preparation', date_previsionnelle_sortie: '2026-09-30' }], taxes: [] }, TODAY);
  assert.equal(late.etat, 'retard');
  assert.ok(late.items[0].detail.includes('54'));
  const taxLate = companyObligations({ taxes: [{ statut: 'a_preparer', date_echeance: '2026-11-19' }] }, TODAY);
  assert.equal(taxLate.items.find(i => i.id === 'declarations').state, 'retard');
  const unpaid = companyObligations({ taxes: [{ statut: 'transmise', date_echeance: '2026-11-19', montant_du: 5000, montant_paye: 1000 }] }, TODAY);
  assert.equal(unpaid.items.find(i => i.id === 'paiements_fiscaux').state, 'attention');
  const legal = companyObligations({ missions: [{ espace: 'juridique', categorie: 'Dépôt des comptes annuels', statut: 'en_cours', echeance: '2026-11-01' }, { espace: 'juridique', categorie: 'Dépôt des comptes annuels', statut: 'controlee', echeance: '2026-01-01' }] }, TODAY);
  assert.equal(legal.items.find(i => i.id === 'juridique').state, 'retard');
});

test('complexité automatique', () => {
  assert.equal(complexityAuto({}).level, 'simple');
  assert.equal(complexityAuto({ missions: [{ temps_prevu_minutes: 600 }], timeEntries: [{ minutes: 1000 }] }).level, 'moyenne');
  const c = complexityAuto({ missions: [{ temps_prevu_minutes: 600, nb_retours: 3 }], timeEntries: [{ minutes: 1500 }], flags: [flag({ gravite: 'elevee' })] });
  assert.equal(c.level, 'complexe');
  assert.ok(c.reasons.length >= 3);
});

test('vue d’ensemble : l’appréciation manuelle prime sur le calcul', () => {
  const ov = clientOverview({ profile: { complexite: 'complexe', cooperation: 'difficile' } }, TODAY);
  assert.equal(ov.complexity.level, 'complexe');
  assert.equal(ov.complexity.manual, true);
  assert.equal(ov.complexity.auto, 'simple');
  assert.equal(ov.cooperation.level, 'difficile');
});

test('détection automatique : propositions, seuils et pas de doublon', () => {
  const base = { flags: [], invoices: [inv({ date_echeance: '2026-09-01' })], documents: [{ statut: 'manquant', date_attendue: '2026-09-01', nb_relances: 0 }] };
  const s = detectSignals(base, TODAY);
  const pay = s.find(x => x.source_key === 'paiement:echu');
  assert.equal(pay.gravite, 'elevee', '83 jours de retard');
  assert.equal(pay.origine, 'auto');
  assert.equal(s.find(x => x.source_key === 'production:pieces').gravite, 'elevee');
  // pas de proposition sous les seuils
  assert.equal(detectSignals({ invoices: [inv({ date_echeance: '2026-11-10' })] }, TODAY).length, 0);
  // pas de doublon si un point automatique est déjà ouvert
  const again = detectSignals({ ...base, flags: [flag({ source_key: 'paiement:echu' })] }, TODAY);
  assert.equal(again.find(x => x.source_key === 'paiement:echu'), undefined);
  // un point régularisé n'empêche pas une nouvelle proposition
  const reopen = detectSignals({ ...base, flags: [flag({ source_key: 'paiement:echu', statut: 'regularise' })] }, TODAY);
  assert.ok(reopen.find(x => x.source_key === 'paiement:echu'));
  // litige => critique
  assert.equal(detectSignals({ invoices: [inv({ statut: 'litige', date_echeance: '2026-09-01' })] }, TODAY)[0].gravite, 'critique');
  // temps
  const t = detectSignals({ missions: [{ temps_prevu_minutes: 300 }], timeEntries: [{ minutes: 600 }] }, TODAY);
  assert.equal(t[0].source_key, 'production:temps');
});

test('classement du portefeuille', () => {
  const m = new Map([
    ['c1', { flags: [flag({ gravite: 'info' })] }],
    ['c2', { flags: [flag({ client_id: 'c2', gravite: 'critique' })] }],
    ['c3', {}],
  ]);
  const r = rankClients(['c1', 'c2', 'c3'], m, TODAY);
  assert.equal(r[0].client_id, 'c2');
  assert.equal(r[0].overview.risk.band, 'critique');
  assert.equal(r.at(-1).overview.risk.band, 'sain');
});
