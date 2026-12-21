import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RISK_FACTORS, FACTOR_IMPACTS, RISK_AXES, RISK_LEVELS, VIGILANCE_LEVELS,
  applyIndicator, axisFactors, buildIndicators, coherenceWarnings, compareLevels, emptyAxisLevels,
  evaluatedAxesCount, highestAxisLevel, isAxisLevelsComplete, isIndicatorApplied, mergeFactors,
  newCustomFactor, normalizeAxisLevels, resolveFactorAxis, serializeFactors, suggestAxisLevel, validateRiskAssessment,
} from '../src/lcbft/riskAssessment.js';

const fullAxes = { localisation: 'low', mission: 'low', activite: 'moderate', client: 'low' };
const sel = (id, impact = 'aggravating', comment = 'Constat.') => ({ id, selected: true, impact, comment });

/* ───────── Trame et niveaux */

test('trame initiale : chaque facteur a un axe valide, un libellé et une aide', () => {
  const axes = RISK_AXES.map(a => a.id);
  assert.ok(DEFAULT_RISK_FACTORS.length >= 12);
  assert.ok(DEFAULT_RISK_FACTORS.every(x => x.id && x.category && x.label && x.help && axes.includes(x.axis)));
  assert.equal(new Set(DEFAULT_RISK_FACTORS.map(x => x.id)).size, DEFAULT_RISK_FACTORS.length);
  for (const id of axes) assert.ok(DEFAULT_RISK_FACTORS.some(x => x.axis === id), `axe sans facteur : ${id}`);
});

test('les niveaux sont des choix explicites, sans barème automatique', () => {
  assert.deepEqual(RISK_LEVELS.map(x => x.value), ['low', 'moderate', 'high']);
  assert.deepEqual(VIGILANCE_LEVELS.map(x => x.value), ['simplified', 'standard', 'enhanced']);
  assert.deepEqual(FACTOR_IMPACTS.map(x => x.value), ['aggravating', 'neutral', 'mitigating']);
});

test('un axe jamais évalué est null, jamais « faible » par défaut', () => {
  assert.deepEqual(emptyAxisLevels(), { localisation: null, mission: null, activite: null, client: null });
  assert.equal(evaluatedAxesCount(emptyAxisLevels()), 0);
  assert.equal(isAxisLevelsComplete(emptyAxisLevels()), false);
  assert.deepEqual(normalizeAxisLevels({ localisation: 'high', client: 'bizarre' }), { localisation: 'high', mission: null, activite: null, client: null });
  assert.equal(isAxisLevelsComplete(fullAxes), true);
});

test('niveau le plus élevé et tendance', () => {
  assert.equal(highestAxisLevel(fullAxes), 'moderate');
  assert.equal(highestAxisLevel(emptyAxisLevels()), null);
  assert.equal(compareLevels('low', 'high'), 'up');
  assert.equal(compareLevels('high', 'moderate'), 'down');
  assert.equal(compareLevels('low', 'low'), 'same');
  assert.equal(compareLevels(undefined, 'low'), null);
});

/* ───────── Facteurs : fusion, personnalisés, sérialisation */

test('les facteurs personnalisés enregistrés sont conservés à la réouverture', () => {
  const custom = newCustomFactor('localisation', '  Filiale offshore  ', 123);
  assert.equal(custom.id, 'custom-123');
  const saved = serializeFactors([{ ...custom, comment: 'Filiale aux îles X.', impact: 'aggravating' }, { ...mergeFactors([]).find(f => f.id === 'ppe'), selected: true, impact: 'neutral', comment: 'Aucune.' }]);
  const reloaded = mergeFactors(saved);
  const back = reloaded.find(f => f.id === 'custom-123');
  assert.ok(back, 'le facteur personnalisé doit survivre au rechargement');
  assert.equal(back.axis, 'localisation');
  assert.equal(back.label, 'Filiale offshore');
  assert.equal(back.comment, 'Filiale aux îles X.');
  assert.equal(reloaded.find(f => f.id === 'ppe').selected, true);
  assert.equal(reloaded.find(f => f.id === 'geography').selected, false);
  assert.equal(reloaded.length, DEFAULT_RISK_FACTORS.length + 1);
});

test('newCustomFactor refuse un libellé vide ou un axe inconnu', () => {
  assert.equal(newCustomFactor('client', '   '), null);
  assert.equal(newCustomFactor('inconnu', 'Test'), null);
});

