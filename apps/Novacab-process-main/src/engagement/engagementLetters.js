import { toLocalDateOnly } from '../strategic/dateOnly.js';
/**
 * Suivi des lettres de mission — logique pure (sans React ni Supabase).
 * Les lettres sont rédigées et émises dans le logiciel du cabinet ; Novacab Process
 * ne garde que leur état : envoyée ? signée par le client ? signée par l'expert ?
 */

export const LETTER_TYPES = [
  { id: 'comptabilite', label: 'Comptabilité', short: 'Comptabilité', repeatable: false, needsLabel: false },
  { id: 'facturation_electronique', label: 'Facturation électronique', short: 'Fact. électronique', repeatable: false, needsLabel: false },
  { id: 'prestations_exceptionnelles', label: 'Prestations exceptionnelles', short: 'Prest. except.', repeatable: true, needsLabel: true },
  { id: 'social_paie', label: 'Social / paie', short: 'Social / paie', repeatable: false, needsLabel: false },
  { id: 'juridique', label: 'Juridique', short: 'Juridique', repeatable: false, needsLabel: false },
  { id: 'autre', label: 'Autre lettre', short: 'Autre', repeatable: true, needsLabel: true },
];
export const LETTER_TYPE_BY_ID = Object.fromEntries(LETTER_TYPES.map(t => [t.id, t]));
/** Lettres proposées d'un clic pour un nouveau dossier. */
export const STANDARD_TYPES = ['comptabilite', 'facturation_electronique'];
/** Colonnes de la vue d'ensemble : les types « rares » sont regroupés. */
export const OVERVIEW_COLUMNS = [
  { id: 'comptabilite', label: 'Comptabilité', types: ['comptabilite'] },
  { id: 'facturation_electronique', label: 'Facturation électronique', types: ['facturation_electronique'] },
  { id: 'prestations_exceptionnelles', label: 'Prestations exceptionnelles', types: ['prestations_exceptionnelles'] },
  { id: 'autres', label: 'Autres lettres', types: ['social_paie', 'juridique', 'autre'] },
];

/** États d'une lettre, du plus urgent au moins urgent (sert aussi à choisir le « pire » état d'un groupe). */
export const STATES = {
  not_specified: { label: 'À vérifier', tone: 'gray', rank: 0 },
  to_send: { label: 'À envoyer', tone: 'red', rank: 1 },
  awaiting_both: { label: 'Envoyée · signatures attendues', tone: 'amber', rank: 2 },
  awaiting_client: { label: 'En attente du client', tone: 'amber', rank: 3 },
  awaiting_expert: { label: 'En attente de l’expert', tone: 'blue', rank: 4 },
  complete: { label: 'Complète', tone: 'green', rank: 5 },
};

const bool = v => v === null || v === undefined ? null : (v === true || v === 'true' || v === 't');
const dateOrEmpty = v => (v ? String(v).slice(0, 10) : '');

export function normalizeLetterRow(r) {
  return {
    id: r.id,
    portefeuilleId: r.portefeuille_id,
    clientId: r.client_id || null,
    prospectId: r.prospect_id || null,
    type: r.letter_type,
    label: r.label || '',
    sent: bool(r.sent), sentAt: dateOrEmpty(r.sent_at),
    clientSigned: bool(r.client_signed), clientSignedAt: dateOrEmpty(r.client_signed_at),
    expertSigned: bool(r.expert_signed), expertSignedAt: dateOrEmpty(r.expert_signed_at),
    notes: r.notes || '',
    history: Array.isArray(r.history) ? r.history : [],
    updatedAt: r.updated_at || null,
    signatureProvider: r.signature_provider || 'manual',
    signatureStatus: r.signature_status || 'not_started',
    signatureRequestId: r.signature_request_id || null,
    signatureDocumentId: r.signature_document_id || null,
    signatureSignerId: r.signature_signer_id || null,
    signatureDocumentStoragePath: r.signature_document_storage_path || null,
    signatureStartedAt: r.signature_started_at || null,
    signatureCompletedAt: r.signature_completed_at || null,
    signatureLastEventAt: r.signature_last_event_at || null,
    signatureError: r.signature_error || '',
  };
}

/** → clé d'état parmi STATES. */
export function letterState(letter) {
  if (letter?.sent === null || letter?.sent === undefined) return 'not_specified';
  if (letter.sent === false) return 'to_send';
  if (letter.clientSigned && letter.expertSigned) return 'complete';
  if (letter.clientSigned) return 'awaiting_expert';
  if (letter.expertSigned) return 'awaiting_client';
  return 'awaiting_both';
}

/** Étapes restantes, en clair (pour infobulles et listes). */
export function remainingSteps(letter) {
  const steps = [];
  if (letter?.sent === null || letter?.sent === undefined) steps.push('état de l’envoi à vérifier');
  else if (letter.sent === false) steps.push('envoi au client');
  if (!letter?.clientSigned) steps.push('signature du client');
  if (!letter?.expertSigned) steps.push('signature de l’expert');
  return steps;
}

export function letterTitle(letter) {
  const type = LETTER_TYPE_BY_ID[letter.type];
  const base = type?.label || letter.type;
  return type?.needsLabel && letter.label ? `${base} — ${letter.label}` : base;
}

/**
 * Applique un changement de case en gardant l'ensemble cohérent.
 * - cocher « signée par le client » coche aussi « envoyée » (on ne signe pas ce qui n'est pas parti) ;
 * - décocher « envoyée » annule la signature du client ;
 * - une date est posée à la date du jour au moment où la case est cochée, et effacée quand elle est décochée.
 * Retourne le sous-ensemble de champs à modifier.
 */
