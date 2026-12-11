// Novacab Compta — DOSSIERS À SUIVRE : logique pure (sans React ni Supabase), testée par `npm test`.
// Règle de conception : Novacab suit, organise, mesure et alerte. Il ne réalise pas les prestations métiers.
import { addDays, daysBetween, todayStr } from './missionsLogic.js';

// ---------------------------------------------------------------------------
// Référentiels
// ---------------------------------------------------------------------------
export const FLAG_CATEGORIES = {
  controle_fiscal: { label: 'Contrôle fiscal', famille: 'Contrôles' },
  controle_social: { label: 'Contrôle social (URSSAF…)', famille: 'Contrôles' },
  controle_autre: { label: 'Autre contrôle administratif', famille: 'Contrôles' },
  lcb_ft: { label: 'LCB-FT (blanchiment)', famille: 'LCB-FT', restreint: true },
  paiement: { label: 'Paiement des honoraires', famille: 'Financier' },
  relation_client: { label: 'Relation client', famille: 'Relation client' },
  production: { label: 'Production / pièces', famille: 'Production' },
  juridique: { label: 'Juridique / conformité', famille: 'Conformité' },
  continuite: { label: 'Continuité d’exploitation', famille: 'Conformité' },
  deontologie: { label: 'Déontologie / lettre de mission', famille: 'Conformité' },
  autre: { label: 'Autre point de vigilance', famille: 'Autre' },
};

export const FLAG_SEVERITIES = {
  info: { label: 'Information', rank: 3, weight: 0.5, help: 'À noter, aucune action requise.' },
  vigilance: { label: 'Vigilance', rank: 2, weight: 2, help: 'À surveiller, action à planifier.' },
  elevee: { label: 'Élevée', rank: 1, weight: 4, help: 'Plan de régularisation obligatoire avec échéance.' },
  critique: { label: 'Critique', rank: 0, weight: 8, help: 'Escalade à l’associé ou à la direction, suivi rapproché.' },
};
export const severityRank = g => FLAG_SEVERITIES[g]?.rank ?? 9;

export const FLAG_STATUSES = { ouvert: 'Ouvert', plan_en_cours: 'Plan en cours', surveille: 'Sous surveillance', regularise: 'Régularisé', clos: 'Clos' };
export const OPEN_FLAG_STATUSES = ['ouvert', 'plan_en_cours', 'surveille'];
export const isOpenFlag = f => OPEN_FLAG_STATUSES.includes(f?.statut);
export const ACTION_STATUSES = { a_faire: 'À faire', en_cours: 'En cours', fait: 'Fait', abandonne: 'Abandonné' };

export const PAYMENT_STATES = {
  inconnu: { label: 'Aucune facture suivie', tone: 'grey' },
  bon: { label: 'Bon payeur', tone: 'green' },
  lent: { label: 'Payeur lent', tone: 'amber' },
  impayes: { label: 'Impayés', tone: 'red' },
  risque: { label: 'Risque de perte', tone: 'red' },
};
export const COMPLEXITY = { simple: 'Simple', moyenne: 'Moyenne', complexe: 'Complexe' };
export const COOPERATION = { reactif: 'Réactif', a_relancer: 'À relancer', difficile: 'Difficile' };
export const RISK_BANDS = {
  sain: { label: 'Sain', tone: 'green' },
  a_surveiller: { label: 'À surveiller', tone: 'blue' },
  sensible: { label: 'Sensible', tone: 'amber' },
  critique: { label: 'Critique', tone: 'red' },
};

// Seuils (jours / montants) — ajustables selon les règles internes du cabinet.
export const FOLLOW_THRESHOLDS = {
  payLate: 1,            // facture échue : payeur lent dès N jour(s) de retard
  payLateWarn: 30,       // impayé à vigilance
  payLateHigh: 60,       // impayé à gravité élevée
  payLateCritical: 90,   // impayé critique
  avgDelayLate: 15,      // retard moyen de règlement (jours) à partir duquel le client est « lent »
  docLateWarn: 30,       // pièces manquantes en retard (vigilance)
  docLateHigh: 60,       // (élevée)
  closingLateHigh: 30,   // bilan en retard (élevée)
  overrunRatio: 1.5,     // temps réel / temps prévu
  overrunMinMinutes: 180,
  escalateCritical: 7,   // point critique sans plan depuis N jours
  escalateHigh: 15,      // point élevé sans plan depuis N jours
};

