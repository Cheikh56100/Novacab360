// Novacab Compta — AUTRES MISSIONS : logique pure de pilotage et de suivi.
// Règle de conception : Novacab suit, organise, mesure et alerte. Il ne réalise pas les prestations métiers.

// ---------------------------------------------------------------------------
// Référentiels
// ---------------------------------------------------------------------------
export const ESPACES = {
  social: {
    page: 'social',
    eyebrow: 'MISSIONS SOCIALES',
    title: 'Social',
    description: 'Suivez les missions sociales à réaliser et réalisées. Les opérations sont effectuées dans vos outils métiers ; Novacab suit leur avancement, leur contrôle et leurs retards.',
    placeholder: 'Ex. Embauche de M. Dupont',
    categories: [
      'Contrat de travail / embauche', 'Bulletins de paie', 'Déclarations sociales (DSN)', 'Sortie de salarié / solde de tout compte',
      'Attestations employeur', 'Accident du travail / arrêt maladie', 'Mutuelle / prévoyance', 'Contrôle ou courrier organisme social',
      'Création d’employeur', 'Autre mission sociale',
    ],
  },
  juridique: {
    page: 'legal',
    eyebrow: 'MISSIONS JURIDIQUES',
    title: 'Juridique',
    description: 'Suivez les formalités et dossiers juridiques. Les formalités sont réalisées en dehors de Novacab ; le collaborateur actualise ensuite son suivi ici.',
    placeholder: 'Ex. Modification statutaire — changement de siège',
    categories: [
      'Modification statutaire', 'Changement de dirigeant', 'Transfert de siège social', 'Changement de dénomination / d’objet',
      'Augmentation / réduction de capital', 'Cession de parts ou d’actions', 'Approbation des comptes', 'Dépôt des comptes annuels',
      'Déclaration des bénéficiaires effectifs', 'Création de société', 'Dissolution / liquidation', 'Autre formalité juridique',
    ],
  },
};

export const MISSION_STATUSES = {
  a_demarrer: 'À démarrer',
  en_cours: 'En cours',
  en_attente: 'En attente',
  realisee: 'Réalisée · à contrôler',
  controlee: 'Contrôlée et validée',
  annulee: 'Annulée',
};
export const OPEN_STATUSES = ['a_demarrer', 'en_cours', 'en_attente', 'realisee'];
export const CLOSED_STATUSES = ['controlee', 'annulee'];
export const PRIORITIES = { faible: 'Faible', normale: 'Normale', haute: 'Haute', urgente: 'Urgente' };
export const DOC_RECEIVED = { non: 'Non reçus', partiel: 'Partiellement reçus', oui: 'Reçus', na: 'Sans objet' };
export const WAIT_REASONS = {
  client: 'Réponse du client',
  documents: 'Documents à recevoir',
  informations: 'Informations complémentaires',
  administration: 'Administration / tiers',
  interne: 'Validation interne',
  autre: 'Autre motif',
};
export const WORKFLOW_STEPS = [
  { id: 'demande', label: 'Demande reçue' },
  { id: 'elements', label: 'Éléments reçus' },
  { id: 'cours', label: 'En cours' },
  { id: 'realisee', label: 'Réalisée' },
  { id: 'controlee', label: 'Contrôlée' },
];

export const DOC_STATUSES = {
  attendu: 'Attendu',
  manquant: 'Manquant',
  recu: 'Reçu · à contrôler',
  controle: 'Contrôlé',
  refuse: 'Non conforme',
  non_applicable: 'Sans objet',
};
export const DOC_CATEGORIES = { comptable: 'Comptable', banque: 'Banque', social: 'Social', juridique: 'Juridique', fiscal: 'Fiscal', autre: 'Autre' };
export const DOC_TEMPLATES = {
  mensuel: { label: 'Pièces mensuelles courantes', categorie: 'comptable', lignes: ['Relevés bancaires du mois', 'Factures d’achats', 'Factures de ventes', 'Justificatifs de caisse', 'Notes de frais', 'Éléments variables de paie'] },
  cloture: { label: 'Pièces de clôture annuelle', categorie: 'comptable', lignes: ['Relevés bancaires de fin d’exercice', 'Inventaire des stocks', 'Acquisitions et cessions d’immobilisations', 'Tableaux d’emprunts', 'Charges à payer et factures non parvenues', 'Contrats et conventions de l’exercice'] },
  juridique: { label: 'Dossier juridique', categorie: 'juridique', lignes: ['Statuts à jour', 'Extrait Kbis récent', 'Pièce d’identité du dirigeant', 'Justificatif de domiciliation du siège', 'Derniers procès-verbaux'] },
  social: { label: 'Embauche / dossier social', categorie: 'social', lignes: ['Pièce d’identité du salarié', 'Contrat ou promesse d’embauche', 'RIB du salarié', 'Justificatif de mutuelle ou dispense', 'Éléments de rémunération'] },
};

