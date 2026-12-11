/**
 * Passerelle « Administration » — logique pure (sans React ni Supabase).
 * Remplace les tableaux Excel de suivi : EBICS, lettres de mission (comptabilité),
 * lettres de mission « facturation électronique » et lettres de mission exceptionnelles.
 */
import { letterState, STATES } from '../engagement/engagementLetters.js';
import { toLocalDateOnly } from '../strategic/dateOnly.js';

export const FRAMES = [
  { id: 'ebics', title: 'EBICS', desc: 'Banques, mandats et couverture des dossiers actifs', color: 'violet' },
  { id: 'lm', title: 'Lettres de mission', desc: 'Comptabilité : envoi et signatures', color: 'blue' },
  { id: 'fe', title: 'Facturation électronique', desc: 'Diagnostic, plateforme agréée et inscription annuaire', color: 'green' },
  { id: 'exceptional', title: 'Lettres exceptionnelles', desc: 'Missions ponctuelles, une lettre par objet', color: 'amber' },
];

export const NO_CDM = 'Non attribué';
const norm = v => String(v || '').trim();
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const pct1 = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0);

/** Chargé de mission d'un dossier (colonne « CDM » des tableaux Excel). */
export function cdmOf(client) {
  return norm(client?.chefMissionName) || norm(client?.responsableName) || NO_CDM;
}

/* ---------------------------------------------------------------------------------------- */
/* Lettres de mission : registre par type (comptabilité, facturation électronique)           */
/* ---------------------------------------------------------------------------------------- */

export const LETTER_FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'missing', label: 'Sans lettre suivie' },
  { id: 'to_send', label: 'À envoyer' },
  { id: 'not_specified', label: 'À vérifier' },
  { id: 'remaining_client', label: 'Reste : client' },
  { id: 'awaiting_client', label: 'Attente client (lettre envoyée)' },
  { id: 'awaiting_expert', label: 'Attente cabinet' },
  { id: 'complete', label: 'Complètes' },
];

/** Une ligne par dossier actif, avec sa lettre du type demandé (ou null). */
export function buildLetterRegister({ clients = [], letters = [], type }) {
  const byClient = new Map();
  letters.filter(l => l.type === type && l.clientId).forEach(l => { if (!byClient.has(String(l.clientId))) byClient.set(String(l.clientId), l); });
  return clients.map(client => {
    const letter = byClient.get(String(client.id)) || null;
    return { key: String(client.id), client, cdm: cdmOf(client), letter, state: letter ? letterState(letter) : 'missing' };
  });
}

export function matchesLetterFilter(row, filter) {
  switch (filter) {
    case 'missing': return !row.letter;
    case 'to_send': return row.state === 'to_send';
    case 'not_specified': return row.state === 'not_specified';
    case 'awaiting_client': return row.state === 'awaiting_client' || row.state === 'awaiting_both';
    case 'remaining_client': return !row.letter?.clientSigned;
    case 'awaiting_expert': return row.state === 'awaiting_expert' || row.state === 'awaiting_both';
    case 'complete': return row.state === 'complete';
    default: return true;
  }
}

/**
 * Synthèse équivalente aux tableaux croisés dynamiques des Excel :
 * NBRE · envoyées · signées client · RESTE (client) · ATTENTE CABINET (client OK, expert à signer).
 */
export function summarizeRegister(rows) {
  const total = rows.length;
  const tracked = rows.filter(r => r.letter);
  const sent = tracked.filter(r => r.letter.sent).length;
  const clientSigned = tracked.filter(r => r.letter.clientSigned).length;
  const expertSigned = tracked.filter(r => r.letter.expertSigned).length;
  const complete = tracked.filter(r => r.state === 'complete').length;
  return {
    total, tracked: tracked.length, notTracked: total - tracked.length, sent, clientSigned, expertSigned, complete,
    toSend: tracked.filter(r => r.letter.sent === false).length,
    notSpecified: tracked.filter(r => r.letter.sent === null || r.letter.sent === undefined).length,
    remaining: total - clientSigned,
    letterInProgress: tracked.filter(r => !r.letter.clientSigned).length,
    awaitingCabinet: tracked.filter(r => r.letter.clientSigned && !r.letter.expertSigned).length,
    pctSent: pct(sent, total), pctSigned: pct(clientSigned, total),
  };
}

export function summarizeByCdm(rows) {
  const groups = new Map();
  rows.forEach(r => { if (!groups.has(r.cdm)) groups.set(r.cdm, []); groups.get(r.cdm).push(r); });
  return [...groups.entries()].map(([cdm, list]) => ({ cdm, ...summarizeRegister(list) }))
    .sort((a, b) => (a.cdm === NO_CDM) - (b.cdm === NO_CDM) || a.cdm.localeCompare(b.cdm, 'fr', { sensitivity: 'base' }));
}

