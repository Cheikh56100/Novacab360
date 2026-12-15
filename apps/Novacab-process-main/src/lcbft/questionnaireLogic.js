/**
 * Logique pure du questionnaire LCB-FT (sans React ni Supabase) : testable avec `node --test`.
 * Les fonctions « problems », « canTransition » et « validate… » sont un miroir UX des règles SQL
 * (migration 20261112_pilotage_lcbft_questionnaire.sql). L'autorité reste la base de données.
 */
import { DEFAULT_SETTINGS } from '../approvalSettings.js';
import { isApprover } from '../approvalSettings.js';

export const ANSWER_OPTIONS = [
  { value: 'yes', label: 'Oui' },
  { value: 'no', label: 'Non' },
  { value: 'na', label: 'N/A' },
];
export const ANSWER_LABEL = Object.fromEntries(ANSWER_OPTIONS.map(o => [o.value, o.label]));

export const Q_STATUS = {
  draft: { label: 'Brouillon', tone: 'neutral' },
  pending_validation: { label: 'En attente de validation', tone: 'amber' },
  validated: { label: 'Validé', tone: 'green' },
  superseded: { label: 'Remplacé', tone: 'neutral' },
};

export const EVENT_LABEL = {
  CREATED: 'Questionnaire créé',
  REVISION_STARTED: 'Révision ouverte',
  ANSWERS_SAVED: 'Réponses enregistrées',
  SUBMITTED: 'Soumis à validation',
  VALIDATED: 'Validé',
  REJECTED: 'Refusé et renvoyé en brouillon',
  WITHDRAWN: 'Soumission retirée',
  SUPERSEDED: 'Remplacé par une version plus récente',
};

export const LIMITS = { label: 400, help: 500, comment: 2000, general: 4000, customMax: 30, templateMax: 80 };

/* ───────── Normalisation des lignes SQL */