export const ACTIVITIES = {
  social: 'Social', juridique: 'Juridique', documents: 'Documents & pièces', production: 'Production comptable',
  revision: 'Révision', fiscal: 'Fiscal', client: 'Relation client', admin: 'Administratif / interne', autre: 'Autre',
};

export const ANOMALY_TYPES = {
  oubli: 'Oubli', blocage: 'Blocage', erreur: 'Erreur à corriger', client_injoignable: 'Client injoignable',
  document_manquant: 'Document manquant', litige: 'Litige / réclamation', autre: 'Autre',
};
export const SEVERITIES = { info: 'À surveiller', important: 'Important', critique: 'Critique' };
export const ANOMALY_STATUSES = { ouverte: 'Ouverte', en_traitement: 'En traitement', resolue: 'Résolue' };

// Seuils de vigilance (en jours) — ajustables selon les règles internes du cabinet.
export const THRESHOLDS = {
  soon: 7,              // échéance proche
  startSoon: 3,         // échéance très proche et mission non démarrée
  lateCritical: 7,      // retard au-delà duquel l'alerte devient critique
  waitingWarn: 7,       // attente d'informations prolongée (à surveiller)
  waitingImportant: 14, // attente d'informations prolongée (important)
  controlPending: 5,    // mission réalisée non contrôlée depuis N jours
  docReceivedPending: 10, // pièce reçue non contrôlée depuis N jours
  docLateCritical: 30,  // pièce attendue en retard depuis N jours
  annualLateCritical: 30,
};

// ---------------------------------------------------------------------------
// Dates et durées
// ---------------------------------------------------------------------------
const pad = n => String(n).padStart(2, '0');
export function todayStr(now = new Date()) { return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`; }
function toUtcDay(value) {
  const m = String(value || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
// Nombre de jours de a vers b (positif si b est après a).
export function daysBetween(a, b) {
  const x = toUtcDay(a), y = toUtcDay(b);
  if (x === null || y === null) return null;
  return Math.round((y - x) / 86400000);
}
export function addDays(value, n) {
  const x = toUtcDay(value);
  if (x === null) return '';
  const d = new Date(x + n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export function fmtDuration(minutes) {
  const m = Math.round(Number(minutes) || 0);
  if (m <= 0) return '0 h';
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${pad(r)}` : `${h} h`;
}
export function monthBounds(ym) {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]);
  const next = mo === 12 ? `${y + 1}-01-01` : `${y}-${pad(mo + 1)}-01`;
  return { start: `${y}-${pad(mo)}-01`, endExclusive: next };
}
export function monthLabel(ym) {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return '';
  const label = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(Number(m[1]), Number(m[2]) - 1, 15));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// ---------------------------------------------------------------------------
// Missions : échéances et avancement
// ---------------------------------------------------------------------------
export const isOpenMission = m => OPEN_STATUSES.includes(m?.statut);

/** État de l'échéance. late = en retard (mission non réalisée dont l'échéance est dépassée). */
export function deadlineState(m, today = todayStr()) {
  if (!m?.echeance) return { state: 'none', days: null };
  if (CLOSED_STATUSES.includes(m.statut)) return { state: 'closed', days: null };
  if (m.statut === 'realisee') {
    const lateDone = m.date_realisation && m.date_realisation > m.echeance;
    return { state: lateDone ? 'done_late' : 'done', days: null };
  }
  const days = daysBetween(today, m.echeance);
  if (days < 0) return { state: 'late', days: -days };
  if (days <= THRESHOLDS.soon) return { state: 'soon', days };
  return { state: 'ok', days };
}
export const isLateMission = (m, today) => deadlineState(m, today).state === 'late';

