import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANSWER_OPTIONS, allQuestions, canTransition, compactAnswers, confirmAllPending, describeEvent, describeTemplateChanges, findProblems,
  isDirty, moveItem, normalizeQuestionnaire, pendingConfirmations, progress, setAnswer, setComment, validateCustomLabel,
  validateTemplate, templatesDiffer,
} from '../src/lcbft/questionnaireLogic.js';

// Questionnaire de base fourni par le cabinet (mêmes intitulés que la migration SQL).
const BASE = [
  ['q01', "L'entité a-t-elle subi un contrôle fiscal avec des redressements importants ?"],
  ['q02', "Existe-t-il des filiales ou des comptes bancaires significatifs dans des pays étrangers sans lien commercial évident avec l'entité ?"],
  ['q03', "L'entité réalise-t-elle des opérations avec des pays soumis à une vigilance renforcée ou faisant l'objet de sanctions ?"],
  ['q04', "L'activité de l'entité génère-t-elle d'importants mouvements d'argent liquide ou des paiements en espèces ?"],
  ['q05', "L'entité travaille-t-elle avec des fournisseurs établis dans des pays à risque ou soumis à sanctions ?"],
  ['q06', "L'entité travaille-t-elle avec des clients établis dans des pays à risque ou soumis à sanctions ?"],
  ['q07', 'La structure de détention comporte-t-elle des sociétés interposées, trusts ou montages complexes difficiles à comprendre ?'],
  ['q08', "Les bénéficiaires effectifs de l'entité sont-ils tous identifiés et leur identité vérifiée à partir de documents fiables ?"],
  ['q09', 'La répartition du capital et des droits de vote est-elle cohérente avec les bénéficiaires effectifs déclarés ?'],
  ['q10', 'Un bénéficiaire effectif, dirigeant ou personne liée est-il une personne politiquement exposée (PPE) ?'],
  ['q11', 'Les dirigeants ou bénéficiaires effectifs résident-ils dans un pays différent de celui du siège ou dans une zone présentant un risque accru ?'],
  ['q12', "L'origine des fonds et, lorsque cela est pertinent, l'origine du patrimoine mobilisé sont-elles identifiées et cohérentes avec la situation du client ?"],
  ['q13', "Les opérations habituelles de l'entité sont-elles complexes, atypiques, sans justification économique apparente ou sans cohérence avec son activité ?"],
  ['q14', "L'entité recourt-elle à des intermédiaires, paiements de tiers ou circuits financiers inhabituels qui rendent difficile l'identification du donneur d'ordre ou du bénéficiaire ?"],
].map(([id, label]) => ({ id, label, help: '', active: true, commentRequiredOn: [] }));

const mkQ = (over = {}) => ({ id: 'Q', status: 'draft', questions: BASE, customQuestions: [], answers: {}, createdByUserId: 'u-author', submittedByUserId: null, ...over });

test('questionnaire de base : 14 questions, réponses Oui / Non / N/A', () => {
  assert.equal(allQuestions(mkQ()).length, 14);
  assert.deepEqual(ANSWER_OPTIONS.map(x => [x.value, x.label]), [['yes', 'Oui'], ['no', 'Non'], ['na', 'N/A']]);
});

test('répondre confirme ; un commentaire seul ne confirme pas', () => {
  let a = setAnswer({}, 'q01', 'no');
  assert.deepEqual(a.q01, { answer: 'no', comment: '', confirmed: true });
  a = setComment({}, 'q02', 'Note');
  assert.equal(a.q02.answer, null);
  assert.equal(a.q02.confirmed, false);
});

test('enregistrement partiel possible : la progression reflète les réponses confirmées', () => {
  let a = setAnswer({}, 'q01', 'no'); a = setAnswer(a, 'q02', 'yes'); a = setAnswer(a, 'q03', 'na');
  const p = progress(mkQ(), a);
  assert.equal(p.total, 14); assert.equal(p.confirmed, 3); assert.equal(p.percent, Math.round(3 / 14 * 100));
  assert.deepEqual(p.counts, { yes: 1, no: 1, na: 1 });
});