// ---------------------------------------------------------------------------
// Plans de régularisation types (propositions à adapter par le collaborateur).
// Ce sont des trames de travail internes, pas des délais ou obligations légales garantis :
// le cabinet doit les valider et les adapter à ses procédures.
// offset = jours après l'ouverture du plan.
// ---------------------------------------------------------------------------
export const PLAYBOOKS = {
  controle_fiscal: [
    { libelle: 'Accuser réception de l’avis et noter les dates et délais de réponse', offset: 2 },
    { libelle: 'Informer le client et l’associé responsable', offset: 3 },
    { libelle: 'Désigner un référent et lister les pièces demandées', offset: 5 },
    { libelle: 'Collecter les pièces auprès du client', offset: 12 },
    { libelle: 'Contrôler la cohérence avec les déclarations et préparer la réponse', offset: 20 },
    { libelle: 'Faire valider la réponse par l’associé puis la transmettre', offset: 25 },
  ],
  controle_social: [
    { libelle: 'Accuser réception de l’avis de contrôle et noter les délais', offset: 2 },
    { libelle: 'Informer le client et l’associé responsable', offset: 3 },
    { libelle: 'Rassembler registre du personnel, bulletins, DSN et contrats concernés', offset: 10 },
    { libelle: 'Vérifier les points sensibles (assiette, exonérations, avantages en nature)', offset: 18 },
    { libelle: 'Faire valider le dossier de réponse et le transmettre', offset: 24 },
  ],
  controle_autre: [
    { libelle: 'Identifier l’organisme, l’objet du contrôle et les délais', offset: 2 },
    { libelle: 'Informer le client et l’associé responsable', offset: 3 },
    { libelle: 'Collecter et contrôler les pièces demandées', offset: 14 },
    { libelle: 'Valider et transmettre la réponse', offset: 21 },
  ],
  lcb_ft: [
    { libelle: 'Saisir le référent LCB-FT du cabinet', offset: 1 },
    { libelle: 'Actualiser l’identification du client et des bénéficiaires effectifs', offset: 7 },
    { libelle: 'Actualiser la connaissance de la relation d’affaires et l’origine des fonds', offset: 10 },
    { libelle: 'Évaluer et documenter le niveau de risque', offset: 14 },
    { libelle: 'Décider avec le référent des suites à donner (examen renforcé, éventuelle déclaration)', offset: 21 },
  ],
  paiement: [
    { libelle: 'Relancer le client par écrit (rappel des factures échues)', offset: 3 },
    { libelle: 'Appeler le client et convenir d’une date ou d’un échéancier', offset: 10 },
    { libelle: 'Envoyer une mise en demeure si aucun règlement', offset: 21 },
    { libelle: 'Point avec l’associé : suspension de mission, recouvrement ou rupture', offset: 30 },
  ],
  relation_client: [
    { libelle: 'Qualifier le problème (délais, communication, désaccord) et le documenter', offset: 3 },
    { libelle: 'Organiser un rendez-vous avec le client et l’associé', offset: 10 },
    { libelle: 'Formaliser les engagements réciproques (pièces, délais, interlocuteur)', offset: 14 },
    { libelle: 'Faire le point à 30 jours et décider de la suite', offset: 30 },
  ],
  production: [
    { libelle: 'Lister les pièces et informations manquantes', offset: 2 },
    { libelle: 'Relancer le client avec une date limite', offset: 5 },
    { libelle: 'Planifier une session de collecte avec le client', offset: 12 },
    { libelle: 'Réévaluer le planning de production et prévenir l’associé si besoin', offset: 20 },
  ],
  juridique: [
    { libelle: 'Identifier l’obligation concernée et sa date limite', offset: 2 },
    { libelle: 'Réunir les éléments nécessaires auprès du client', offset: 10 },
    { libelle: 'Réaliser la formalité (hors Novacab) et en conserver la preuve', offset: 20 },
    { libelle: 'Mettre à jour le suivi juridique dans Novacab', offset: 22 },
  ],
  continuite: [
    { libelle: 'Rassembler les indicateurs de situation (trésorerie, capitaux propres, dettes)', offset: 5 },
    { libelle: 'Informer l’associé et évaluer les obligations du cabinet et du dirigeant', offset: 10 },
    { libelle: 'Rencontrer le dirigeant et formaliser les mesures envisagées', offset: 20 },
    { libelle: 'Tracer l’information donnée et décider des suites', offset: 30 },
  ],
  deontologie: [
    { libelle: 'Vérifier la lettre de mission et son périmètre', offset: 5 },
    { libelle: 'Régulariser (avenant, signature) ou documenter l’écart', offset: 15 },
    { libelle: 'Faire valider par l’associé', offset: 20 },
  ],
  autre: [
    { libelle: 'Qualifier le point et définir l’objectif de régularisation', offset: 3 },
    { libelle: 'Définir les actions et les responsables', offset: 7 },
    { libelle: 'Faire le point sur l’avancement', offset: 21 },
  ],
};

