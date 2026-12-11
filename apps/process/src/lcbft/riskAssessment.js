/**
 * Logique pure de l'évaluation des risques LCB-FT (sans React ni Supabase) : testable avec `node --test`.
 * Principe conservé : aucun barème automatique. Les suggestions et indicateurs ci-dessous aident
 * le professionnel à documenter son analyse ; ils ne fixent jamais un niveau de risque ou de vigilance.
 */
export const RISK_LEVELS = [
  { value: 'low', label: 'Faible' },
  { value: 'moderate', label: 'Modéré' },
  { value: 'high', label: 'Élevé' },
];
export const VIGILANCE_LEVELS = [
  { value: 'simplified', label: 'Simplifiée' },
  { value: 'standard', label: 'Standard' },
  { value: 'enhanced', label: 'Renforcée' },
];
export const FACTOR_IMPACTS = [
  { value: 'aggravating', label: 'Aggravant' },
  { value: 'neutral', label: 'Neutre' },
  { value: 'mitigating', label: 'Atténuant' },
];

export const RISK_AXES = [
  { id: 'localisation', label: 'Localisation', help: 'Pays et territoires concernés par le client, ses flux et ses intervenants.' },
  { id: 'mission', label: 'Mission', help: 'Nature de la mission confiée et conditions d’entrée en relation.' },
  { id: 'activite', label: 'Activité', help: 'Secteur d’activité du client et nature de ses opérations.' },
  { id: 'client', label: 'Client', help: 'Profil, bénéficiaires effectifs et éléments défavorables documentés.' },
];
const AXIS_IDS = RISK_AXES.map(a => a.id);
const axisLabel = id => RISK_AXES.find(a => a.id === id)?.label || id;

// Anciennes catégories (évaluations enregistrées avant la v0.6.9) → axe.
const LEGACY_CATEGORY_AXIS = {
  'Environnement': 'localisation',
  'Relation d’affaires': 'mission',
  'Opérations': 'activite',
  'Profil du client': 'client',
  'Éléments particuliers': 'client',
};

const factor = (id, axis, label, help) => ({ id, axis, category: axisLabel(axis), label, help });

// Trame de départ indicative : le cabinet peut ajouter ses propres facteurs.
// Aucun facteur ne déclenche automatiquement un niveau de risque ou de vigilance.
export const DEFAULT_RISK_FACTORS = [
  // Localisation
  factor('geography', 'localisation', 'Implantation géographique et pays concernés', 'Siège, établissements, filiales, comptes bancaires à l’étranger.'),
  factor('high_risk_country', 'localisation', 'Pays ou territoires à risque ou sous sanctions', 'Rapprochez des listes officielles en vigueur (GAFI, UE, gel des avoirs).'),
  factor('cross_border', 'localisation', 'Flux ou intervenants transfrontaliers', 'Clients, fournisseurs ou financeurs situés hors de France.'),
  // Mission
  factor('relationship', 'mission', 'Objet, nature et modalités de la relation d’affaires', 'Mission récurrente ou ponctuelle, périmètre, cohérence avec le profil du client.'),
  factor('channels', 'mission', 'Conditions d’entrée en relation et modalités d’intervention', 'Entrée à distance, client non rencontré, recommandation, intermédiaire.'),
  factor('fund_origin', 'mission', 'Origine des fonds et du patrimoine', 'Cohérence entre les ressources déclarées et l’activité.'),
  factor('seniority', 'mission', 'Ancienneté et historique de la relation', 'Une relation ancienne et documentée peut atténuer le risque.'),
  // Activité
  factor('activity', 'activite', 'Activité exercée et secteur professionnel', 'Code NAF, exposition du secteur, caractère réglementé.'),
  factor('sensitive_sector', 'activite', 'Secteur sensible (espèces, immobilier, actifs numériques, jeux…)', 'Secteurs reconnus comme exposés au blanchiment ou au financement du terrorisme.'),
  factor('operations', 'activite', 'Nature, volume et cohérence des opérations', 'Opérations inhabituelles, complexes ou sans justification économique apparente.'),
  factor('cash', 'activite', 'Espèces et moyens de paiement atypiques', 'Mouvements d’argent liquide importants, paiements par des tiers.'),
  // Client
  factor('client', 'client', 'Nature, structure et profil du client', 'Forme juridique, taille, ancienneté, cohérence des justificatifs.'),
  factor('ownership', 'client', 'Bénéficiaires effectifs et structure de détention', 'Identification des bénéficiaires effectifs, chaîne de détention.'),
  factor('complex_structure', 'client', 'Structure complexe ou opaque', 'Sociétés écrans, détention en cascade, véhicules sans activité réelle.'),
  factor('ppe', 'client', 'Personne politiquement exposée (PPE) ou proche', 'Dirigeant, bénéficiaire effectif ou proche concerné.'),
  factor('alerts', 'client', 'Incohérences, alertes ou informations défavorables documentées', 'Presse, procédures, déclarations, retards ou refus de communication.'),
];
const DEFAULT_BY_ID = new Map(DEFAULT_RISK_FACTORS.map(f => [f.id, f]));