test('compatibilité : anciennes évaluations (sans axe ni impact)', () => {
  assert.equal(resolveFactorAxis({ id: 'x', category: 'Environnement' }), 'localisation');
  assert.equal(resolveFactorAxis({ id: 'x', category: 'Opérations' }), 'activite');
  assert.equal(resolveFactorAxis({ id: 'x', category: 'Mission' }), 'mission');
  assert.equal(resolveFactorAxis({ id: 'x', category: '???' }), 'client');
  const merged = mergeFactors([{ id: 'activity', category: 'Profil du client', axis: 'client', selected: true, comment: 'Ancien.' }]);
  const activity = merged.find(f => f.id === 'activity');
  assert.equal(activity.axis, 'client', 'l’axe enregistré prime sur la trame');
  assert.equal(activity.impact, '', 'impact à requalifier');
  assert.equal(axisFactors(merged, 'client').some(f => f.id === 'activity'), true);
});

test('serializeFactors ne garde que les facteurs retenus et nettoie le commentaire', () => {
  const out = serializeFactors([{ id: 'a', axis: 'client', category: 'Client', label: 'A', selected: true, impact: 'neutral', comment: '  ok ' }, { id: 'b', axis: 'client', selected: false }]);
  assert.deepEqual(out, [{ id: 'a', axis: 'client', category: 'Client', label: 'A', impact: 'neutral', comment: 'ok' }]);
});

/* ───────── Suggestion indicative */

test('suggestion de niveau : indicative, null sans facteur qualifié', () => {
  const rows = mergeFactors([]);
  assert.equal(suggestAxisLevel(rows, 'client'), null);
  const one = rows.map(f => f.id === 'ppe' ? { ...f, ...sel('ppe') } : f);
  assert.equal(suggestAxisLevel(one, 'client'), 'moderate');
  const two = one.map(f => f.id === 'alerts' ? { ...f, ...sel('alerts') } : f);
  assert.equal(suggestAxisLevel(two, 'client'), 'high');
  const mitigated = two.map(f => f.id === 'client' ? { ...f, ...sel('client', 'mitigating') } : f);
  assert.equal(suggestAxisLevel(mitigated, 'client'), 'moderate');
  const neutral = rows.map(f => f.id === 'ppe' ? { ...f, ...sel('ppe', 'neutral') } : f);
  assert.equal(suggestAxisLevel(neutral, 'client'), 'low');
  assert.equal(suggestAxisLevel(one, 'localisation'), null, 'les autres axes ne sont pas affectés');
});

/* ───────── Indicateurs */

test('indicateurs issus des données publiques', () => {
  const now = new Date('2026-11-06T12:00:00Z');
  const ids = company => buildIndicators({ company, now }).map(i => i.id).sort();
  assert.deepEqual(ids({ status: 'A', nafCode: '69.20Z', country: 'France', leaders: [{ name: 'X' }], creationDate: '2015-03-01' }), []);
  assert.deepEqual(ids({ status: 'C', nafCode: '68.20A', country: 'Luxembourg', countryCode: '99137', leaders: [], creationDate: '2026-05-01' }),
    ['pub:ceased', 'pub:foreign', 'pub:leaders', 'pub:naf', 'pub:recent']);
  const naf = buildIndicators({ company: { nafCode: '68.20A', leaders: [{ name: 'X' }] }, now })[0];
  assert.equal(naf.factorId, 'sensitive_sector');
  assert.equal(naf.axis, 'activite');
  assert.match(naf.text, /à apprécier/);
  assert.deepEqual(buildIndicators({ company: { creationDate: 'pas-une-date', leaders: [{ name: 'X' }] }, now }), []);
});

test('indicateurs issus du questionnaire : seules les réponses « Oui » ressortent', () => {
  const questionnaire = {
    versionNumber: 3,
    questions: [{ id: 'q02', label: 'Filiales à l’étranger ?' }, { id: 'q04', label: 'Espèces ?' }, { id: 'q05', label: 'Fournisseurs à risque ?' }],
    customQuestions: [{ id: 'c1', label: 'Question du dossier ?' }],
    answers: { q02: { answer: 'yes', comment: 'Une filiale à Malte.' }, q04: { answer: 'no' }, q05: { answer: 'na' }, c1: { answer: 'yes', comment: '' } },
  };
  const list = buildIndicators({ questionnaire });
  assert.deepEqual(list.map(i => [i.id, i.factorId, i.axis]), [['q:q02', 'geography', 'localisation'], ['q:c1', 'alerts', 'client']]);
  assert.match(list[0].text, /Questionnaire v3/);
  assert.match(list[0].text, /Une filiale à Malte\./);
});