/** Synthèse de toutes les lettres suivies par chef de mission, une lettre = une unité. */
export function summarizeEngagementLettersByCdm({ clients = [], letters = [] }) {
  const clientById = new Map(clients.map(client => [String(client.id), client]));
  const groups = new Map();
  for (const letter of letters) {
    if (!letter.clientId) continue; // les lettres prospects restent dans leur suivi dédié
    const client = clientById.get(String(letter.clientId));
    const cdm = client ? cdmOf(client) : NO_CDM;
    if (!groups.has(cdm)) groups.set(cdm, []);
    const row = groups.get(cdm);
    row.push(letterState(letter));
  }
  return [...groups.entries()].map(([cdm, states]) => ({
    cdm, total: states.length,
    toSend: states.filter(s => s === 'to_send').length,
    notSpecified: states.filter(s => s === 'not_specified').length,
    awaitingBoth: states.filter(s => s === 'awaiting_both').length,
    awaitingClient: states.filter(s => s === 'awaiting_client').length,
    awaitingExpert: states.filter(s => s === 'awaiting_expert').length,
    complete: states.filter(s => s === 'complete').length,
  })).sort((a, b) => (a.cdm === NO_CDM) - (b.cdm === NO_CDM) || a.cdm.localeCompare(b.cdm, 'fr', { sensitivity: 'base' }));
}

/* ---------------------------------------------------------------------------------------- */
/* Facturation électronique : suivi complémentaire par dossier                              */
/* ---------------------------------------------------------------------------------------- */

const bool = v => v === true || v === 'true' || v === 't';
export function normalizeFeRow(r = {}) {
  return {
    id: r.id, portefeuilleId: r.portefeuille_id, clientId: String(r.client_id),
    diagnosticDone: bool(r.diagnostic_done), diagnosticAt: r.diagnostic_at ? String(r.diagnostic_at).slice(0, 10) : '',
    softwareInPlace: r.software_in_place === null || r.software_in_place === undefined ? null : bool(r.software_in_place),
    softwareName: r.software_name || '',
    paName: r.pa_name || '', platforms: Array.isArray(r.pa_platforms) ? r.pa_platforms : [], paChosenByClient: bool(r.pa_chosen_by_client), paRegistered: bool(r.pa_registered), paRegisteredAt: r.pa_registered_at ? String(r.pa_registered_at).slice(0, 10) : '', directoryRegistered: bool(r.directory_registered),
    scopeStatus: ['concerned','not_concerned','to_qualify'].includes(r.fe_scope_status) ? r.fe_scope_status : 'to_qualify', scopeReason: r.fe_scope_reason || '',
    opcoName: r.opco_name || '', opcoBudget: r.opco_budget === null || r.opco_budget === undefined ? '' : String(r.opco_budget),
    opcoAccountOpened: bool(r.opco_account_opened),
    entity: r.entity || '', clientCode: r.client_code || '', teamName: r.team_name || '',
    sector: r.sector || '', nafCode: r.naf_code || '', legalForm: r.legal_form || '',
    paApproved: r.pa_approved === null || r.pa_approved === undefined ? null : bool(r.pa_approved),
    quadraMyunisoft: r.quadra_myunisoft || '', opcoAccount: r.opco_account || '',
    notes: r.notes || '', updatedAt: r.updated_at || null,
    source: { feActive: r.source_fe_active ?? null, mandateAuthorized: r.source_mandate_authorized ?? null, paName: r.source_pa_name || '', paChosenBy: r.source_pa_chosen_by || '', directoryRegistered: r.source_directory_registered ?? null, directoryDetails: r.source_directory_details || '', setupCost: r.source_setup_cost || '', updatedAt: r.source_updated_at || null },
  };
}

export function feFollowupToDb(p) {
  const row = {};
  const text = k => String(p[k] ?? '').trim() || null;
  if ('diagnosticDone' in p) row.diagnostic_done = !!p.diagnosticDone;
  if ('diagnosticAt' in p) row.diagnostic_at = p.diagnosticAt || null;
  if ('softwareInPlace' in p) row.software_in_place = p.softwareInPlace === null ? null : !!p.softwareInPlace;
  if ('softwareName' in p) row.software_name = text('softwareName');
  if ('paName' in p) row.pa_name = text('paName');
  if ('platforms' in p) row.pa_platforms = Array.isArray(p.platforms) ? p.platforms.filter(x => x && String(x.name || '').trim()).map(x => ({ name: String(x.name).trim(), usage: ['reception','emission','both'].includes(x.usage) ? x.usage : 'both' })) : [];
  if ('scopeStatus' in p) row.fe_scope_status = ['concerned','not_concerned','to_qualify'].includes(p.scopeStatus) ? p.scopeStatus : 'to_qualify';
  if ('scopeReason' in p) row.fe_scope_reason = text('scopeReason');
  if ('paChosenByClient' in p) row.pa_chosen_by_client = !!p.paChosenByClient;
  if ('paRegistered' in p) row.pa_registered = !!p.paRegistered;
  if ('paRegisteredAt' in p) row.pa_registered_at = p.paRegisteredAt || null;
  if ('directoryRegistered' in p) row.directory_registered = !!p.directoryRegistered;
  if ('opcoName' in p) row.opco_name = text('opcoName');
  if ('opcoBudget' in p) { const n = Number(String(p.opcoBudget).replace(',', '.')); row.opco_budget = p.opcoBudget === '' || !Number.isFinite(n) ? null : n; }
  if ('opcoAccountOpened' in p) row.opco_account_opened = !!p.opcoAccountOpened;
  for (const [key, column] of Object.entries({ entity: 'entity', clientCode: 'client_code', teamName: 'team_name', sector: 'sector', nafCode: 'naf_code', legalForm: 'legal_form', softwareNameSecondary: 'software_name_secondary', quadraMyunisoft: 'quadra_myunisoft', opcoAccount: 'opco_account' })) if (key in p) row[column] = text(key);
  if ('paApproved' in p) row.pa_approved = p.paApproved === null ? null : !!p.paApproved;
  if ('notes' in p) row.notes = text('notes');
  return row;
}