/* ───────── Niveaux */

export const levelRank = level => (level === 'high' ? 3 : level === 'moderate' ? 2 : level === 'low' ? 1 : 0);
export const levelLabel = level => RISK_LEVELS.find(x => x.value === level)?.label || '';
export const vigilanceLabel = level => VIGILANCE_LEVELS.find(x => x.value === level)?.label || '';
export const impactLabel = impact => FACTOR_IMPACTS.find(x => x.value === impact)?.label || '';

/** 'up' | 'down' | 'same' | null (si l'un des deux niveaux est inconnu). */
export function compareLevels(previous, current) {
  const a = levelRank(previous), b = levelRank(current);
  if (!a || !b) return null;
  return b > a ? 'up' : b < a ? 'down' : 'same';
}

/** Un axe jamais évalué vaut null : il ne doit jamais s'afficher ni s'enregistrer comme « Faible ». */
export const emptyAxisLevels = () => Object.fromEntries(AXIS_IDS.map(id => [id, null]));

export function normalizeAxisLevels(saved) {
  const out = emptyAxisLevels();
  for (const id of AXIS_IDS) if (levelRank(saved?.[id])) out[id] = saved[id];
  return out;
}
export const evaluatedAxesCount = levels => AXIS_IDS.filter(id => levelRank(levels?.[id])).length;
export const isAxisLevelsComplete = levels => evaluatedAxesCount(levels) === AXIS_IDS.length;

/** Niveau le plus élevé parmi les axes évalués (null si aucun). */
export function highestAxisLevel(levels) {
  const max = Math.max(0, ...AXIS_IDS.map(id => levelRank(levels?.[id])));
  return max === 3 ? 'high' : max === 2 ? 'moderate' : max === 1 ? 'low' : null;
}

/* ───────── Facteurs */

export function resolveFactorAxis(f = {}) {
  if (AXIS_IDS.includes(f.axis)) return f.axis;
  if (DEFAULT_BY_ID.has(f.id)) return DEFAULT_BY_ID.get(f.id).axis;
  if (LEGACY_CATEGORY_AXIS[f.category]) return LEGACY_CATEGORY_AXIS[f.category];
  return AXIS_IDS.find(id => axisLabel(id) === f.category) || 'client';
}

/**
 * Reconstruit la liste de travail : trame par défaut + facteurs enregistrés.
 * Les facteurs ajoutés par le cabinet (id hors trame) sont conservés à la réouverture.
 */
export function mergeFactors(saved = []) {
  const list = Array.isArray(saved) ? saved.filter(x => x && x.id) : [];
  const byId = new Map(list.map(x => [x.id, x]));
  const base = DEFAULT_RISK_FACTORS.map(def => {
    const s = byId.get(def.id);
    return s
      ? { ...def, axis: resolveFactorAxis(s), selected: s.selected !== false, impact: s.impact || '', comment: s.comment || '' }
      : { ...def, selected: false, impact: '', comment: '' };
  });
  const custom = list.filter(x => !DEFAULT_BY_ID.has(x.id)).map(s => {
    const axis = resolveFactorAxis(s);
    return { id: s.id, axis, category: s.category || axisLabel(axis), label: String(s.label || '').trim() || s.id,
      help: '', custom: true, selected: true, impact: s.impact || '', comment: s.comment || '' };
  });
  return [...base, ...custom];
}