/** Plan proposé pour un point : étapes datées à partir de `startDate`. */
export function planFromPlaybook(categorie, startDate = todayStr(), responsableId = null) {
  const steps = PLAYBOOKS[categorie] || PLAYBOOKS.autre;
  return steps.map((s, i) => ({ ordre: i + 1, libelle: s.libelle, echeance: addDays(startDate, s.offset), responsable_id: responsableId, statut: 'a_faire' }));
}

// ---------------------------------------------------------------------------
// Points de vigilance : état, plan, transitions
// ---------------------------------------------------------------------------
export function flagState(f, today = todayStr()) {
  if (!isOpenFlag(f)) return { state: 'closed', days: 0 };
  if (f.echeance && f.echeance < today) return { state: 'late', days: daysBetween(f.echeance, today) };
  return { state: 'ok', days: 0 };
}

export function planProgress(actions = [], today = todayStr()) {
  const live = actions.filter(a => a.statut !== 'abandonne');
  const done = live.filter(a => a.statut === 'fait').length;
  const late = live.filter(a => a.statut !== 'fait' && a.echeance && a.echeance < today).length;
  return { total: live.length, done, late, pct: live.length ? Math.round((done / live.length) * 100) : 0 };
}

/** Un point élevé ou critique doit avoir un plan ; sinon alerte d'escalade après un délai. */
export function needsEscalation(f, actions = [], today = todayStr()) {
  if (!isOpenFlag(f) || !['elevee', 'critique'].includes(f.gravite)) return false;
  if (actions.some(a => a.statut !== 'abandonne')) return false;
  const age = daysBetween(String(f.created_at || today).slice(0, 10), today) ?? 0;
  return age >= (f.gravite === 'critique' ? FOLLOW_THRESHOLDS.escalateCritical : FOLLOW_THRESHOLDS.escalateHigh);
}

const hist = (f, entry) => [...(Array.isArray(f.historique) ? f.historique : []), entry];

/**
 * Transitions d'un point. Retourne { ok, patch } ou { ok:false, error }.
 * actions : 'start_plan' | 'watch' | 'regularize' | 'close' | 'reopen' | 'regravity'
 */