export function applyFeToggle(followup, field, value, today = toLocalDateOnly()) {
  if (field === 'diagnosticDone') return { diagnosticDone: !!value, diagnosticAt: value ? (followup?.diagnosticAt || today) : '' };
  if (field === 'paRegistered') return { paRegistered: !!value, paRegisteredAt: value ? (followup?.paRegisteredAt || today) : '' };
  return { [field]: value };
}

/**
 * L'inscription à l'annuaire est un état de suivi indépendant du choix ou de la validation de la PA.
 * Une fiche peut donc être enregistrée même si le nom de la plateforme n'est pas encore connu.
 */
export function validateFeFollowup(_current = {}, _patch = {}) {
  return '';
}

/** Plateforme identifiée : nommée par le cabinet, ou choisie par le client. */
export const hasPa = f => !!f && (String(f.paName || '').trim() !== '' || (Array.isArray(f.platforms) && f.platforms.some(p => String(p?.name || '').trim())) || !!f.paChosenByClient || f.paApproved === true);

export function buildFeRegister({ clients, letters, followups = [] }) {
  const byClient = new Map(followups.map(f => [String(f.clientId), f]));
  return buildLetterRegister({ clients, letters, type: 'facturation_electronique' }).map(r => { const followup = byClient.get(r.key) || null; return { ...r, followup, state: followup?.paChosenByClient ? 'complete' : r.state }; });
}

export function summarizeFe(rows) {
  const base = summarizeRegister(rows);
  const f = rows.map(r => r.followup).filter(Boolean);
  return {
    ...base,
    complete: rows.filter(r => r.state === 'complete').length,
    // En FE, le total validé regroupe les signatures client réelles et les choix
    // de PA effectués par le client. Un même dossier ne doit compter qu'une fois.
    // Un dossier avec sa propre PA (ex. I PRO BATIMENT) n'est pas une lettre signée.
    clientSigned: rows.filter(r => !r.followup?.paChosenByClient && r.letter?.clientSigned).length + f.filter(x => x.paChosenByClient).length,
    pctSigned: pct(rows.filter(r => !r.followup?.paChosenByClient && r.letter?.clientSigned).length + f.filter(x => x.paChosenByClient).length, rows.length),
    remaining: Math.max(0, rows.length - (rows.filter(r => !r.followup?.paChosenByClient && r.letter?.clientSigned).length + f.filter(x => x.paChosenByClient).length)),
    letterInProgress: rows.filter(r => r.letter && !r.followup?.paChosenByClient && !r.letter.clientSigned).length,
    awaitingCabinet: rows.filter(r => r.letter && !r.followup?.paChosenByClient && r.letter.clientSigned && !r.letter.expertSigned).length,
    diagnosticDone: f.filter(x => x.diagnosticDone).length,
    softwareInPlace: f.filter(x => x.softwareInPlace === true).length,
    paChosen: f.filter(hasPa).length,
    paByClient: f.filter(x => x.paChosenByClient).length,
    directoryRegistered: f.filter(x => x.directoryRegistered).length,
    // Compteurs historiques conservés pour les rapports/anciens imports ; non exposés dans l’interface.
    paRegistered: f.filter(x => x.paRegistered).length,
    directoryToVerify: rows.filter(r => !r.followup || ['not_checked','error'].includes(r.followup.directoryStatus || 'not_checked')).length,
    opcoOpened: f.filter(x => x.opcoAccountOpened).length,
  };
}

export function summarizeFeByCdm(rows) {
  const groups = new Map();
  rows.forEach(r => { if (!groups.has(r.cdm)) groups.set(r.cdm, []); groups.get(r.cdm).push(r); });
  return [...groups.entries()].map(([cdm, list]) => ({ cdm, ...summarizeFe(list) }))
    .sort((a, b) => (a.cdm === NO_CDM) - (b.cdm === NO_CDM) || a.cdm.localeCompare(b.cdm, 'fr', { sensitivity: 'base' }));
}

export const FE_FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'remaining_client', label: 'Reste : client' },
  { id: 'no_diagnostic', label: 'Diagnostic à faire' },
  { id: 'no_pa', label: 'Plateforme à choisir' },
  { id: 'pa_chosen', label: 'Plateforme choisie' },
  { id: 'pa_client', label: 'Choix client' },
  { id: 'directory_registered', label: 'Annuaire' },
];
export function matchesFeFilter(row, filter) {
  switch (filter) {
    case 'remaining_client': return !row.followup?.paChosenByClient && !row.letter?.clientSigned;
    case 'no_diagnostic': return !row.followup?.diagnosticDone;
    case 'no_pa': return !hasPa(row.followup);
    case 'pa_chosen': return hasPa(row.followup);
    case 'pa_client': return !!row.followup?.paChosenByClient;
    case 'directory_registered': return !!row.followup?.directoryRegistered;
    // Compatibilité des anciens imports et tests métier, sans filtre visible dans le module.
    case 'pa_to_register': return hasPa(row.followup) && !row.followup?.paRegistered;
    case 'pa_registered': return !!row.followup?.paRegistered;
    case 'directory_to_verify': return !row.followup || ['not_checked','error'].includes(row.followup.directoryStatus || 'not_checked');
    default: return matchesLetterFilter(row, filter);
  }
}