test('retenir un indicateur sélectionne le facteur sans fixer impact ni niveau', () => {
  const [ind] = buildIndicators({ company: { status: 'C', leaders: [{ name: 'X' }] } });
  const rows = mergeFactors([]);
  assert.equal(isIndicatorApplied(rows, ind), false);
  const next = applyIndicator(rows, ind);
  const f = next.find(x => x.id === 'alerts');
  assert.equal(f.selected, true);
  assert.equal(f.impact, '');
  assert.equal(f.comment, ind.text);
  assert.equal(isIndicatorApplied(next, ind), true);
  assert.equal(applyIndicator(next, ind).find(x => x.id === 'alerts').comment, ind.text, 'idempotent');
  const withNote = applyIndicator(next.map(x => x.id === 'alerts' ? { ...x, comment: 'Note du cabinet.' } : x), { ...ind, text: 'Autre constat.' });
  assert.equal(withNote.find(x => x.id === 'alerts').comment, 'Note du cabinet.\nAutre constat.');
});

/* ───────── Cohérence et validation */

test('avertissements de cohérence (non bloquants)', () => {
  const ids = input => coherenceWarnings(input).map(w => w.id);
  assert.deepEqual(ids({ riskLevel: 'low', vigilanceLevel: 'simplified', axisLevels: { ...fullAxes, client: 'high' } }), ['below-axis']);
  assert.deepEqual(ids({ riskLevel: 'high', vigilanceLevel: 'standard', axisLevels: fullAxes }), ['high-standard']);
  assert.deepEqual(ids({ riskLevel: 'moderate', vigilanceLevel: 'simplified', axisLevels: fullAxes }), ['moderate-simplified']);
  assert.deepEqual(ids({ riskLevel: 'moderate', vigilanceLevel: 'standard', axisLevels: fullAxes }), []);
  assert.deepEqual(ids({}), []);
});

test('une évaluation incomplète est refusée', () => {
  const errors = validateRiskAssessment({ questionnaireId: null, riskLevel: '', vigilanceLevel: '', justification: '', factors: [], axisLevels: emptyAxisLevels() });
  assert.equal(errors.length, 6);
  assert.ok(errors.some(x => x.includes('quatre axes')));
});

test('une évaluation documentée est valide', () => {
  assert.deepEqual(validateRiskAssessment({
    questionnaireId: 'q-1', riskLevel: 'moderate', vigilanceLevel: 'standard', axisLevels: fullAxes,
    justification: 'Analyse motivée.', factors: [{ id: 'activity', selected: true, impact: 'neutral', comment: 'Activité documentée.' }],
  }), []);
});

test('un facteur coché sans commentaire ne suffit pas', () => {
  assert.ok(validateRiskAssessment({
    questionnaireId: 'q-1', riskLevel: 'low', vigilanceLevel: 'standard', justification: 'Motif.', axisLevels: fullAxes,
    factors: [{ id: 'activity', selected: true, impact: 'neutral', comment: '  ' }],
  }).some(x => x.includes('facteur')));
});

test('chaque facteur retenu doit avoir un impact', () => {
  const errors = validateRiskAssessment({
    questionnaireId: 'q-1', riskLevel: 'low', vigilanceLevel: 'standard', justification: 'Motif.', axisLevels: fullAxes,
    factors: [sel('a'), { id: 'b', selected: true, impact: '', comment: 'Sans impact.' }],
  });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /impact/);
});

test('un axe non évalué bloque l’enregistrement', () => {
  const errors = validateRiskAssessment({
    questionnaireId: 'q-1', riskLevel: 'low', vigilanceLevel: 'standard', justification: 'Motif.',
    axisLevels: { ...fullAxes, mission: null }, factors: [sel('a')],
  });
  assert.deepEqual(errors, ['Évaluez les quatre axes : localisation, mission, activité et client.']);
});

test('risque élevé et vigilance simplifiée sont incompatibles', () => {
  const errors = validateRiskAssessment({
    questionnaireId: 'q-1', riskLevel: 'high', vigilanceLevel: 'simplified', justification: 'Motif.', axisLevels: fullAxes, factors: [sel('a')],
  });
  assert.deepEqual(errors, ['Un risque élevé est incompatible avec une vigilance simplifiée.']);
});