/** Quatre/cinq étapes du workflow : renvoie l'état de chaque étape. */
export function workflowProgress(m) {
  const s = m?.statut;
  const done = [
    true,
    ['oui', 'na'].includes(m?.documents_recus),
    Boolean(m?.date_debut) || ['en_cours', 'en_attente', 'realisee', 'controlee'].includes(s),
    ['realisee', 'controlee'].includes(s),
    s === 'controlee',
  ];
  const firstOpen = done.findIndex(x => !x);
  return WORKFLOW_STEPS.map((step, i) => ({
    ...step,
    done: done[i],
    current: s !== 'annulee' && i === (firstOpen === -1 ? -1 : firstOpen),
    blocked: s === 'en_attente' && i === (firstOpen === -1 ? -1 : firstOpen),
  }));
}
export function workflowPercent(m) {
  if (m?.statut === 'annulee') return 0;
  const p = workflowProgress(m);
  return Math.round(p.filter(x => x.done).length / p.length * 100);
}

// ---------------------------------------------------------------------------
// Missions : transitions du workflow (validation + journal)
// ---------------------------------------------------------------------------
/**
 * Calcule le patch à enregistrer pour une action du workflow.
 * Retourne { patch } si l'action est valide, { error } sinon, { warning } si une confirmation est requise.
 * ctx : { today, actorId, actorName, now }
 */
export function transitionMission(m, action, input = {}, ctx = {}) {
  const today = ctx.today || todayStr();
  const stamp = ctx.now || new Date().toISOString();
  const note = String(input.note || '').trim();
  const hist = Array.isArray(m.historique) ? m.historique : [];
  const log = (label, extra = '') => [...hist, { at: stamp, by: ctx.actorName || '', action: label, note: extra, from: m.statut }];
  const from = m.statut;
  const bad = msg => ({ error: msg });

  switch (action) {
    case 'documents_recus': {
      if (!DOC_RECEIVED[input.valeur]) return bad('Valeur de réception des documents invalide.');
      return { patch: { documents_recus: input.valeur, historique: log(`Documents : ${DOC_RECEIVED[input.valeur].toLowerCase()}`, note) } };
    }
    case 'demarrer': {
      if (from !== 'a_demarrer') return bad('Seule une mission à démarrer peut être démarrée.');
      return { patch: { statut: 'en_cours', date_debut: m.date_debut || today, historique: log('Mission démarrée', note) } };
    }
    case 'attente': {
      if (!['a_demarrer', 'en_cours'].includes(from)) return bad('La mission ne peut pas être mise en attente depuis ce statut.');
      if (!WAIT_REASONS[input.motif]) return bad('Indiquez ce que la mission attend (client, documents, informations…).');
      return { patch: { statut: 'en_attente', attente_motif: input.motif, attente_detail: note || null, attente_depuis: today, historique: log(`Mise en attente : ${WAIT_REASONS[input.motif].toLowerCase()}`, note) } };
    }
    case 'reprendre': {
      if (from !== 'en_attente') return bad('Seule une mission en attente peut être reprise.');
      return { patch: { statut: 'en_cours', date_debut: m.date_debut || today, attente_motif: null, attente_detail: null, attente_depuis: null, historique: log('Reprise après attente', note) } };
    }
    case 'realiser': {
      if (!['a_demarrer', 'en_cours', 'en_attente'].includes(from)) return bad('La mission ne peut pas être déclarée réalisée depuis ce statut.');
      const date = input.date || today;
      if (date > today) return bad('La date de réalisation ne peut pas être dans le futur.');
      if (m.date_demande && date < m.date_demande) return bad('La date de réalisation ne peut pas précéder la date de demande.');
      return { patch: { statut: 'realisee', date_realisation: date, date_debut: m.date_debut || date, attente_motif: null, attente_detail: null, attente_depuis: null, historique: log('Mission déclarée réalisée', note) } };
    }
    case 'controler': {
      if (from !== 'realisee') return bad('Seule une mission réalisée peut être contrôlée.');
      if (ctx.actorId && String(ctx.actorId) === String(m.responsable_id) && !input.confirmSelf) {
        return { warning: 'Vous êtes à la fois responsable et contrôleur de cette mission. Confirmer un auto-contrôle ?' };
      }
      const date = input.date || today;
      if (m.date_realisation && date < m.date_realisation) return bad('La date de contrôle ne peut pas précéder la date de réalisation.');
      const self = ctx.actorId && String(ctx.actorId) === String(m.responsable_id);
      return { patch: { statut: 'controlee', date_controle: date, controle_par: ctx.actorId ? String(ctx.actorId) : null, historique: log(self ? 'Contrôlée et validée (auto-contrôle)' : 'Contrôlée et validée', note) } };
    }
    case 'renvoyer': {
      if (from !== 'realisee') return bad('Seule une mission réalisée peut être renvoyée en correction.');
      if (!note) return bad('Indiquez le motif du renvoi en correction.');
      return { patch: { statut: 'en_cours', date_realisation: null, date_controle: null, controle_par: null, nb_retours: (m.nb_retours || 0) + 1, historique: log('Renvoyée en correction', note) } };
    }
    case 'rouvrir': {
      if (!['controlee', 'annulee'].includes(from)) return bad('Seule une mission clôturée peut être rouverte.');
      if (!note) return bad('Indiquez le motif de la réouverture.');
      return { patch: { statut: 'en_cours', date_realisation: null, date_controle: null, controle_par: null, historique: log('Mission rouverte', note) } };
    }
    case 'annuler': {
      if (!isOpenMission(m)) return bad('Cette mission est déjà clôturée.');
      if (!note) return bad('Indiquez le motif de l’annulation.');
      return { patch: { statut: 'annulee', historique: log('Mission annulée', note) } };
    }
    default:
      return bad('Action inconnue.');
  }
}