export function newCustomFactor(axisId, label, now = Date.now()) {
  const text = String(label || '').trim();
  if (!text || !AXIS_IDS.includes(axisId)) return null;
  return { id: `custom-${now}`, axis: axisId, category: axisLabel(axisId), label: text, help: '', custom: true, selected: true, impact: '', comment: '' };
}

/** Facteurs retenus, au format enregistré en base. */
export const serializeFactors = factors => (factors || []).filter(x => x.selected).map(x => ({
  id: x.id, axis: resolveFactorAxis(x), category: x.category, label: x.label,
  impact: x.impact || '', comment: String(x.comment || '').trim(), ...(x.custom ? { custom: true } : {}),
}));

export const axisFactors = (factors, axisId) => (factors || []).filter(x => resolveFactorAxis(x) === axisId);

/**
 * Suggestion INDICATIVE du niveau d'un axe d'après l'impact des facteurs retenus.
 * Retourne null s'il n'y a aucun facteur qualifié. Le professionnel garde la décision.
 */
export function suggestAxisLevel(factors, axisId) {
  const rated = axisFactors(factors, axisId).filter(x => x.selected && x.impact);
  if (!rated.length) return null;
  const score = rated.filter(x => x.impact === 'aggravating').length - rated.filter(x => x.impact === 'mitigating').length;
  return score >= 2 ? 'high' : score === 1 ? 'moderate' : 'low';
}

/* ───────── Indicateurs à examiner (données publiques + questionnaire) */

// Préfixes NAF parfois considérés comme exposés : simple aide à l'examen, jamais un verdict.
export const SENSITIVE_NAF = [
  { prefix: '41.1', label: 'promotion immobilière' },
  { prefix: '68', label: 'activités immobilières' },
  { prefix: '64.2', label: 'sociétés holding' },
  { prefix: '64.9', label: 'autres activités de financement' },
  { prefix: '66', label: 'auxiliaires financiers et d’assurance' },
  { prefix: '92', label: 'jeux de hasard et d’argent' },
  { prefix: '56', label: 'restauration (espèces)' },
  { prefix: '47.77', label: 'commerce de détail d’horlogerie et bijouterie' },
  { prefix: '46.48', label: 'commerce de gros d’horlogerie et bijouterie' },
];

// Questionnaire de base fourni (q01…q06) → facteur à examiner. Toute autre question « Oui » → alertes.
const QUESTION_FACTOR = { q01: 'alerts', q02: 'geography', q03: 'high_risk_country', q04: 'cash', q05: 'geography', q06: 'geography' };

const fmtDate = d => d.toLocaleDateString('fr-FR');

export function buildIndicators({ company = null, questionnaire = null, now = new Date() } = {}) {
  const out = [];
  const add = (id, source, factorId, text) => out.push({ id, source, factorId, axis: DEFAULT_BY_ID.get(factorId)?.axis || 'client', text });

  if (company) {
    if (company.status === 'C') add('pub:ceased', 'public', 'alerts', 'Société déclarée cessée dans le référentiel public.');
    const foreign = company.countryCode || (company.country && !/^france$/i.test(company.country));
    if (foreign) add('pub:foreign', 'public', 'geography', `Siège situé à l’étranger${company.country ? ` (${company.country})` : ''}.`);
    const naf = String(company.nafCode || '');
    const hit = naf && SENSITIVE_NAF.find(x => naf.startsWith(x.prefix));
    if (hit) add('pub:naf', 'public', 'sensitive_sector', `Code NAF ${naf} (${hit.label}) : secteur parfois jugé exposé, à apprécier.`);
    const created = company.creationDate ? new Date(company.creationDate) : null;
    if (created && !Number.isNaN(created.getTime())) {
      const limit = new Date(now); limit.setFullYear(limit.getFullYear() - 1);
      if (created > limit && created <= now) add('pub:recent', 'public', 'client', `Société créée le ${fmtDate(created)} (moins de 12 mois).`);
    }
    if (Array.isArray(company.leaders) && company.leaders.length === 0) add('pub:leaders', 'public', 'ownership', 'Aucun dirigeant publié dans le référentiel : à identifier avec les justificatifs.');
  }

  if (questionnaire) {
    const questions = [...(questionnaire.questions || []), ...(questionnaire.customQuestions || [])];
    for (const q of questions) {
      const a = questionnaire.answers?.[q.id];
      if (a?.answer !== 'yes') continue;
      const comment = String(a.comment || '').trim();
      add(`q:${q.id}`, 'questionnaire', QUESTION_FACTOR[q.id] || 'alerts',
        `Questionnaire v${questionnaire.versionNumber} — « ${q.label} » : Oui.${comment ? ` ${comment}` : ''}`);
    }
  }
  return out;
}