test('problèmes bloquant la soumission : réponse manquante, à confirmer, commentaire obligatoire', () => {
  const q = mkQ({ questions: BASE.map(x => x.id === 'q02' ? { ...x, commentRequiredOn: ['yes'] } : x) });
  let a = {};
  for (const x of BASE.filter(x => x.id !== 'q02')) a = setAnswer(a, x.id, 'no');
  assert.deepEqual(findProblems(q, a).map(p => p.message), ['Question 2 : réponse manquante']);
  a = setAnswer(a, 'q02', 'yes');
  assert.deepEqual(findProblems(q, a).map(p => p.message), ['Question 2 : commentaire obligatoire']);
  a = setComment(a, 'q02', '   ');
  assert.equal(findProblems(q, a).length, 1, 'un commentaire blanc ne compte pas');
  a = setComment(a, 'q02', 'Filiale à Dubaï');
  assert.equal(findProblems(q, a).length, 0);
  // « Non » et « N/A » ne déclenchent pas la règle prévue pour « Oui »
  assert.equal(findProblems(q, setAnswer(a, 'q02', 'no')).length, 0);
  assert.equal(findProblems(q, setAnswer(a, 'q02', 'na')).length, 0);
});

test('commentaire facultatif par défaut (comme demandé)', () => {
  let a = {}; for (const x of BASE) a = setAnswer(a, x.id, 'yes');
  assert.equal(findProblems(mkQ(), a).length, 0);
});

test('révision : les réponses reprises doivent être reconfirmées', () => {
  const carried = { q01: { answer: 'no', comment: '', confirmed: false }, q02: { answer: 'yes', comment: 'x', confirmed: false } };
  assert.equal(pendingConfirmations(mkQ(), carried).length, 2);
  assert.equal(findProblems(mkQ(), carried).filter(p => p.message.includes('confirmer')).length, 2);
  const all = confirmAllPending(carried);
  assert.equal(pendingConfirmations(mkQ(), all).length, 0);
});

test('questions propres au dossier comptées dans la progression et les contrôles', () => {
  const q = mkQ({ customQuestions: [{ id: 'x_abcd1234', label: 'Bénéficiaires effectifs étrangers ?', custom: true }] });
  assert.equal(progress(q, {}).total, 15);
  const probs = findProblems(q, {});
  assert.equal(probs.at(-1).message, 'Question 15 : réponse manquante');
});

test('détection des modifications non enregistrées', () => {
  const saved = mkQ({ answers: { q01: { answer: 'no', comment: '', confirmed: true } }, generalComment: '' });
  const same = { answers: JSON.parse(JSON.stringify(saved.answers)), customQuestions: [], generalComment: '' };
  assert.equal(isDirty(saved, same), false);
  assert.equal(isDirty(saved, { ...same, answers: setAnswer(same.answers, 'q01', 'yes') }), true);
  assert.equal(isDirty(saved, { ...same, answers: setComment(same.answers, 'q02', 'x') }), true);
  assert.equal(isDirty(saved, { ...same, generalComment: 'Contexte' }), true);
  assert.equal(isDirty(saved, { ...same, customQuestions: [{ id: 'x_aaaa1111', label: 'Question libre ?', help: '' }] }), true);
  // une entrée vide n'est pas une modification
  assert.equal(isDirty(saved, { ...same, answers: { ...same.answers, q05: { answer: null, comment: '  ', confirmed: false } } }), false);
  assert.deepEqual(compactAnswers({ q05: { answer: null, comment: '', confirmed: true } }), {});
});

test('validation d\'une question propre au dossier', () => {
  assert.match(validateCustomLabel('abc'), /5 caractères/);
  assert.equal(validateCustomLabel('Le client est-il une PPE ?'), '');
  assert.match(validateCustomLabel('le client est-il une ppe ?', [{ label: 'Le client est-il une PPE ?' }]), /existe déjà/);
});

const approver = { role: 'associe', roles: [] };
const collab = { role: 'collaborateur', roles: [] };

test('workflow : validation réservée aux valideurs, jamais à l\'auteur (quatre yeux)', () => {
  const pending = mkQ({ status: 'pending_validation', submittedByUserId: 'u-sub', createdByUserId: 'u-author' });
  assert.equal(canTransition('validate', pending, { userId: 'u-val', member: approver }).ok, true);
  assert.equal(canTransition('validate', pending, { userId: 'u-val', member: collab }).ok, false);
  assert.match(canTransition('validate', pending, { userId: 'u-sub', member: approver }).reason, /quatre yeux/);
  assert.match(canTransition('validate', pending, { userId: 'u-author', member: approver }).reason, /quatre yeux/);
  assert.equal(canTransition('validate', pending, { userId: 'u-sub', member: approver, settings: { approverRoles: ['associe'], allowSelfApproval: true } }).ok, true);
  assert.equal(canTransition('validate', mkQ(), { userId: 'u-val', member: approver }).ok, false);
});