/* ---------------------------------------------------------------------------------------- */
/* Lettres exceptionnelles : une ligne par lettre                                            */
/* ---------------------------------------------------------------------------------------- */

export function buildExceptionalRows({ clients = [], letters = [] }) {
  const byId = new Map(clients.map(c => [String(c.id), c]));
  return letters.filter(l => l.type === 'prestations_exceptionnelles' && l.clientId && byId.has(String(l.clientId)))
    .map(letter => { const client = byId.get(String(letter.clientId)); return { key: letter.id, client, cdm: cdmOf(client), letter, state: letterState(letter) }; })
    .sort((a, b) => a.client.nom.localeCompare(b.client.nom, 'fr', { sensitivity: 'base' }) || a.letter.label.localeCompare(b.letter.label, 'fr'));
}

/* ---------------------------------------------------------------------------------------- */
/* EBICS : registre par dossier actif, une ou plusieurs banques                              */
/* ---------------------------------------------------------------------------------------- */

export const EBICS_STATUS = {
  validated: { label: 'Validé', tone: 'green' }, in_progress: { label: 'En cours', tone: 'amber' }, not_started: { label: 'Non démarré', tone: 'gray' },
  blocked: { label: 'Rejet banque', tone: 'red' }, removed: { label: 'Retiré', tone: 'gray' },
};
export const EBICS_ABSENCE_REASONS = {
  no_bank_account: 'Aucun compte bancaire professionnel ouvert', client_documents: 'RIB ou documents bancaires en attente du client',
  account_opening: 'Ouverture du compte bancaire en cours', bank_setup: 'Mise en place EBICS demandée à la banque',
  bank_unavailable: 'Banque ne proposant pas EBICS', client_refusal: 'Refus du client', other: 'Autre motif',
};
export const EBICS_FILTERS = [
  { id: 'all', label: 'Tous' }, { id: 'covered', label: 'Équipés' }, { id: 'uncovered', label: 'Non équipés' },
  { id: 'in_progress', label: 'En cours' }, { id: 'to_launch', label: 'À lancer' }, { id: 'client_refusal', label: 'Refus client' }, { id: 'blocked', label: 'Rejets banque' }, { id: 'no_reason', label: 'Sans motif' },
];

/** Règle de couverture inchangée : au moins une banque active, validée, non suspendue. */
export const isBankCovered = p => p.status !== 'suspended' && p.ebics_is_active !== false && p.ebics_bank_status === 'validated';

export function buildEbicsRegister({ clients = [], procedures = [], reasons = {} }) {
  const banksByClient = new Map();
  procedures.filter(p => p.category === 'ebics' && p.ebics_bank_name).forEach(p => {
    const k = String(p.client_id); if (!banksByClient.has(k)) banksByClient.set(k, []); banksByClient.get(k).push(p);
  });
  return clients.map(client => {
    const banks = (banksByClient.get(String(client.id)) || []).map(p => {
      const explicitlyRemoved = p.ebics_bank_status === 'removed' || p.ebics_source_data?.lifecycle === 'supprimee' || p.ebics_source_data?.etapeEbics === 'supprime';
      return {
        id: p.id, procedure: p, name: p.ebics_bank_name, status: explicitlyRemoved ? 'removed' : (p.ebics_bank_status || 'not_started'),
        active: p.ebics_is_active !== false, covered: isBankCovered(p), activatedAt: p.ebics_activated_at || '', dueDate: p.due_date || '',
        // Même règle que Novacab Compta : les signatures sont portées par les étapes EBICS.
        clientSigned: (() => { const steps = p.pilotage_procedure_steps || []; const own = steps.find(x => (/signature.*client|client.*signature/i.test(x.title || '')) && !(/client/i.test(x.title || '') && /expert/i.test(x.title || ''))); const legacy = steps.find(x => /signature du client et de l.expert|signature.*deux parties/i.test(x.title || '')); return own ? ['completed','not_applicable'].includes(own.status) : !!legacy && ['completed','not_applicable'].includes(legacy.status); })(),
        expertSigned: (() => { const steps = p.pilotage_procedure_steps || []; const own = steps.find(x => (/signature.*expert|expert.*signature/i.test(x.title || '')) && !(/client/i.test(x.title || '') && /expert/i.test(x.title || ''))); const legacy = steps.find(x => /signature du client et de l.expert|signature.*deux parties/i.test(x.title || '')); return own ? ['completed','not_applicable'].includes(own.status) : !!legacy && ['completed','not_applicable'].includes(legacy.status); })(),
      };
    });
    const live = banks.filter(b => b.active && b.status !== 'removed');
    const covered = banks.some(b => b.covered);
    const reason = reasons[String(client.id)] || null;
    return {
      key: String(client.id), client, cdm: cdmOf(client), banks, covered,
      inProgress: !covered && reason?.reason !== 'client_refusal' && live.some(b => b.status === 'in_progress' || b.status === 'not_started'),
      blocked: reason?.reason !== 'client_refusal' && live.some(b => b.status === 'blocked'),
      bankRejected: live.some(b => b.status === 'blocked'),
      clientRefusal: !covered && reason?.reason === 'client_refusal',
      reason, hasReason: !!reason?.reason,
    };
  });
}