export const isIndicatorApplied = (factors, indicator) =>
  (factors || []).some(f => f.id === indicator.factorId && f.selected && String(f.comment || '').includes(indicator.text));

/** Retient le facteur lié et y verse le constat factuel. N'attribue ni impact ni niveau. */
export function applyIndicator(factors, indicator) {
  return (factors || []).map(f => {
    if (f.id !== indicator.factorId) return f;
    if (isIndicatorApplied([f], indicator)) return f;
    const comment = f.comment?.trim() ? `${f.comment.trim()}\n${indicator.text}` : indicator.text;
    return { ...f, selected: true, comment };
  });
}

/* ───────── Cohérence et validation */

/** Avertissements non bloquants affichés avant l'enregistrement. */
export function coherenceWarnings({ riskLevel, vigilanceLevel, axisLevels } = {}) {
  const out = [];
  const top = highestAxisLevel(axisLevels);
  if (levelRank(riskLevel) && top && levelRank(riskLevel) < levelRank(top)) {
    out.push({ id: 'below-axis', message: `Le niveau global (${levelLabel(riskLevel)}) est inférieur au niveau le plus élevé d’un axe (${levelLabel(top)}) : expliquez-le dans la motivation.` });
  }
  if (riskLevel === 'high' && vigilanceLevel === 'standard') {
    out.push({ id: 'high-standard', message: 'Risque élevé avec vigilance standard : vérifiez que ce choix est justifié dans la motivation.' });
  }
  if (vigilanceLevel === 'simplified' && riskLevel === 'moderate') {
    out.push({ id: 'moderate-simplified', message: 'La vigilance simplifiée est en principe réservée aux situations de risque faible : justifiez-la.' });
  }
  return out;
}

export function validateRiskAssessment(input) {
  const errors = [];
  if (!input.questionnaireId) errors.push('Aucun questionnaire validé n’est associé à cette évaluation.');
  if (!RISK_LEVELS.some(x => x.value === input.riskLevel)) errors.push('Sélectionnez un niveau de risque.');
  if (!VIGILANCE_LEVELS.some(x => x.value === input.vigilanceLevel)) errors.push('Sélectionnez un niveau de vigilance.');
  if (!input.justification?.trim()) errors.push('La motivation de la décision est obligatoire.');
  const selected = Array.isArray(input.factors) ? input.factors.filter(x => x.selected !== false) : [];
  if (!selected.some(x => (x.comment || '').trim())) errors.push('Documentez au moins un facteur retenu avec un commentaire.');
  else if (selected.some(x => !FACTOR_IMPACTS.some(i => i.value === x.impact))) {
    errors.push('Précisez l’impact (aggravant, neutre ou atténuant) de chaque facteur retenu.');
  }
  if (!isAxisLevelsComplete(input.axisLevels)) errors.push('Évaluez les quatre axes : localisation, mission, activité et client.');
  if (input.riskLevel === 'high' && input.vigilanceLevel === 'simplified') {
    errors.push('Un risque élevé est incompatible avec une vigilance simplifiée.');
  }
  return errors;
}