/** Compteurs utilisés par les cartes de synthèse d'un espace. */
export function missionStats(missions, today = todayStr()) {
  const open = missions.filter(isOpenMission);
  return {
    open: open.length,
    late: open.filter(m => isLateMission(m, today)).length,
    waiting: missions.filter(m => m.statut === 'en_attente').length,
    toControl: missions.filter(m => m.statut === 'realisee').length,
    controlled: missions.filter(m => m.statut === 'controlee').length,
    problems: open.filter(m => String(m.probleme || '').trim()).length,
  };
}

// ---------------------------------------------------------------------------
// Documents & pièces
// ---------------------------------------------------------------------------
/** Une pièce est « manquante » si elle est signalée comme telle ou attendue avec une date dépassée. */
export function isMissingDocument(d, today = todayStr()) {
  if (d.statut === 'manquant') return true;
  return d.statut === 'attendu' && Boolean(d.date_attendue) && d.date_attendue < today;
}

export function documentPatch(d, statut, today = todayStr()) {
  const patch = { statut };
  if (statut === 'recu') { patch.date_reception = d.date_reception || today; patch.date_controle = null; }
  if (statut === 'controle') { patch.date_reception = d.date_reception || today; patch.date_controle = today; }
  if (statut === 'attendu' || statut === 'manquant') { patch.date_reception = null; patch.date_controle = null; }
  if (statut === 'refuse') { patch.date_controle = null; }
  return patch;
}

export function summarizeDocuments(docs, today = todayStr()) {
  const byClient = new Map();
  for (const d of docs) {
    if (d.statut === 'non_applicable') continue;
    const key = String(d.client_id);
    const s = byClient.get(key) || { client_id: key, total: 0, attendu: 0, manquant: 0, recu: 0, controle: 0, refuse: 0 };
    s.total += 1;
    if (isMissingDocument(d, today)) s.manquant += 1;
    else if (d.statut === 'attendu') s.attendu += 1;
    else if (d.statut === 'recu') s.recu += 1;
    else if (d.statut === 'controle') s.controle += 1;
    else if (d.statut === 'refuse') s.refuse += 1;
    byClient.set(key, s);
  }
  return [...byClient.values()].map(s => ({ ...s, pct: s.total ? Math.round(s.controle / s.total * 100) : 0 }));
}

export function documentStats(docs, today = todayStr()) {
  const scope = docs.filter(d => d.statut !== 'non_applicable');
  return {
    total: scope.length,
    expected: scope.filter(d => d.statut === 'attendu' && !isMissingDocument(d, today)).length,
    missing: scope.filter(d => isMissingDocument(d, today)).length,
    toControl: scope.filter(d => d.statut === 'recu').length,
    controlled: scope.filter(d => d.statut === 'controle').length,
    refused: scope.filter(d => d.statut === 'refuse').length,
  };
}