export function transitionFlag(f, action, input = {}, ctx = {}) {
  const today = ctx.today || todayStr();
  const actions = ctx.actions || [];
  const by = ctx.by || null;
  const entry = (label, comment) => ({ date: today, at: new Date().toISOString(), by, label, comment: comment || '' });
  const live = actions.filter(a => a.statut !== 'abandonne');

  switch (action) {
    case 'start_plan':
      if (!isOpenFlag(f)) return { ok: false, error: 'Ce point est déjà régularisé ou clos.' };
      if (!live.length) return { ok: false, error: 'Ajoutez au moins une étape au plan de régularisation.' };
      return { ok: true, patch: { statut: 'plan_en_cours', historique: hist(f, entry('Plan de régularisation lancé', input.comment)) } };
    case 'watch':
      if (!isOpenFlag(f)) return { ok: false, error: 'Ce point est déjà régularisé ou clos.' };
      if (['elevee', 'critique'].includes(f.gravite) && !live.length) return { ok: false, error: 'Un point de gravité élevée ou critique ne peut pas être mis sous surveillance sans plan.' };
      if (!String(input.comment || '').trim()) return { ok: false, error: 'Indiquez pourquoi le point est mis sous surveillance.' };
      return { ok: true, patch: { statut: 'surveille', historique: hist(f, entry('Mis sous surveillance', input.comment)) } };
    case 'regularize': {
      if (!isOpenFlag(f)) return { ok: false, error: 'Ce point est déjà régularisé ou clos.' };
      if (!String(input.resolution || '').trim()) return { ok: false, error: 'Indiquez comment la situation a été régularisée.' };
      if (live.some(a => a.statut !== 'fait')) return { ok: false, error: 'Toutes les étapes du plan doivent être faites ou abandonnées.' };
      if (input.date && input.date > today) return { ok: false, error: 'La date de régularisation ne peut pas être dans le futur.' };
      const date = input.date || today;
      return { ok: true, patch: { statut: 'regularise', resolution: String(input.resolution).trim(), date_regularisation: date, historique: hist(f, entry('Point régularisé', input.resolution)) } };
    }
    case 'close':
      if (f.statut !== 'regularise') return { ok: false, error: 'Seul un point régularisé peut être clos.' };
      return { ok: true, patch: { statut: 'clos', historique: hist(f, entry('Point clos', input.comment)) } };
    case 'reopen':
      if (isOpenFlag(f)) return { ok: false, error: 'Ce point est déjà ouvert.' };
      if (!String(input.comment || '').trim()) return { ok: false, error: 'Indiquez pourquoi le point est rouvert.' };
      return { ok: true, patch: { statut: 'ouvert', date_regularisation: null, resolution: null, historique: hist(f, entry('Point rouvert', input.comment)) } };
    case 'regravity':
      if (!FLAG_SEVERITIES[input.gravite]) return { ok: false, error: 'Gravité inconnue.' };
      if (input.gravite === f.gravite) return { ok: false, error: 'La gravité est inchangée.' };
      if (!String(input.comment || '').trim()) return { ok: false, error: 'Indiquez le motif du changement de gravité.' };
      return { ok: true, patch: { gravite: input.gravite, historique: hist(f, entry(`Gravité : ${FLAG_SEVERITIES[f.gravite]?.label} → ${FLAG_SEVERITIES[input.gravite].label}`, input.comment)) } };
    default:
      return { ok: false, error: 'Action inconnue.' };
  }
}

// ---------------------------------------------------------------------------
// Score de risque d'un dossier : transparent (la liste des raisons est fournie)
// ---------------------------------------------------------------------------
export function riskScore(flags = [], actionsByFlag = new Map(), today = todayStr()) {
  const open = flags.filter(isOpenFlag);
  let score = 0;
  const reasons = [];
  for (const f of open) {
    const w = FLAG_SEVERITIES[f.gravite]?.weight ?? 0;
    score += w;
    if (flagState(f, today).state === 'late') { score += 2; reasons.push(`« ${f.titre} » : échéance dépassée`); }
    if (needsEscalation(f, actionsByFlag.get(String(f.id)) || [], today)) { score += 2; reasons.push(`« ${f.titre} » : aucun plan de régularisation`); }
  }
  const hasCritical = open.some(f => f.gravite === 'critique');
  let band = score >= 12 ? 'critique' : score >= 6 ? 'sensible' : score >= 2 ? 'a_surveiller' : 'sain';
  if (hasCritical) band = 'critique';
  if (hasCritical) reasons.unshift('Au moins un point critique ouvert');
  return { score, band, reasons, open: open.length };
}