export function matchesEbicsFilter(row, filter) {
  switch (filter) {
    case 'covered': return row.covered;
    case 'uncovered': return !row.covered && !row.clientRefusal;
    case 'client_refusal': return row.clientRefusal;
    case 'to_launch': return !row.covered && !row.clientRefusal && !row.inProgress;
    case 'in_progress': return row.inProgress && !row.clientRefusal;
    case 'blocked': return row.blocked && !row.clientRefusal;
    case 'no_reason': return !row.covered && !row.hasReason;
    default: return true;
  }
}

export function summarizeEbics(rows) {
  const total = rows.length;
  const covered = rows.filter(r => r.covered).length;
  return {
    total, covered, clientRefusal: rows.filter(r => r.clientRefusal).length,
    uncovered: rows.filter(r => !r.covered && !r.clientRefusal).length,
    pctCovered: pct1(covered, total - rows.filter(r => r.clientRefusal).length),
    withBanks: rows.filter(r => r.banks.length).length, banks: rows.reduce((n, r) => n + r.banks.length, 0),
    inProgress: rows.filter(r => r.inProgress && !r.covered && !r.clientRefusal).length,
    toLaunch: rows.filter(r => !r.covered && !r.clientRefusal && !r.inProgress).length,
    blocked: rows.filter(r => r.blocked && !r.clientRefusal).length,
    withoutReason: rows.filter(r => !r.covered && !r.hasReason).length,
    remainingClientSignatures: rows.reduce((n, r) => n + r.banks.filter(b => b.active && b.status !== 'removed' && !b.clientSigned).length, 0),
    remainingExpertSignatures: rows.reduce((n, r) => n + r.banks.filter(b => b.active && b.status !== 'removed' && !b.expertSigned).length, 0),
  };
}
export function summarizeEbicsByCdm(rows) {
  const groups = new Map();
  rows.forEach(r => { if (!groups.has(r.cdm)) groups.set(r.cdm, []); groups.get(r.cdm).push(r); });
  return [...groups.entries()].map(([cdm, list]) => ({ cdm, ...summarizeEbics(list) }))
    .sort((a, b) => (a.cdm === NO_CDM) - (b.cdm === NO_CDM) || a.cdm.localeCompare(b.cdm, 'fr', { sensitivity: 'base' }));
}

/** Statut bancaire des exports EBICS d'origine (colonne « Statut » de l'onglet EBICS). */
export const EBICS_SOURCE_STATUS = { 'approuvé': 'validated', 'a signer': 'in_progress', 'transmis à la banque': 'in_progress', 'rejeté': 'blocked', 'révoqué': 'removed' };

/* ---------------------------------------------------------------------------------------- */
/* Vue d'ensemble des quatre cadres                                                          */
/* ---------------------------------------------------------------------------------------- */

export function frameHeadlines({ ebics, lm, fe, exceptional }) {
  return {
    ebics: { main: `${ebics.covered}/${ebics.total}`, caption: 'dossiers équipés', pct: ebics.pctCovered, alerts: ebics.blocked + ebics.withoutReason },
    lm: { main: `${lm.clientSigned}/${lm.total}`, caption: 'lettres signées', pct: lm.pctSigned, alerts: lm.notTracked + lm.toSend },
    fe: { main: `${fe.clientSigned}/${fe.total}`, caption: 'lettres signées', pct: fe.pctSigned, alerts: fe.notTracked + fe.toSend },
    exceptional: { main: String(exceptional.letters), caption: 'lettres suivies', pct: pct(exceptional.complete, exceptional.letters), alerts: exceptional.open },
  };
}
export function summarizeExceptionalByCdm(rows) {
  const groups = new Map();
  rows.forEach(r => { if (!groups.has(r.cdm)) groups.set(r.cdm, []); groups.get(r.cdm).push(r); });
  return [...groups.entries()].map(([cdm, list]) => ({ cdm, ...summarizeExceptional(list) }))
    .sort((a, b) => (a.cdm === NO_CDM) - (b.cdm === NO_CDM) || a.cdm.localeCompare(b.cdm, 'fr', { sensitivity: 'base' }));
}
export function summarizeExceptional(rows) {
  const complete = rows.filter(r => r.state === 'complete').length;
  return {
    letters: rows.length, clients: new Set(rows.map(r => r.client.id)).size, complete, open: rows.length - complete,
    toSend: rows.filter(r => r.state === 'to_send').length,
    awaitingClient: rows.filter(r => r.state === 'awaiting_client' || r.state === 'awaiting_both').length,
    awaitingExpert: rows.filter(r => r.state === 'awaiting_expert' || r.state === 'awaiting_both').length,
  };
}

/* ---------------------------------------------------------------------------------------- */
/* Reprise des tableaux Excel (CSV)                                                          */
/* ---------------------------------------------------------------------------------------- */