export function normalizeQuestionnaire(r) {
  if (!r) return null;
  return {
    id: r.id, caseId: r.case_id, versionNumber: r.version_number, status: r.status,
    templateVersion: r.template_version, rowVersion: r.row_version,
    questions: Array.isArray(r.questions) ? r.questions : [],
    customQuestions: Array.isArray(r.custom_questions) ? r.custom_questions : [],
    answers: r.answers && typeof r.answers === 'object' ? r.answers : {},
    generalComment: r.general_comment || '',
    revisionOf: r.revision_of || null, revisionReason: r.revision_reason || '',
    createdByUserId: r.created_by_user_id, createdByName: r.created_by_name || '',
    submittedAt: r.submitted_at || null, submittedByUserId: r.submitted_by_user_id || null, submittedByName: r.submitted_by_name || '',
    validatedAt: r.validated_at || null, validatedByName: r.validated_by_name || '', validationComment: r.validation_comment || '',
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export function normalizeTemplate(r) {
  if (!r) return null;
  return {
    id: r.id, version: r.version, title: r.title || 'Questionnaire LCB-FT',
    questions: (Array.isArray(r.questions) ? r.questions : []).map(normalizeTemplateQuestion),
    changeNote: r.change_note || '', createdByName: r.created_by_name || '', createdAt: r.created_at,
  };
}

const LEGACY_QUESTION_META = {
  q01: { category: 'entity', questionType: 'risk_factor' },
  q02: { category: 'structure', questionType: 'risk_factor' },
  q03: { category: 'geography', questionType: 'risk_factor' },
  q04: { category: 'operations', questionType: 'risk_factor' },
  q05: { category: 'geography', questionType: 'risk_factor' },
  q06: { category: 'geography', questionType: 'risk_factor' },
  q07: { category: 'structure', questionType: 'risk_factor' },
  q08: { category: 'beneficial_owner', questionType: 'vigilance_control' },
  q09: { category: 'beneficial_owner', questionType: 'vigilance_control' },
  q10: { category: 'beneficial_owner', questionType: 'risk_factor' },
  q11: { category: 'directors', questionType: 'risk_factor' },
  q12: { category: 'operations', questionType: 'vigilance_control' },
  q13: { category: 'operations', questionType: 'risk_factor' },
  q14: { category: 'operations', questionType: 'risk_factor' },
};

export function normalizeTemplateQuestion(q = {}) {
  const legacy = LEGACY_QUESTION_META[q.id] || { category: 'entity', questionType: 'risk_factor' };
  return {
    id: String(q.id || ''), label: String(q.label || ''), help: String(q.help || ''),
    active: q.active !== false,
    commentRequiredOn: Array.isArray(q.commentRequiredOn) ? q.commentRequiredOn.filter(x => ['yes', 'no', 'na'].includes(x)) : [],
    category: q.category || legacy.category,
    questionType: q.question_type || q.questionType || legacy.questionType,
  };
}

/* ───────── Questionnaire d'un dossier */

export const allQuestions = q => [...(q?.questions || []), ...(q?.customQuestions || [])];
export const isEditable = q => q?.status === 'draft';

export function emptyAnswer() { return { answer: null, comment: '', confirmed: false }; }

/** Choisir une réponse la confirme ; la rechoisir la même ne change rien. */
export function setAnswer(answers, id, value) {
  const cur = answers[id] || emptyAnswer();
  return { ...answers, [id]: { ...cur, answer: value, confirmed: true } };
}
export function setComment(answers, id, comment) {
  const cur = answers[id] || emptyAnswer();
  return { ...answers, [id]: { ...cur, comment } };
}
export function confirmAnswer(answers, id) {
  const cur = answers[id];
  return cur?.answer ? { ...answers, [id]: { ...cur, confirmed: true } } : answers;
}
/** Reconfirme toutes les réponses reprises d'une version précédente et inchangées. */
export function confirmAllPending(answers) {
  const out = { ...answers };
  for (const [id, a] of Object.entries(answers)) if (a?.answer && !a.confirmed) out[id] = { ...a, confirmed: true };
  return out;
}
export const pendingConfirmations = (q, answers) => allQuestions(q).filter(x => answers[x.id]?.answer && !answers[x.id].confirmed);

/** Retire les entrées vides pour comparer à ce que renvoie la base. */
export function compactAnswers(answers) {
  const out = {};
  for (const [id, a] of Object.entries(answers || {})) {
    const comment = String(a?.comment || '').trim();
    if (a?.answer || comment) out[id] = { answer: a.answer || null, comment, confirmed: Boolean(a.answer && a.confirmed) };
  }
  return out;
}

const sameAnswer = (a, b) => (a?.answer || null) === (b?.answer || null) && String(a?.comment || '').trim() === String(b?.comment || '').trim() && Boolean(a?.confirmed) === Boolean(b?.confirmed);

export function isDirty(saved, draft) {
  const a = compactAnswers(saved.answers), b = compactAnswers(draft.answers);
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) if (!sameAnswer(a[id], b[id])) return true;
  const ca = (saved.customQuestions || []).map(x => `${x.id}|${x.label}|${x.help || ''}`).join('\n');
  const cb = (draft.customQuestions || []).map(x => `${x.id}|${x.label}|${x.help || ''}`).join('\n');
  return ca !== cb || (saved.generalComment || '') !== (draft.generalComment || '');
}

export function progress(q, answers) {
  const qs = allQuestions(q);
  const total = qs.length;
  const answered = qs.filter(x => answers[x.id]?.answer).length;
  const confirmed = qs.filter(x => answers[x.id]?.answer && answers[x.id].confirmed).length;
  const counts = { yes: 0, no: 0, na: 0 };
  for (const x of qs) { const v = answers[x.id]?.answer; if (v) counts[v]++; }
  return { total, answered, confirmed, counts, percent: total ? Math.round((confirmed / total) * 100) : 0 };
}

/** Miroir de public.lcbft_q_problems : [{ id, index, message }] — vide = prêt à être soumis. */
export function findProblems(q, answers) {
  const out = [];
  allQuestions(q).forEach((x, i) => {
    const a = answers[x.id];
    const n = i + 1;
    if (!a?.answer) out.push({ id: x.id, index: n, message: `Question ${n} : réponse manquante` });
    else if (!a.confirmed) out.push({ id: x.id, index: n, message: `Question ${n} : réponse à confirmer` });
    else if ((x.commentRequiredOn || []).includes(a.answer) && !String(a.comment || '').trim()) out.push({ id: x.id, index: n, message: `Question ${n} : commentaire obligatoire` });
  });
  return out;
}

export function newCustomQuestionId() {
  const rnd = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
  return `x_${rnd}`;
}

/** → message d'erreur ou '' */
export function validateCustomLabel(label, existing = []) {
  const v = String(label || '').trim();
  if (v.length < 5) return 'L’intitulé doit comporter au moins 5 caractères.';
  if (v.length > LIMITS.label) return `L’intitulé est limité à ${LIMITS.label} caractères.`;
  if (existing.some(x => x.label.trim().toLowerCase() === v.toLowerCase())) return 'Cette question existe déjà dans ce questionnaire.';
  return '';
}

export function resultCounts(q) {
  const counts = { yes: 0, no: 0, na: 0, missing: 0 };
  for (const x of allQuestions(q)) { const v = q.answers?.[x.id]?.answer; if (v) counts[v]++; else counts.missing++; }
  return counts;
}

/* ───────── Workflow (miroir de public.lcbft_q_transition / lcbft_q_create) */

export function canTransition(action, q, { userId, member, settings = DEFAULT_SETTINGS, hasOpen = false } = {}) {
  const no = reason => ({ ok: false, reason });
  switch (action) {
    case 'save': return q.status === 'draft' ? { ok: true } : no('Seul un brouillon peut être modifié.');
    case 'submit': return q.status === 'draft' ? { ok: true } : no('Seul un brouillon peut être soumis.');
    case 'withdraw':
      if (q.status !== 'pending_validation') return no('Aucune soumission en attente.');
      if (q.submittedByUserId !== userId && !isApprover(member, settings)) return no('Seul l’auteur de la soumission ou un valideur peut la retirer.');
      return { ok: true };
    case 'validate':
    case 'reject':
      if (q.status !== 'pending_validation') return no('Le questionnaire n’est pas en attente de validation.');
      if (!isApprover(member, settings)) return no('Réservé aux associés / experts.');
      if ([q.submittedByUserId, q.createdByUserId].includes(userId) && !settings.allowSelfApproval) return no('Vous ne pouvez pas valider un questionnaire que vous avez saisi ou soumis (contrôle à quatre yeux).');
      return { ok: true };
    case 'revise':
      if (q.status !== 'validated') return no('Seul le questionnaire validé peut être révisé.');
      if (hasOpen) return no('Une révision est déjà en cours.');
      return { ok: true };
    default: return no('Action inconnue.');
  }
}

/* ───────── Modèle du cabinet */

export function newTemplateQuestionId() {
  const rnd = Array.from({ length: 6 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
  return `q_${rnd}`;
}
export const TEMPLATE_CATEGORIES = [
  { value: 'entity', label: 'Vigilance vis-à-vis de l’entité' },
  { value: 'beneficial_owner', label: 'Bénéficiaire effectif' },
  { value: 'shareholders', label: 'Actionnariat' },
  { value: 'directors', label: 'Dirigeants' },
  { value: 'structure', label: 'Structure de l’entité' },
  { value: 'operations', label: 'Vigilance liée aux opérations' },
  { value: 'geography', label: 'Géographie' },
];
export const TEMPLATE_QUESTION_TYPES = [
  { value: 'vigilance_control', label: 'Contrôle de vigilance' },
  { value: 'risk_factor', label: 'Facteur de risque' },
];
export const newTemplateQuestion = () => ({
  id: newTemplateQuestionId(), label: '', help: '', active: true,
  commentRequiredOn: [], category: 'entity', questionType: 'vigilance_control',
});

export function moveItem(list, index, delta) {
  const j = index + delta;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[index], out[j]] = [out[j], out[index]];
  return out;
}

/** Miroir de lcbft_normalize_template_questions + règle « jamais de suppression ». → liste d'erreurs. */
export function validateTemplate(questions, previous = []) {
  const errors = [];
  if (!questions.length) errors.push('Le modèle doit contenir au moins une question.');
  if (questions.length > LIMITS.templateMax) errors.push(`Le modèle est limité à ${LIMITS.templateMax} questions.`);
  const seen = new Set();
  questions.forEach((q, i) => {
    const n = i + 1;
    if (seen.has(q.id)) errors.push(`Question ${n} : identifiant en double.`);
    seen.add(q.id);
    const label = String(q.label || '').trim();
    if (label.length < 5) errors.push(`Question ${n} : intitulé de 5 caractères minimum.`);
    if (label.length > LIMITS.label) errors.push(`Question ${n} : intitulé limité à ${LIMITS.label} caractères.`);
    if (String(q.help || '').length > LIMITS.help) errors.push(`Question ${n} : aide limitée à ${LIMITS.help} caractères.`);
    const legacyMeta = LEGACY_QUESTION_META[q.id];
    const category = q.category || legacyMeta?.category;
    const questionType = q.questionType || q.question_type || legacyMeta?.questionType;
    if (!TEMPLATE_CATEGORIES.some(x => x.value === category)) errors.push(`Question ${n} : rubrique invalide.`);
    if (!TEMPLATE_QUESTION_TYPES.some(x => x.value === questionType)) errors.push(`Question ${n} : type invalide.`);
  });
  if (questions.length && !questions.some(q => q.active)) errors.push('Au moins une question doit rester active.');
  for (const p of previous) if (!seen.has(p.id)) errors.push('Une question existante ne peut pas être supprimée, seulement désactivée.');
  return errors;
}

const trimQ = q => ({
  id: q.id, label: String(q.label || '').trim(), help: String(q.help || '').trim(),
  active: q.active !== false, commentRequiredOn: [...(q.commentRequiredOn || [])].sort(),
  category: q.category || LEGACY_QUESTION_META[q.id]?.category || 'entity',
  question_type: q.questionType || q.question_type || LEGACY_QUESTION_META[q.id]?.questionType || 'risk_factor',
});
export const templatesDiffer = (a, b) => JSON.stringify(a.map(trimQ)) !== JSON.stringify(b.map(trimQ));
export const cleanTemplateQuestions = list => list.map(trimQ);

/** Résumé lisible des différences entre deux versions du modèle. */
export function describeTemplateChanges(before = [], after = []) {
  const prev = new Map(before.map(q => [q.id, trimQ(q)]));
  const out = [];
  after.map(trimQ).forEach(q => {
    const p = prev.get(q.id);
    if (!p) out.push(`Ajout : « ${q.label} »`);
    else {
      if (p.label !== q.label) out.push(`Intitulé modifié : « ${q.label} »`);
      if (p.active !== q.active) out.push(`${q.active ? 'Réactivée' : 'Désactivée'} : « ${q.label} »`);
      if (JSON.stringify(p.commentRequiredOn) !== JSON.stringify(q.commentRequiredOn)) out.push(`Règle de commentaire modifiée : « ${q.label} »`);
      if (p.help !== q.help) out.push(`Aide modifiée : « ${q.label} »`);
      if (p.category !== q.category) out.push(`Rubrique modifiée : « ${q.label} »`);
      if (p.question_type !== q.question_type) out.push(`Type modifié : « ${q.label} »`);
    }
  });
  const beforeIds = before.map(q => q.id), afterIds = after.map(q => q.id);
  const common = afterIds.filter(id => beforeIds.includes(id)), commonBefore = beforeIds.filter(id => afterIds.includes(id));
  if (JSON.stringify(common) !== JSON.stringify(commonBefore)) out.push('Ordre des questions modifié');
  return out;
}

/* ───────── Journal */

export function describeAnswerChange(c) {
  const f = c.from || {}, t = c.to || {};
  const bits = [];
  if ((f.answer || null) !== (t.answer || null)) bits.push(`${ANSWER_LABEL[f.answer] || 'non renseigné'} → ${ANSWER_LABEL[t.answer] || 'non renseigné'}`);
  else if (t.answer && !f.confirmed && t.confirmed) bits.push(`réponse « ${ANSWER_LABEL[t.answer]} » confirmée`);
  if ((f.comment || '') !== (t.comment || '')) bits.push(t.comment ? (f.comment ? 'commentaire modifié' : 'commentaire ajouté') : 'commentaire supprimé');
  return { label: c.label || c.id, text: bits.join(' ; ') || 'modifié' };
}

export function describeEvent(e) {
  const d = e.details || {};
  const lines = [];
  if (e.event_type === 'ANSWERS_SAVED') {
    (d.changes || []).forEach(c => { const x = describeAnswerChange(c); lines.push(`${x.label} — ${x.text}`); });
    (d.customAdded || []).forEach(l => lines.push(`Question ajoutée : ${l}`));
    (d.customRemoved || []).forEach(l => lines.push(`Question retirée : ${l}`));
    if (d.generalCommentChanged) lines.push('Commentaire général modifié');
  }
  if (e.event_type === 'CREATED' || e.event_type === 'REVISION_STARTED') {
    lines.push(`Version ${d.versionNumber} · modèle v${d.templateVersion} · ${d.questionCount} question(s)`);
  }
  if (e.event_type === 'SUPERSEDED' && d.supersededBy) lines.push(`Remplacé par la version ${d.supersededBy}`);
  return { label: EVENT_LABEL[e.event_type] || e.event_type, lines, comment: e.comment || '' };
}