// ---------------------------------------------------------------------------
// Honoraires : le client paie-t-il le cabinet ?
// ---------------------------------------------------------------------------
export const invoiceBalance = i => Math.max(0, Math.round(((Number(i.montant_ttc) || 0) - (Number(i.montant_regle) || 0)) * 100) / 100);

export function invoiceState(i, today = todayStr()) {
  if (i.statut === 'annulee') return { state: 'annulee', days: 0 };
  if (i.statut === 'irrecouvrable') return { state: 'irrecouvrable', days: 0 };
  if (invoiceBalance(i) === 0) return { state: 'soldee', days: 0 };
  if (i.statut === 'litige') return { state: 'litige', days: Math.max(0, daysBetween(i.date_echeance, today) ?? 0) };
  if (i.date_echeance && i.date_echeance < today) return { state: 'echue', days: daysBetween(i.date_echeance, today) };
  return { state: 'a_echoir', days: 0 };
}

export function feeSummary(invoices = [], today = todayStr()) {
  const T = FOLLOW_THRESHOLDS;
  const live = invoices.filter(i => i.statut !== 'annulee');
  let encours = 0, echu = 0, maxLate = 0, nbEchues = 0, litiges = 0, irrecouvrables = 0, relances = 0;
  const delays = [];
  for (const i of live) {
    const st = invoiceState(i, today);
    const bal = invoiceBalance(i);
    if (st.state === 'irrecouvrable') { irrecouvrables += 1; continue; }
    if (['echue', 'litige', 'a_echoir'].includes(st.state)) encours += bal;
    if (st.state === 'echue' || (st.state === 'litige' && st.days > 0)) { echu += bal; nbEchues += 1; maxLate = Math.max(maxLate, st.days); relances += i.nb_relances || 0; }
    if (st.state === 'litige') litiges += 1;
    if (st.state === 'soldee' && i.date_dernier_reglement && i.date_echeance) delays.push(daysBetween(i.date_echeance, i.date_dernier_reglement));
  }
  const avgDelay = delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) : null;
  let etat = 'inconnu';
  if (live.length) {
    if (irrecouvrables || litiges || maxLate > T.payLateCritical) etat = 'risque';
    else if (maxLate > T.payLateWarn) etat = 'impayes';
    else if (nbEchues > 0 || (avgDelay !== null && avgDelay >= T.avgDelayLate)) etat = 'lent';
    else etat = 'bon';
  }
  const r2 = n => Math.round(n * 100) / 100;
  return { etat, total: live.length, encours: r2(encours), echu: r2(echu), nbEchues, maxLate, avgDelay, litiges, irrecouvrables, relances };
}

// ---------------------------------------------------------------------------
// Envers le cabinet : pièces et réactivité
// ---------------------------------------------------------------------------
export function pieceBehaviour(docs = [], missions = [], today = todayStr()) {
  const scope = docs.filter(d => d.statut !== 'non_applicable');
  const missing = scope.filter(d => d.statut === 'manquant' || (d.statut === 'attendu' && d.date_attendue && d.date_attendue < today));
  const refused = scope.filter(d => d.statut === 'refuse');
  const maxLate = missing.reduce((m, d) => Math.max(m, d.date_attendue ? Math.max(0, daysBetween(d.date_attendue, today) ?? 0) : 0), 0);
  const relances = missing.reduce((s, d) => s + (d.nb_relances || 0), 0);
  const received = scope.filter(d => ['recu', 'controle', 'refuse'].includes(d.statut));
  const onTime = received.filter(d => d.date_reception && d.date_attendue && d.date_reception <= d.date_attendue).length;
  const waitingClient = missions.filter(m => m.statut === 'en_attente' && ['client', 'documents', 'informations'].includes(m.attente_motif));
  let etat = 'inconnu';
  if (scope.length) {
    if (missing.length && (maxLate > FOLLOW_THRESHOLDS.docLateWarn || relances >= 3)) etat = 'defaillant';
    else if (missing.length || refused.length || waitingClient.length) etat = 'a_relancer';
    else etat = 'regulier';
  }
  return { etat, total: scope.length, missing: missing.length, refused: refused.length, maxLate, relances, onTimePct: received.length ? Math.round(onTime / received.length * 100) : null, waitingClient: waitingClient.length };
}
export const PIECE_STATES = {
  inconnu: { label: 'Aucune pièce suivie', tone: 'grey' },
  regulier: { label: 'Fournit ses pièces', tone: 'green' },
  a_relancer: { label: 'À relancer', tone: 'amber' },
  defaillant: { label: 'Pièces en défaut', tone: 'red' },
};