export function applyToggle(letter, field, value, today = toLocalDateOnly()) {
  const patch = {};
  if (field === 'sent') {
    patch.sent = !!value;
    patch.sentAt = value ? (letter.sentAt || today) : '';
    if (!value && letter.clientSigned) { patch.clientSigned = false; patch.clientSignedAt = ''; }
  } else if (field === 'clientSigned') {
    patch.clientSigned = !!value;
    patch.clientSignedAt = value ? (letter.clientSignedAt || today) : '';
    if (value && !letter.sent) { patch.sent = true; patch.sentAt = letter.sentAt || today; }
  } else if (field === 'expertSigned') {
    patch.expertSigned = !!value;
    patch.expertSignedAt = value ? (letter.expertSignedAt || today) : '';
  }
  return patch;
}

/** Contrôle de saisie → liste d'anomalies bloquantes (chaînes vides = OK). */
export function validateLetter(letter) {
  const errors = [];
  const type = LETTER_TYPE_BY_ID[letter.type];
  if (!type) errors.push('Type de lettre inconnu.');
  if (type?.needsLabel && !String(letter.label || '').trim()) errors.push('Précisez l’objet de la lettre.');
  if (letter.clientSigned && !letter.sent) errors.push('Une lettre non envoyée ne peut pas être signée par le client.');
  if (letter.sent && letter.clientSigned && letter.sentAt && letter.clientSignedAt && letter.clientSignedAt < letter.sentAt) {
    errors.push('La signature du client ne peut précéder l’envoi.');
  }
  return errors;
}

/** Types standards non encore suivis pour un client (pour proposer l'ajout). */
export function missingStandardTypes(letters, wanted = STANDARD_TYPES) {
  const have = new Set(letters.map(l => l.type));
  return wanted.filter(t => !have.has(t));
}

/** Types que l'on peut encore ajouter (les types non répétables déjà présents sont exclus). */
export function addableTypes(letters) {
  const have = new Set(letters.map(l => l.type));
  return LETTER_TYPES.filter(t => t.repeatable || !have.has(t.id));
}

/** Pire état d'un groupe de lettres ; null si le groupe est vide. */
export function worstState(letters) {
  if (!letters.length) return null;
  return letters.map(letterState).sort((a, b) => STATES[a].rank - STATES[b].rank)[0];
}

export function countByState(letters) {
  const out = Object.fromEntries(Object.keys(STATES).map(k => [k, 0]));
  letters.forEach(l => { out[letterState(l)] += 1; });
  return out;
}

/** Clé de regroupement d'une lettre : le client si le dossier existe, sinon le prospect. */
export const ownerKey = l => (l.clientId ? `c:${l.clientId}` : `p:${l.prospectId}`);

/**
 * Lignes de la vue d'ensemble : un dossier = une ligne, avec ses lettres.
 * clients : [{id, nom}], prospects : [{id, name, convertedClientId}]
 */
export function buildOverviewRows({ clients = [], prospects = [], letters = [] }) {
  const byOwner = new Map();
  letters.forEach(l => { const k = ownerKey(l); if (!byOwner.has(k)) byOwner.set(k, []); byOwner.get(k).push(l); });
  const rows = clients.map(c => ({ key: `c:${c.id}`, kind: 'client', id: String(c.id), name: c.nom || String(c.id), letters: byOwner.get(`c:${c.id}`) || [] }));
  const known = new Set(rows.map(r => r.key));
  const prospectName = new Map(prospects.map(p => [p.id, p.name]));
  for (const [key, list] of byOwner) {
    if (known.has(key) || !key.startsWith('p:')) continue; // lettres d'un client hors périmètre affiché : ignorées
    const id = key.slice(2);
    rows.push({ key, kind: 'prospect', id, name: prospectName.get(id) || 'Prospect', letters: list });
  }
  return rows;
}

/** Filtres de la vue d'ensemble. */
export const OVERVIEW_FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'to_send', label: 'À envoyer' },
  { id: 'awaiting_client', label: 'En attente du client' },
  { id: 'awaiting_expert', label: 'En attente de l’expert' },
  { id: 'complete', label: 'Complètes' },
  { id: 'no_accounting', label: 'Sans lettre comptabilité' },
];

export function matchesFilter(row, filter) {
  const states = row.letters.map(letterState);
  switch (filter) {
    case 'to_send': return states.includes('to_send');
    case 'awaiting_client': return states.some(s => s === 'awaiting_client' || s === 'awaiting_both');
    case 'awaiting_expert': return states.some(s => s === 'awaiting_expert' || s === 'awaiting_both');
    case 'complete': return states.length > 0 && states.every(s => s === 'complete');
    case 'no_accounting': return !row.letters.some(l => l.type === 'comptabilite');
    default: return true;
  }
}

/** Indicateurs globaux de la vue d'ensemble (sur les lignes affichées). */
export function overviewStats(rows) {
  const all = rows.flatMap(r => r.letters);
  const counts = countByState(all);
  return {
    folders: rows.length,
    letters: all.length,
    toSend: counts.to_send,
    notSpecified: counts.not_specified,
    awaitingClient: counts.awaiting_client + counts.awaiting_both,
    awaitingExpert: counts.awaiting_expert + counts.awaiting_both,
    complete: counts.complete,
    withoutAccounting: rows.filter(r => !r.letters.some(l => l.type === 'comptabilite')).length,
  };
}

export const EVENT_LABELS = {
  created: 'Lettre ajoutée au suivi',
  sent: 'Marquée envoyée',
  sent_cancelled: 'Envoi annulé',
  client_signed: 'Signature du client enregistrée',
  client_signed_cancelled: 'Signature du client annulée',
  expert_signed: 'Signature de l’expert enregistrée',
  expert_signed_cancelled: 'Signature de l’expert annulée',
};