test('workflow : retrait, révision, verrou', () => {
  const pending = mkQ({ status: 'pending_validation', submittedByUserId: 'u-sub' });
  assert.equal(canTransition('withdraw', pending, { userId: 'u-sub', member: collab }).ok, true);
  assert.equal(canTransition('withdraw', pending, { userId: 'u-other', member: collab }).ok, false);
  assert.equal(canTransition('withdraw', pending, { userId: 'u-other', member: approver }).ok, true);
  assert.equal(canTransition('revise', mkQ({ status: 'validated' }), { userId: 'u' }).ok, true);
  assert.equal(canTransition('revise', mkQ({ status: 'validated' }), { userId: 'u', hasOpen: true }).ok, false);
  assert.equal(canTransition('revise', mkQ({ status: 'draft' }), { userId: 'u' }).ok, false);
  for (const s of ['pending_validation', 'validated', 'superseded']) assert.equal(canTransition('save', mkQ({ status: s }), {}).ok, false, `${s} non modifiable`);
});

test('modèle du cabinet : règles de validation', () => {
  assert.deepEqual(validateTemplate(BASE, BASE), []);
  assert.ok(validateTemplate([], BASE).length > 0);
  assert.ok(validateTemplate(BASE.map(q => ({ ...q, active: false })), BASE).some(e => /au moins une question/i.test(e)));
  assert.ok(validateTemplate(BASE.slice(1), BASE).some(e => /supprimée/.test(e)), 'suppression interdite');
  assert.ok(validateTemplate([{ ...BASE[0], label: 'ab' }], []).some(e => /5 caractères/.test(e)));
  assert.ok(validateTemplate([BASE[0], BASE[0]], []).some(e => /double/.test(e)));
});

test('modèle du cabinet : résumé des changements et réordonnancement', () => {
  const after = [...BASE.map(q => q.id === 'q04' ? { ...q, active: false } : q), { id: 'q_new001', label: 'Le client est-il une PPE ?', help: '', active: true, commentRequiredOn: ['yes'] }];
  assert.deepEqual(describeTemplateChanges(BASE, after), ['Désactivée : « ' + BASE[3].label + ' »', 'Ajout : « Le client est-il une PPE ? »']);
  assert.equal(templatesDiffer(BASE, BASE.map(q => ({ ...q }))), false);
  assert.equal(templatesDiffer(BASE, after), true);
  const moved = moveItem(BASE, 0, 1);
  assert.equal(moved[1].id, 'q01');
  assert.ok(describeTemplateChanges(BASE, moved).includes('Ordre des questions modifié'));
  assert.equal(moveItem(BASE, 0, -1), BASE);
});

test('journal : libellés lisibles', () => {
  const e = describeEvent({ event_type: 'ANSWERS_SAVED', details: { changes: [
    { id: 'q02', label: 'Filiales étrangères ?', from: { answer: 'no', comment: '', confirmed: true }, to: { answer: 'yes', comment: 'Dubaï', confirmed: true } },
    { id: 'q03', label: 'Pays à risque ?', from: { answer: 'no', comment: '', confirmed: false }, to: { answer: 'no', comment: '', confirmed: true } },
  ], customAdded: ['PPE ?'], customRemoved: [], generalCommentChanged: true } });
  assert.equal(e.label, 'Réponses enregistrées');
  assert.deepEqual(e.lines, ['Filiales étrangères ? — Non → Oui ; commentaire ajouté', 'Pays à risque ? — réponse « Non » confirmée', 'Question ajoutée : PPE ?', 'Commentaire général modifié']);
  assert.equal(describeEvent({ event_type: 'REJECTED', comment: 'Précisez' }).comment, 'Précisez');
});

test('normalisation des lignes SQL', () => {
  const q = normalizeQuestionnaire({ id: '1', case_id: 'c', version_number: 2, status: 'validated', template_version: 1, row_version: 4, questions: BASE, custom_questions: null, answers: null, general_comment: null });
  assert.equal(q.versionNumber, 2); assert.deepEqual(q.customQuestions, []); assert.deepEqual(q.answers, {}); assert.equal(q.generalComment, '');
  assert.equal(normalizeQuestionnaire(null), null);
});