// ---------------------------------------------------------------------------
// Envers son entreprise : obligations à jour ou non
// ---------------------------------------------------------------------------
const TAX_DONE = ['transmise', 'paiement_suivi', 'cloturee'];
const LEGAL_OBLIGATIONS = ['Approbation des comptes', 'Dépôt des comptes annuels', 'Déclaration des bénéficiaires effectifs'];

export function companyObligations({ closings = [], taxes = [], missions = [] } = {}, today = todayStr()) {
  const items = [];
  const lateClosings = closings.filter(c => !['valide', 'depose'].includes(c.statut) && c.date_previsionnelle_sortie && c.date_previsionnelle_sortie < today);
  items.push({ id: 'bilan', label: 'Bilans et liasses', state: lateClosings.length ? 'retard' : closings.length ? 'ok' : 'na', detail: lateClosings.length ? `${lateClosings.length} bilan(s) en retard (jusqu’à ${Math.max(...lateClosings.map(c => daysBetween(c.date_previsionnelle_sortie, today)))} j)` : closings.length ? 'À jour' : 'Aucun suivi' });

  const lateTax = taxes.filter(t => !TAX_DONE.includes(t.statut) && t.date_echeance && t.date_echeance < today);
  items.push({ id: 'declarations', label: 'Déclarations fiscales', state: lateTax.length ? 'retard' : taxes.length ? 'ok' : 'na', detail: lateTax.length ? `${lateTax.length} déclaration(s) échue(s) non transmise(s)` : taxes.length ? 'Transmises dans les délais suivis' : 'Aucun suivi' });

  const unpaidTax = taxes.filter(t => ['transmise', 'paiement_suivi'].includes(t.statut) && t.date_echeance && t.date_echeance < today && (Number(t.montant_du) || 0) > (Number(t.montant_paye) || 0));
  const unpaidSum = unpaidTax.reduce((s, t) => s + (Number(t.montant_du) || 0) - (Number(t.montant_paye) || 0), 0);
  items.push({ id: 'paiements_fiscaux', label: 'Paiement des impôts', state: unpaidTax.length ? 'attention' : taxes.some(t => t.montant_du) ? 'ok' : 'na', detail: unpaidTax.length ? `${unpaidTax.length} paiement(s) non constaté(s) · ${Math.round(unpaidSum).toLocaleString('fr-FR')} €` : taxes.some(t => t.montant_du) ? 'Aucun impayé constaté' : 'Aucun suivi' });

  const legal = missions.filter(m => m.espace === 'juridique' && LEGAL_OBLIGATIONS.includes(m.categorie) && ['a_demarrer', 'en_cours', 'en_attente', 'realisee'].includes(m.statut));
  const lateLegal = legal.filter(m => m.echeance && m.echeance < today);
  items.push({ id: 'juridique', label: 'Obligations juridiques (comptes, BE)', state: lateLegal.length ? 'retard' : legal.length ? 'attention' : 'na', detail: lateLegal.length ? `${lateLegal.length} formalité(s) en retard` : legal.length ? `${legal.length} formalité(s) en cours` : 'Aucune formalité suivie' });

  const worst = items.some(i => i.state === 'retard') ? 'retard' : items.some(i => i.state === 'attention') ? 'attention' : items.every(i => i.state === 'na') ? 'na' : 'ok';
  return { items, etat: worst };
}
export const OBLIGATION_STATES = { ok: { label: 'À jour', tone: 'green' }, attention: { label: 'À surveiller', tone: 'amber' }, retard: { label: 'En retard', tone: 'red' }, na: { label: 'Non suivi', tone: 'grey' } };