// ---------------------------------------------------------------------------
// Temps & activité
// ---------------------------------------------------------------------------
export function timeAggregates(entries) {
  const total = entries.reduce((s, e) => s + (Number(e.minutes) || 0), 0);
  const billable = entries.filter(e => e.facturable).reduce((s, e) => s + (Number(e.minutes) || 0), 0);
  const group = keyFn => {
    const map = new Map();
    for (const e of entries) {
      const k = String(keyFn(e));
      map.set(k, (map.get(k) || 0) + (Number(e.minutes) || 0));
    }
    return [...map.entries()].map(([key, minutes]) => ({ key, minutes })).sort((a, b) => b.minutes - a.minutes);
  };
  return {
    total,
    billable,
    nonBillable: total - billable,
    byUser: group(e => e.user_id),
    byClient: group(e => e.client_id),
    byActivity: group(e => e.activite),
    days: new Set(entries.map(e => e.work_date)).size,
  };
}

/** Compare le temps prévu au temps réalisé par mission (missions ayant un budget temps). */
export function budgetComparison(missions, entriesByMission) {
  return missions
    .filter(m => Number(m.temps_prevu_minutes) > 0)
    .map(m => {
      const spent = entriesByMission.get(String(m.id)) || 0;
      const planned = Number(m.temps_prevu_minutes);
      return { mission: m, planned, spent, ratio: spent / planned, over: spent > planned };
    })
    .sort((a, b) => b.ratio - a.ratio);
}

// ---------------------------------------------------------------------------
// Alertes & anomalies : agrégation de toutes les sources
// ---------------------------------------------------------------------------
const LEVEL_RANK = { critique: 0, important: 1, info: 2 };
export const levelRank = l => LEVEL_RANK[l] ?? 3;