/** Lecture CSV tolérante : BOM, guillemets, séparateur « ; » ou « , » détecté sur la première ligne. */
export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const first = src.split(/\r?\n/, 1)[0] || '';
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const out = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  const rows = out.filter(r => r.some(c => String(c).trim() !== ''));
  if (!rows.length) return [];
  const head = rows[0].map(h => String(h).trim().toLowerCase());
  return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, String(r[i] ?? '').trim()])));
}

export const normalizeName = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const digits = v => String(v || '').replace(/\D/g, '');
const yes = v => /^(oui|o|x|1|true|envoy[eé]e?|sign[eé]e?|ok)$/i.test(String(v || '').trim());

/** Normalise les intitulés du modèle Excel Novacab (accents, ponctuation, espaces). */
const headerKey = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const firstValue = (row, keys) => { for (const k of keys) if (row[k] !== undefined && String(row[k]).trim() !== '') return String(row[k]).trim(); return ''; };
const importYes = v => /^(oui|o|x|1|true|yes|signe|signee|envoye|envoyee|ok)$/i.test(String(v || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
function importDate(v) {
  const value = String(v || '').trim(); if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const fr = value.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (fr) return `${fr[3]}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`;
  const serial = Number(value);
  if (Number.isFinite(serial) && serial > 20000 && serial < 80000) return new Date(Date.UTC(1899, 11, 30) + serial * 86400000).toISOString().slice(0, 10);
  return '';
}
function normalizeLetterImportRow(raw, selectedType) {
  const r = Object.fromEntries(Object.entries(raw || {}).map(([k, v]) => [headerKey(k), String(v ?? '').trim()]));
  const typeText = firstValue(r, ['type_de_lettre', 'type_lettre', 'type']);
  const typeNorm = normalizeName(typeText);
  const typeMap = [
    [['comptabilite', 'comptable'], 'comptabilite'],
    [['facturation electronique', 'facturation electronique'], 'facturation_electronique'],
    [['social', 'social paie', 'paie'], 'social_paie'],
    [['juridique'], 'juridique'],
    [['prestations exceptionnelles', 'prestation exceptionnelle'], 'prestations_exceptionnelles'],
    [['autre', 'autres'], 'autre'],
  ];
  const detectedType = typeMap.find(([names]) => names.includes(typeNorm))?.[1] || selectedType;
  return {
    client: firstValue(r, ['societe_client', 'societe', 'client', 'raison_sociale', 'nom_de_l_entreprise', 'nom']),
    siret: firstValue(r, ['siret']), siren: firstValue(r, ['siren']),
    account: firstValue(r, ['compte_client', 'numero_compte', 'n_compte', 'code_client', 'compte']),
    dossier: firstValue(r, ['numero_dossier', 'n_dossier', 'dossier']),
    type: detectedType,
    label: firstValue(r, ['objet_precision', 'objet', 'precision']),
    sent: (() => {
      const value = firstValue(r, ['lettre_envoyee', 'lm_envoye', 'envoyee', 'envoye', 'sent']);
      // Cellule vide = état inconnu, jamais « À envoyer » par défaut.
      return value === '' ? (firstValue(r, ['date_d_envoi', 'date_envoi', 'date_d_envoie']) ? true : null) : importYes(value);
    })(),
    sentAt: importDate(firstValue(r, ['date_d_envoi', 'date_envoi', 'date_d_envoie'])),
    clientSigned: importYes(firstValue(r, ['signee_par_le_client', 'signature_client', 'signee_client', 'lm_signe', 'lm_signee', 'client_signed'])),
    clientSignedAt: importDate(firstValue(r, ['date_signature_client', 'date_de_signature_client'])),
    expertSigned: importYes(firstValue(r, ['signee_par_l_expert', 'signature_expert', 'signee_expert', 'expert_signed'])),
    expertSignedAt: importDate(firstValue(r, ['date_signature_expert', 'date_de_signature_expert'])),
    notes: firstValue(r, ['commentaire', 'notes']),
    lastReminderAt: importDate(firstValue(r, ['date_derniere_relance', 'date_derniere_relance_client'])),
    legacySent: importYes(firstValue(r, ['envoyee'])),
    legacyClientSigned: importYes(firstValue(r, ['signee_client'])),
    legacyWaitingExpert: importYes(firstValue(r, ['attente_cabinet'])),
    followup: Object.fromEntries([
      ['diagnostic', firstValue(r, ['diagnostique_fait', 'diagnostic_fait', 'diagnostic'])],
      ['logiciel', firstValue(r, ['logiciel_facturation', 'logiciel'])],
      ['logiciel_nom', firstValue(r, ['nom_de_logiciel', 'logiciel_nom'])],
      ['pa', firstValue(r, ['pa_choisie', 'pa'])], ['pa_approved', firstValue(r, ['pa_agreee', 'pa_agree'])], ['pa_client', firstValue(r, ['pa_client'])],
      ['inscription_pa', firstValue(r, ['inscription_annulaire_pa', 'inscription_annuaire_pa', 'inscription_pa'])],
      ['opco', firstValue(r, ['opco'])], ['budget_opco', firstValue(r, ['budget_opco'])],
      ['axe', firstValue(r, ['colonne1', 'axe'])], ['code_client', firstValue(r, ['code_client'])],
      ['equipe', firstValue(r, ['equipe'])], ['secteur_d_activite', firstValue(r, ['secteur_d_activite'])],
      ['code_naf', firstValue(r, ['code_naf', 'code_naf_'])], ['forme_juridique', firstValue(r, ['forme_juridique'])],
      ['dossiers_sur_quadra_q_myunisoft_m', firstValue(r, ['dossiers_sur_quadra_q_myunisoft_m'])],
      ['compte_opco', firstValue(r, ['compte_opco'])], ['compte_opco_ouvert', firstValue(r, ['compte_opco_ouvert'])],
      ['commentaire', firstValue(r, ['commentaire'])],
    ].filter(([, value]) => value !== undefined && value !== '')),
  };
}

/** Rapproche une ligne importée d'un dossier : n° compte → SIRET/SIREN → nom exact. */
export function buildClientMatcher(clients) {
  const indexes = { account: new Map(), dossier: new Map(), siren: new Map(), name: new Map() };
  const add = (map, key, c) => { if (key) map.set(key, map.has(key) ? null : c); };
  clients.forEach(c => {
    add(indexes.account, normalizeName(c.accountNumber), c);
    add(indexes.dossier, normalizeName(c.dossierNumber), c);
    const siren = digits(c.siren) || digits(c.siret).slice(0, 9); if (siren.length === 9) add(indexes.siren, siren, c);
    add(indexes.name, normalizeName(c.nom), c);
  });
  return row => indexes.account.get(normalizeName(row.account)) || indexes.dossier.get(normalizeName(row.dossier)) || indexes.siren.get(digits(row.siret).slice(0, 9) || digits(row.siren)) || indexes.name.get(normalizeName(row.client)) || null;
}

/** Une ligne Excel met à jour la lettre existante du client ; elle n'en crée une que si aucune correspondance fiable n'existe. */
export function planLetterImport({ rows, clients, letters = [], type }) {
  const normalized = rows.map((raw, index) => ({ raw, row: normalizeLetterImportRow(raw, type), index }))
    .filter(({ row }) => !row.type || row.type === type);
  const match = buildClientMatcher(clients);
  const existingByClient = new Map();
  letters.filter(l => l.type === type && l.clientId).forEach(letter => {
    const key = String(letter.clientId);
    if (!existingByClient.has(key)) existingByClient.set(key, []);
    existingByClient.get(key).push(letter);
  });
  const seen = new Set();
  const plan = { create: [], update: [], skipped: [], unmatched: [], duplicates: 0 };
  normalized.forEach(({ raw, row: r, index }) => {
    const client = match(r);
    if (!client) { plan.unmatched.push({ line: index + 2, name: r.client || '(vide)' }); return; }
    const clientKey = String(client.id);
    if (seen.has(clientKey)) { plan.duplicates++; return; }
    seen.add(clientKey);

    const candidates = existingByClient.get(clientKey) || [];
    const old = (r.label && candidates.find(l => normalizeName(l.label) === normalizeName(r.label)))
      || (candidates.length === 1 ? candidates[0] : null);
    const rawHeaders = Object.fromEntries(Object.entries(raw || {}).map(([k, v]) => [headerKey(k), String(v ?? '').trim()]));
    const pick = names => firstValue(rawHeaders, names);
    const patch = {};
    const sentValue = pick(['lettre_envoyee', 'lm_envoye', 'envoyee', 'envoye', 'sent']);
    const sentDate = pick(['date_d_envoi', 'date_envoi', 'date_d_envoie']);
    if (sentValue !== '') patch.sent = importYes(sentValue);
    else if (sentDate !== '') patch.sent = true;
    if (sentDate !== '') patch.sentAt = importDate(sentDate);
    const clientSignedValue = pick(['signee_par_le_client', 'signature_client', 'signee_client', 'lm_signe', 'lm_signee', 'client_signed']);
    if (clientSignedValue !== '') patch.clientSigned = importYes(clientSignedValue);
    const clientSignedDate = pick(['date_signature_client', 'date_de_signature_client']);
    if (clientSignedDate !== '') patch.clientSignedAt = importDate(clientSignedDate);
    const expertSignedValue = pick(['signee_par_l_expert', 'signature_expert', 'signee_expert', 'expert_signed']);
    if (expertSignedValue !== '') patch.expertSigned = importYes(expertSignedValue);
    const expertSignedDate = pick(['date_signature_expert', 'date_de_signature_expert']);
    if (expertSignedDate !== '') patch.expertSignedAt = importDate(expertSignedDate);
    if (r.label) patch.label = r.label;
    if (r.notes) patch.notes = r.notes;

    if (old) {
      if (Object.keys(patch).length) plan.update.push({ client, letter: old, patch });
      else plan.skipped.push({ line: index + 2, name: client.nom, reason: 'Aucune cellule renseignée à mettre à jour' });
      return;
    }
    // Plusieurs lettres existent pour ce client : ne jamais en choisir une au hasard.
    if (candidates.length > 1) {
      plan.unmatched.push({ line: index + 2, name: `${client.nom} (plusieurs lettres : préciser l’objet)` });
      return;
    }
    const sent = r.sent === true || r.clientSigned || r.legacySent ? true : r.sent;
    const clientSigned = r.clientSigned || r.legacyClientSigned;
    const expertSigned = r.expertSigned || (r.legacyClientSigned && !r.legacyWaitingExpert);
    plan.create.push({ client, type, label: r.label, sent, sentAt: r.sentAt, clientSigned, clientSignedAt: r.clientSignedAt, expertSigned, expertSignedAt: r.expertSignedAt, notes: [r.notes, r.sent === null ? 'Import Excel : état de l’envoi non renseigné' : ''].filter(Boolean).join(' · '), lastReminderAt: r.lastReminderAt, followup: r.followup });
  });
  return plan;
}

/** Reprise du tableau historique FE : rapprochement des clients, mise à jour des suivis existants et création des lettres manquantes. */
export function planFeImport({ rows = [], clients = [], letters = [] }) {
  const match = buildClientMatcher(clients);
  const existing = new Map(letters.filter(l => l.type === 'facturation_electronique' && l.clientId).map(l => [String(l.clientId), l]));
  const seen = new Set();
  const plan = { create: [], update: [], followups: [], unmatched: [], duplicates: 0, skipped: [] };
  rows.forEach((raw, i) => {
    const r = normalizeLetterImportRow(raw, 'facturation_electronique');
    const client = match(r);
    if (!client) { plan.unmatched.push({ line: raw.source_excel_row || i + 3, name: r.client || '(vide)' }); return; }
    if (seen.has(String(client.id))) { plan.duplicates++; return; }
    seen.add(String(client.id));
    const old = existing.get(String(client.id));
    const rawHeaders = Object.fromEntries(Object.entries(raw || {}).map(([k, v]) => [headerKey(k), String(v ?? '').trim()]));
    const pick = names => firstValue(rawHeaders, names);
    const letterPatch = {};
    const sentValue = pick(['lettre_envoyee', 'lm_envoye', 'envoyee', 'envoye', 'sent']);
    const sentDate = pick(['date_d_envoi', 'date_envoi', 'date_d_envoie']);
    if (sentValue !== '') letterPatch.sent = importYes(sentValue);
    else if (sentDate !== '') letterPatch.sent = true;
    if (sentDate !== '') letterPatch.sentAt = importDate(sentDate);
    const clientSignedValue = pick(['signee_par_le_client', 'signature_client', 'signee_client', 'lm_signe', 'lm_signee', 'client_signed']);
    if (clientSignedValue !== '') letterPatch.clientSigned = importYes(clientSignedValue);
    const clientSignedDate = pick(['date_signature_client', 'date_de_signature_client']);
    if (clientSignedDate !== '') letterPatch.clientSignedAt = importDate(clientSignedDate);
    const expertSignedValue = pick(['signee_par_l_expert', 'signature_expert', 'signee_expert', 'expert_signed']);
    if (expertSignedValue !== '') letterPatch.expertSigned = importYes(expertSignedValue);
    const expertSignedDate = pick(['date_signature_expert', 'date_de_signature_expert']);
    if (expertSignedDate !== '') letterPatch.expertSignedAt = importDate(expertSignedDate);
    if (r.notes) letterPatch.notes = r.notes;
    const followupPatch = followupFromImport(r.followup);
    if (old) plan.update.push({ client, letter: old, patch: letterPatch });
    else plan.create.push({ client, type: 'facturation_electronique', label: '', sent: r.sent, sentAt: r.sentAt, clientSigned: r.clientSigned, clientSignedAt: r.clientSignedAt, expertSigned: r.expertSigned, expertSignedAt: r.expertSignedAt, notes: r.notes || '' });
    if (Object.keys(followupPatch).length) plan.followups.push({ client, patch: followupPatch });
  });
  return plan;
}

export function followupFromImport(f = {}) {
  const out = {};
  if (f.diagnostic !== undefined) out.diagnosticDone = yes(f.diagnostic);
  if (f.logiciel !== undefined) out.softwareInPlace = yes(f.logiciel);
  if (f.logiciel_nom !== undefined) out.softwareName = f.logiciel_nom;
  if (f.pa !== undefined && f.pa !== '/') out.paName = f.pa;
  if (f.pa_approved !== undefined) out.paApproved = yes(f.pa_approved);
  if (f.pa_client !== undefined) out.paChosenByClient = yes(f.pa_client);
  if (f.inscription_pa !== undefined) out.paRegistered = yes(f.inscription_pa);
  if (f.opco !== undefined) out.opcoName = f.opco;
  if (f.budget_opco !== undefined) out.opcoBudget = f.budget_opco;
  if (f.compte_opco_ouvert !== undefined) out.opcoAccountOpened = yes(f.compte_opco_ouvert);
  if (f.commentaire !== undefined) out.notes = f.commentaire;
  const aliases = { axe: 'entity', code_client: 'clientCode', equipe: 'teamName', secteur_d_activite: 'sector', code_naf: 'nafCode', forme_juridique: 'legalForm', dossiers_sur_quadra_q_myunisoft_m: 'quadraMyunisoft', compte_opco: 'opcoAccount' };
  for (const [source, target] of Object.entries(aliases)) if (f[source] !== undefined && f[source] !== '') out[target] = target === 'paApproved' ? yes(f[source]) : f[source];
  return out;
}

export { STATES };