// ---------------------------------------------------------------------------
// Profil : complexité et coopération (calculées, ajustables par le cabinet)
// ---------------------------------------------------------------------------
export function complexityAuto({ missions = [], timeEntries = [], flags = [] } = {}) {
  const T = FOLLOW_THRESHOLDS;
  let pts = 0; const reasons = [];
  const planned = missions.reduce((s, m) => s + (m.temps_prevu_minutes || 0), 0);
  const spent = timeEntries.reduce((s, e) => s + (e.minutes || 0), 0);
  if (planned > 0 && spent > planned * 2) { pts += 2; reasons.push('Temps passé supérieur au double du prévu'); }
  else if (planned > 0 && spent > planned * T.overrunRatio) { pts += 1; reasons.push('Temps passé nettement supérieur au prévu'); }
  const retours = missions.reduce((s, m) => s + (m.nb_retours || 0), 0);
  if (retours >= 3) { pts += 1; reasons.push(`${retours} renvois en correction`); }
  if (flags.filter(isOpenFlag).some(f => ['elevee', 'critique'].includes(f.gravite))) { pts += 1; reasons.push('Point(s) de gravité élevée ou critique ouvert(s)'); }
  if (flags.filter(isOpenFlag).length >= 3) { pts += 1; reasons.push('Plusieurs points ouverts'); }
  return { level: pts >= 3 ? 'complexe' : pts >= 1 ? 'moyenne' : 'simple', points: pts, reasons, planned, spent };
}

export function cooperationAuto(pieces) {
  if (pieces.etat === 'inconnu') return { level: null, reasons: [] };
  const reasons = [];
  if (pieces.relances >= 3) reasons.push(`${pieces.relances} relances sur pièces manquantes`);
  if (pieces.maxLate > FOLLOW_THRESHOLDS.docLateWarn) reasons.push(`Pièces en retard de ${pieces.maxLate} jours`);
  if (pieces.waitingClient) reasons.push(`${pieces.waitingClient} mission(s) en attente du client`);
  const level = pieces.etat === 'defaillant' ? 'difficile' : pieces.etat === 'a_relancer' ? 'a_relancer' : 'reactif';
  return { level, reasons };
}

// ---------------------------------------------------------------------------
// Vue d'ensemble d'un dossier
// ---------------------------------------------------------------------------
export function clientOverview(data, today = todayStr()) {
  const { flags = [], actions = [], invoices = [], documents = [], missions = [], timeEntries = [], closings = [], taxes = [], profile = null } = data;
  const actionsByFlag = new Map();
  for (const a of actions) { const k = String(a.flag_id); (actionsByFlag.get(k) || actionsByFlag.set(k, []).get(k)).push(a); }
  const fees = feeSummary(invoices, today);
  const pieces = pieceBehaviour(documents, missions, today);
  const company = companyObligations({ closings, taxes, missions }, today);
  const cx = complexityAuto({ missions, timeEntries, flags });
  const coop = cooperationAuto(pieces);
  const risk = riskScore(flags, actionsByFlag, today);
  return {
    fees, pieces, company, risk,
    complexity: { level: profile?.complexite || cx.level, auto: cx.level, manual: Boolean(profile?.complexite), reasons: cx.reasons },
    cooperation: { level: profile?.cooperation || coop.level, auto: coop.level, manual: Boolean(profile?.cooperation), reasons: coop.reasons },
  };
}