export function buildAlerts({ missions = [], documents = [], anomalies = [], closings = [], productions = [] }, today = todayStr()) {
  const T = THRESHOLDS;
  const out = [];
  const push = a => out.push({ jours: null, responsable_id: null, ...a });

  for (const m of missions) {
    if (!isOpenMission(m)) continue;
    const page = m.espace === 'social' ? 'social' : 'legal';
    const espaceLabel = ESPACES[m.espace]?.title || 'Mission';
    const base = { source: 'mission', page, client_id: m.client_id, responsable_id: m.responsable_id, ref: m.id };
    const label = `${espaceLabel} · ${m.intitule}`;
    const dl = deadlineState(m, today);

    if (dl.state === 'late') {
      push({ ...base, id: `mission:retard:${m.id}`, type: 'Mission en retard', niveau: dl.days > T.lateCritical ? 'critique' : 'important', titre: label, detail: `Échéance dépassée de ${dl.days} jour(s) (prévue le ${m.echeance}). Statut : ${MISSION_STATUSES[m.statut]}.`, jours: dl.days });
    } else if (dl.state === 'soon' && dl.days <= T.startSoon && m.statut === 'a_demarrer') {
      push({ ...base, id: `mission:non-demarree:${m.id}`, type: 'Échéance proche, mission non démarrée', niveau: 'important', titre: label, detail: `Échéance dans ${dl.days} jour(s) et la mission n’est pas démarrée.`, jours: 0 });
    }
    if (!m.echeance) {
      push({ ...base, id: `mission:sans-echeance:${m.id}`, type: 'Échéance non renseignée', niveau: 'info', titre: label, detail: 'Aucune échéance prévue : la mission ne peut pas être pilotée.', jours: 0 });
    }
    if (m.statut === 'en_attente' && m.attente_depuis) {
      const waited = daysBetween(m.attente_depuis, today);
      if (waited >= T.waitingWarn) {
        push({ ...base, id: `mission:attente:${m.id}`, type: 'Attente prolongée', niveau: waited >= T.waitingImportant ? 'important' : 'info', titre: label, detail: `En attente depuis ${waited} jour(s) — ${m.attente_motif ? WAIT_REASONS[m.attente_motif] : 'motif non précisé'}.`, jours: waited });
      }
    }
    if (m.statut === 'realisee' && m.date_realisation) {
      const pending = daysBetween(m.date_realisation, today);
      if (pending >= T.controlPending) {
        push({ ...base, id: `mission:controle:${m.id}`, type: 'Contrôle en attente', niveau: 'important', titre: label, detail: `Réalisée le ${m.date_realisation}, non contrôlée depuis ${pending} jour(s).`, jours: pending });
      }
    }
    if (String(m.probleme || '').trim()) {
      push({ ...base, id: `mission:probleme:${m.id}`, type: 'Problème signalé', niveau: 'important', titre: label, detail: String(m.probleme).trim(), jours: 0 });
    }
    if ((m.nb_retours || 0) >= 2) {
      push({ ...base, id: `mission:retours:${m.id}`, type: 'Retours en correction répétés', niveau: 'info', titre: label, detail: `${m.nb_retours} renvois en correction après contrôle.`, jours: 0 });
    }
  }

  for (const d of documents) {
    const base = { source: 'document', page: 'documents', client_id: d.client_id, responsable_id: d.responsable_id, ref: d.id };
    const label = `${d.libelle}${d.periode_label ? ` · ${d.periode_label}` : ''}`;
    if (isMissingDocument(d, today)) {
      const late = d.date_attendue ? Math.max(0, daysBetween(d.date_attendue, today)) : 0;
      push({ ...base, id: `document:manquant:${d.id}`, type: 'Pièce manquante', niveau: late > T.docLateCritical ? 'critique' : 'important', titre: label, detail: `${d.date_attendue ? `Attendue le ${d.date_attendue}` : 'Signalée manquante'}${d.nb_relances ? ` · ${d.nb_relances} relance(s)` : ' · aucune relance enregistrée'}.`, jours: late });
    } else if (d.statut === 'refuse') {
      push({ ...base, id: `document:refuse:${d.id}`, type: 'Pièce non conforme', niveau: 'important', titre: label, detail: d.commentaire || 'Pièce reçue mais non conforme : nouvelle version à obtenir.', jours: 0 });
    } else if (d.statut === 'recu' && d.date_reception) {
      const pending = daysBetween(d.date_reception, today);
      if (pending >= T.docReceivedPending) {
        push({ ...base, id: `document:controle:${d.id}`, type: 'Pièce reçue non contrôlée', niveau: 'info', titre: label, detail: `Reçue le ${d.date_reception}, non contrôlée depuis ${pending} jour(s).`, jours: pending });
      }
    }
  }

  for (const a of anomalies) {
    if (a.statut === 'resolue') continue;
    const overdue = a.echeance && a.echeance < today;
    const level = overdue && a.gravite !== 'critique' ? (a.gravite === 'info' ? 'important' : 'critique') : a.gravite;
    push({ source: 'anomalie', page: 'alerts', ref: a.id, id: `anomalie:${a.id}`, client_id: a.client_id, responsable_id: a.responsable_id, type: `Anomalie · ${ANOMALY_TYPES[a.type] || a.type}`, niveau: level, titre: a.titre, detail: `${a.description || 'Sans description.'}${overdue ? ` Résolution prévue le ${a.echeance} : dépassée.` : ''}`, jours: overdue ? daysBetween(a.echeance, today) : 0, anomaly: a });
  }

  for (const c of closings) {
    if (['valide', 'depose'].includes(c.statut) || !c.date_previsionnelle_sortie || c.date_previsionnelle_sortie >= today) continue;
    const late = daysBetween(c.date_previsionnelle_sortie, today);
    push({ source: 'bilan', page: 'annual', ref: c.id, id: `bilan:retard:${c.id}`, client_id: c.client_id, responsable_id: c.responsable_id, type: 'Bilan en retard', niveau: late > T.annualLateCritical ? 'critique' : 'important', titre: `Bilan exercice ${c.exercice}`, detail: `Sortie prévisionnelle du ${c.date_previsionnelle_sortie} dépassée de ${late} jour(s).`, jours: late });
  }

  for (const p of productions) {
    if (p.statut === 'termine') continue;
    const base = { source: 'production', page: 'entry', client_id: p.client_id, responsable_id: p.responsable_id, ref: p.id };
    if (p.statut === 'bloque') {
      push({ ...base, id: `production:bloque:${p.id}`, type: 'Production bloquée', niveau: 'important', titre: `Production · ${p.period_label}`, detail: p.blocage || 'Dossier signalé bloqué.', jours: 0 });
    } else if (p.date_fin && p.date_fin < today) {
      const late = daysBetween(p.date_fin, today);
      push({ ...base, id: `production:retard:${p.id}`, type: 'Production en retard', niveau: late > T.lateCritical ? 'critique' : 'important', titre: `Production · ${p.period_label}`, detail: `Période terminée le ${p.date_fin}, production non terminée (${late} jour(s)).`, jours: late });
    }
  }

  return out.sort((a, b) => levelRank(a.niveau) - levelRank(b.niveau) || (b.jours || 0) - (a.jours || 0) || String(a.titre).localeCompare(String(b.titre), 'fr'));
}