// ---------------------------------------------------------------------------
// Détection automatique : propose des points, un humain les valide
// ---------------------------------------------------------------------------
export function detectSignals(data, today = todayStr()) {
  const T = FOLLOW_THRESHOLDS;
  const { flags = [], overview } = data;
  const ov = overview || clientOverview(data, today);
  const taken = new Set(flags.filter(isOpenFlag).map(f => f.source_key).filter(Boolean));
  const out = [];
  const add = s => { if (!taken.has(s.source_key)) out.push({ origine: 'auto', ...s }); };

  const { fees, pieces, company } = ov;
  if (fees.maxLate >= T.payLate && (fees.echu > 0)) {
    const g = fees.litiges || fees.maxLate > T.payLateCritical ? 'critique' : fees.maxLate > T.payLateHigh ? 'elevee' : fees.maxLate > T.payLateWarn ? 'vigilance' : null;
    if (g) add({ source_key: 'paiement:echu', categorie: 'paiement', gravite: g, titre: 'Honoraires impayés', description: `${fees.nbEchues} facture(s) échue(s) pour ${fees.echu.toLocaleString('fr-FR')} € ; retard maximal ${fees.maxLate} jours.` });
  }
  if (fees.irrecouvrables) add({ source_key: 'paiement:irrecouvrable', categorie: 'paiement', gravite: 'elevee', titre: 'Honoraires jugés irrécouvrables', description: `${fees.irrecouvrables} facture(s) classée(s) irrécouvrable(s) : vérifier la poursuite de la mission.` });
  if (pieces.missing && pieces.maxLate > T.docLateWarn) {
    add({ source_key: 'production:pieces', categorie: 'production', gravite: pieces.maxLate > T.docLateHigh ? 'elevee' : 'vigilance', titre: 'Pièces non fournies', description: `${pieces.missing} pièce(s) manquante(s), retard maximal ${pieces.maxLate} jours, ${pieces.relances} relance(s).` });
  }
  const lateClosing = (data.closings || []).filter(c => !['valide', 'depose'].includes(c.statut) && c.date_previsionnelle_sortie && daysBetween(c.date_previsionnelle_sortie, today) > T.closingLateHigh);
  if (lateClosing.length) add({ source_key: 'production:bilan', categorie: 'production', gravite: 'elevee', titre: 'Bilan en retard', description: `${lateClosing.length} bilan(s) en retard de plus de ${T.closingLateHigh} jours.` });
  const taxItem = company.items.find(i => i.id === 'declarations');
  if (taxItem?.state === 'retard') add({ source_key: 'juridique:declarations', categorie: 'juridique', gravite: 'elevee', titre: 'Déclarations fiscales en retard', description: taxItem.detail });
  const payItem = company.items.find(i => i.id === 'paiements_fiscaux');
  if (payItem?.state === 'attention') add({ source_key: 'juridique:paiements_fiscaux', categorie: 'juridique', gravite: 'vigilance', titre: 'Paiements fiscaux non constatés', description: payItem.detail });
  const legalItem = company.items.find(i => i.id === 'juridique');
  if (legalItem?.state === 'retard') add({ source_key: 'juridique:formalites', categorie: 'juridique', gravite: 'vigilance', titre: 'Formalités juridiques en retard', description: legalItem.detail });
  const cx = complexityAuto({ missions: data.missions, timeEntries: data.timeEntries, flags });
  if (cx.planned > 0 && cx.spent >= T.overrunMinMinutes && cx.spent > cx.planned * T.overrunRatio) {
    add({ source_key: 'production:temps', categorie: 'production', gravite: 'info', titre: 'Temps passé supérieur au prévu', description: `${Math.round(cx.spent / 60)} h passées pour ${Math.round(cx.planned / 60)} h prévues : revoir le périmètre ou les honoraires.` });
  }
  return out.sort((a, b) => severityRank(a.gravite) - severityRank(b.gravite));
}

/** Classement du portefeuille : dossiers les plus sensibles d'abord. */
export function rankClients(clientIds, dataByClient, today = todayStr()) {
  return clientIds.map(id => {
    const d = dataByClient.get(String(id)) || {};
    const overview = clientOverview(d, today);
    const signals = detectSignals({ ...d, overview }, today);
    return { client_id: String(id), overview, proposals: signals.length, signals };
  }).sort((a, b) => b.overview.risk.score - a.overview.risk.score || b.overview.fees.echu - a.overview.fees.echu);
}
