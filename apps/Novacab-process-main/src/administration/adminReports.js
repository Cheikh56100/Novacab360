/**
 * Passerelle « Administration » — rapports PDF (logique pure, sans React ni Supabase).
 * Pour chacun des quatre cadres : un rapport général du cabinet, un rapport par chargé de mission (CDM),
 * ou un rapport par CDM pour tous les CDM d'un coup (une page par CDM).
 * Le PDF est produit par la fenêtre d'impression du navigateur (« Enregistrer au format PDF »),
 * comme les autres exports de l'application.
 */
import {
  EBICS_ABSENCE_REASONS, EBICS_STATUS, NO_CDM, STATES, hasPa,
  summarizeByCdm, summarizeEbics, summarizeEbicsByCdm, summarizeExceptional, summarizeExceptionalByCdm, summarizeFe, summarizeFeByCdm, summarizeRegister,
} from './adminHub.js';

export const REPORT_FRAMES = {
  ebics: 'EBICS',
  lm: 'Lettres de mission — Comptabilité',
  fe: 'Facturation électronique',
  exceptional: 'Lettres de mission exceptionnelles',
};
export const SCOPE_CABINET = '__cabinet__';
export const SCOPE_ALL_CDM = '__all_cdm__';

const fr = d => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR') : '');
const cmpCdm = (a, b) => (a === NO_CDM) - (b === NO_CDM) || a.localeCompare(b, 'fr', { sensitivity: 'base' });
const byCdmThenName = (a, b) => cmpCdm(a.cdm, b.cdm) || a.client.nom.localeCompare(b.client.nom, 'fr', { sensitivity: 'base' }) || String(a.letter?.label || '').localeCompare(String(b.letter?.label || ''), 'fr');
const T = (text, tone = '') => ({ text, tone });
const kpi = (label, value, tone = '') => ({ label, value: String(value), tone });

/** CDM présents dans un registre, « Non attribué » en dernier. */
export function listCdms(rows = []) { return [...new Set(rows.map(r => r.cdm))].sort(cmpCdm); }

/** Cellule « case cochée » : Oui + date, ou tiret. */
const check = (v, date) => (v ? T(date ? `Oui · ${fr(date)}` : 'Oui', 'green') : T('—', 'muted'));
const letterCells = letter => (letter ? [check(letter.sent, letter.sentAt), check(letter.clientSigned, letter.clientSignedAt), check(letter.expertSigned, letter.expertSignedAt)] : [T('—', 'muted'), T('—', 'muted'), T('—', 'muted')]);
const stateCell = row => (row.letter ? T(STATES[row.state]?.label || row.state, STATES[row.state]?.tone || '') : T('Non suivie', 'red'));

const CONFIG = {
  ebics: {
    summarize: summarizeEbics, byCdm: summarizeEbicsByCdm,
    kpis: s => [kpi('Dossiers', s.total), kpi(`Équipés (${s.pctCovered} %)`, s.covered, 'green'), kpi('Reste à équiper', s.uncovered), kpi('dont En cours', s.inProgress), kpi('Refus client', s.clientRefusal, s.clientRefusal ? 'red' : ''), kpi('Rejets banque', s.blocked, s.blocked ? 'red' : ''), kpi('Banques suivies', s.banks), kpi('Mandats restant à signer — clients', s.remainingClientSignatures, s.remainingClientSignatures ? 'red' : 'green'), kpi('Mandats restant à signer — experts-comptables', s.remainingExpertSignatures, s.remainingExpertSignatures ? 'red' : 'green')],
    cdmColumns: [{ key: 'total', label: 'Dossiers' }, { key: 'covered', label: 'Équipés' }, { key: 'uncovered', label: 'Reste à équiper' }, { key: 'inProgress', label: 'dont En cours' }, { key: 'clientRefusal', label: 'Refus client' }, { key: 'remainingClientSignatures', label: 'Reste signatures client' }, { key: 'remainingExpertSignatures', label: 'Reste signatures expert' }, { key: 'pctCovered', label: '% équipés', pct: true }],
    todoTitle: 'Dossiers restant à équiper',
    isTodo: r => !r.covered && !r.clientRefusal,
    head: ['Banques', 'Statut', 'Motif d’absence'],
    cells: r => [
      T(r.banks.length ? r.banks.map(b => `${b.name} (${EBICS_STATUS[b.status]?.label || b.status})`).join(', ') : 'Aucune banque suivie', r.banks.length ? '' : 'muted'),
      r.bankRejected ? T('Rejet banque', 'red') : r.inProgress ? T('En cours', 'amber') : T('À lancer'),
      r.reason?.reason ? T(`${EBICS_ABSENCE_REASONS[r.reason.reason] || r.reason.reason}${r.reason.comment ? ` — ${r.reason.comment}` : ''}`) : T('Non renseigné', 'red'),
    ],
    doneTitle: 'Dossiers équipés (au moins une banque active et validée)', doneLabel: r => r.client.nom,
    // Dans la liste des dossiers équipés, le motif d’absence n’a pas lieu d’être.
    doneHead: ['Banques', 'Statut'],
    // Un dossier couvert ne doit jamais réutiliser le statut « Non équipé » ni un motif d’absence.
    doneCells: r => [
      T(r.banks.filter(b => b.active && b.status === 'validated').map(b => `${b.name} (Validé)`).join(', ') || 'Banque validée', 'green'),
      T('Équipé', 'green'),
    ],
  },
  lm: {
    summarize: summarizeRegister, byCdm: summarizeByCdm,
    kpis: s => [kpi('Dossiers actifs', s.total), kpi('Sans lettre suivie', s.notTracked, s.notTracked ? 'red' : ''), kpi('À envoyer', s.toSend), kpi(`Envoyées (${s.pctSent} %)`, s.sent), kpi(`Signées client (${s.pctSigned} %)`, s.clientSigned, 'green'), kpi('Reste (client)', s.remaining), kpi('Attente cabinet', s.awaitingCabinet)],
    cdmColumns: [{ key: 'total', label: 'Dossiers' }, { key: 'sent', label: 'Envoyées' }, { key: 'clientSigned', label: 'Signées client' }, { key: 'remaining', label: 'Reste' }, { key: 'awaitingCabinet', label: 'Attente cabinet' }, { key: 'pctSigned', label: '% signées', pct: true }],
    todoTitle: 'Lettres à traiter',
    isTodo: r => r.state !== 'complete',
    head: ['Envoyée', 'Signée client', 'Signée expert', 'Statut'],
    cells: r => [...letterCells(r.letter), stateCell(r)],
    doneTitle: 'Lettres complètes (envoyée, signée par le client et par l’expert)', doneLabel: r => r.client.nom,
    doneCells: r => [...letterCells(r.letter), T('Complète', 'green')],
  },
  fe: {
    summarize: summarizeFe, byCdm: summarizeFeByCdm,
    kpis: s => [kpi('Dossiers actifs', s.total), kpi('Diagnostic réalisé', s.diagnosticDone), kpi('Logiciel en place', s.softwareInPlace), kpi('PA agréée', s.paApproved), kpi(`Plateforme choisie · ${s.paByClient} choix client`, s.paChosen), kpi('Annuaire', s.directoryRegistered), kpi('Compte OPCO ouvert', s.opcoOpened)],
    cdmColumns: [{ key: 'total', label: 'Dossiers' }, { key: 'diagnosticDone', label: 'Diagnostic' }, { key: 'softwareInPlace', label: 'Logiciel' }, { key: 'paApproved', label: 'PA agréée' }, { key: 'paChosen', label: 'PA choisie' }, { key: 'paByClient', label: 'Choix client' }, { key: 'directoryRegistered', label: 'Annuaire' }, { key: 'opcoOpened', label: 'OPCO ouvert' }],
    todoTitle: 'Dispositifs FE à compléter',
    isTodo: r => !r.followup?.diagnosticDone || !hasPa(r.followup) || !r.followup?.directoryRegistered,
    head: ['Diagnostic', 'Plateforme choisie', 'Annuaire', 'Statut FE'],
    cells: r => {
      const f = r.followup;
      const platformNames = (f?.platforms || []).map(p => `${p.name} (${p.usage === 'reception' ? 'réception' : p.usage === 'emission' ? 'émission' : 'les deux'})`).join(' · ');
      const pa = platformNames ? T(`${platformNames}${f?.paChosenByClient ? ' (choix du client)' : ''}`) : f?.paName ? T(`${f.paName}${f.paChosenByClient ? ' (choix du client)' : ''}`) : f?.paChosenByClient ? T('Choix du client', 'blue') : T('À choisir', 'red');
      return [check(!!f?.diagnosticDone, f?.diagnosticAt), pa, check(!!f?.directoryRegistered), !r.followup?.diagnosticDone || !hasPa(f) || !f?.directoryRegistered ? T('À compléter', 'amber') : T('Pris en compte', 'green')];
    },
    doneTitle: 'Dispositifs FE pris en compte (sans condition de lettre de mission)', doneLabel: r => r.client.nom,
    doneHead: ['Diagnostic', 'Plateforme choisie', 'Annuaire', 'Statut FE'],
    doneCells: r => {
      const f = r.followup;
      const platformNames = (f?.platforms || []).map(p => `${p.name} (${p.usage === 'reception' ? 'réception' : p.usage === 'emission' ? 'émission' : 'les deux'})`).join(' · ');
      const pa = platformNames ? T(`${platformNames}${f?.paChosenByClient ? ' (choix du client)' : ''}`, 'green') : f?.paName ? T(`${f.paName}${f.paChosenByClient ? ' (choix du client)' : ''}`, 'green') : T('Choix du client', 'green');
      return [check(true, f?.diagnosticAt), pa, check(!!f?.directoryRegistered), T('Pris en compte', 'green')];
    },
  },
  exceptional: {
    summarize: summarizeExceptional, byCdm: summarizeExceptionalByCdm,
    kpis: s => [kpi('Lettres suivies', s.letters), kpi('Dossiers concernés', s.clients), kpi('En cours', s.open), kpi('À envoyer', s.toSend, s.toSend ? 'red' : ''), kpi('Attente client', s.awaitingClient), kpi('Attente expert', s.awaitingExpert), kpi('Complètes', s.complete, 'green')],
    cdmColumns: [{ key: 'letters', label: 'Lettres' }, { key: 'clients', label: 'Dossiers' }, { key: 'open', label: 'En cours' }, { key: 'toSend', label: 'À envoyer' }, { key: 'awaitingClient', label: 'Attente client' }, { key: 'awaitingExpert', label: 'Attente expert' }, { key: 'complete', label: 'Complètes' }],
    todoTitle: 'Lettres en cours',
    isTodo: r => r.state !== 'complete',
    head: ['Objet', 'Envoyée', 'Signée client', 'Signée expert', 'Statut'],
    cells: r => [T(r.letter.label || '—'), ...letterCells(r.letter), stateCell(r)],
    doneTitle: 'Lettres complètes', doneLabel: r => `${r.client.nom} — ${r.letter.label || '—'}`,
    doneCells: r => [T(r.letter.label || '—'), ...letterCells(r.letter), T('Complète', 'green')],
  },
};

/**
 * Modèle d'un rapport. rows = registre du cadre (buildEbicsRegister, buildLetterRegister, buildFeRegister ou buildExceptionalRows).
 * cdm = null → rapport général du cabinet (avec synthèse par CDM) ; sinon rapport du CDM indiqué.
 */
export function buildFrameReport({ frame, rows = [], cdm = null }) {
  const cfg = CONFIG[frame];
  if (!cfg) throw new Error(`Cadre inconnu : ${frame}`);
  const scoped = cdm ? rows.filter(r => r.cdm === cdm) : rows;
  if (frame === 'ebics') {
    const summary = summarizeEbics(scoped);
    const withCdm = !cdm;
    const rowFor = r => [T(r.client.nom, 'strong'), ...(withCdm ? [T(r.cdm)] : []), T(r.banks.map(b => `${b.name} (${EBICS_STATUS[b.status]?.label || b.status})`).join(', ') || 'Aucune banque', 'muted'), T(String(r.banks.filter(b => b.active && b.status !== 'removed' && !b.clientSigned).length)), T(String(r.banks.filter(b => b.active && b.status !== 'removed' && !b.expertSigned).length)), T(r.reason?.reason ? `${EBICS_ABSENCE_REASONS[r.reason.reason] || r.reason.reason}${r.reason.comment ? ` — ${r.reason.comment}` : ''}` : '—')];
    const section = (title, list, empty) => ({ title: `${title} (${list.length})`, head: ['Client', ...(withCdm ? ['CDM'] : []), 'Banques', 'Reste à signer — client', 'Reste à signer — expert-comptable', 'Motif / précision'], rows: list.sort(byCdmThenName).map(rowFor), empty });
    const refus = scoped.filter(r => r.clientRefusal);
    const ongoing = scoped.filter(r => !r.covered && !r.clientRefusal && r.inProgress);
    const toLaunch = scoped.filter(r => !r.covered && !r.clientRefusal && !r.inProgress);
    const rejected = scoped.filter(r => r.bankRejected && !r.clientRefusal);
    const equipped = scoped.filter(r => r.covered);
    return { frame, frameTitle: REPORT_FRAMES[frame], cdm, title: cdm ? `Rapport du chargé de mission — ${cdm}` : 'Rapport général du cabinet',
      kpis: cfg.kpis(summary), cdmTable: withCdm ? { columns: cfg.cdmColumns, rows: cfg.byCdm(rows) } : null,
      sections: [section('Dossiers en cours', ongoing, 'Aucun dossier en cours.'), section('Dossiers à équiper / à lancer', toLaunch, 'Aucun dossier à lancer.'), section('Refus client', refus, 'Aucun refus client.'), section('Dossiers équipés', equipped, 'Aucun dossier équipé.'), section('Suivi des rejets bancaires', rejected, 'Aucun rejet bancaire.')],
      todo: { title: '', head: [], rows: [], empty: '' }, done: { title: '', head: [], rows: [], empty: '' } };
  }
  const summary = cfg.summarize(scoped);
  const todo = scoped.filter(cfg.isTodo).sort(byCdmThenName);
  const done = scoped.filter(r => !cfg.isTodo(r)).sort(byCdmThenName);
  const withCdm = !cdm;
  const head = ['Client', ...(withCdm ? ['CDM'] : []), ...cfg.head];
  const rowFor = r => [T(r.client.nom, 'strong'), ...(withCdm ? [T(r.cdm)] : []), ...cfg.cells(r)];
  // Le rapport ne présente plus un bloc indifférencié : chaque cause d'attente est isolée.
  const letterBuckets = [
    ['Non suivis', r => !r.letter],
    ['À envoyer', r => r.letter && r.state === 'to_send'],
    ['Envoi à vérifier', r => r.letter && r.state === 'not_specified'],
    ['Envoyée · signatures attendues', r => r.letter && r.state === 'awaiting_both'],
    ['En attente du client', r => r.letter && r.state === 'awaiting_client'],
    ['En attente de l’expert', r => r.letter && r.state === 'awaiting_expert'],
  ];
  const todoSections = (frame === 'lm' || frame === 'fe' || frame === 'exceptional')
    ? (frame === 'fe' ? [['Dispositif FE à compléter', cfg.isTodo]] : frame === 'exceptional' ? letterBuckets.slice(1) : letterBuckets).map(([title, test]) => {
        const list = todo.filter(test).sort(byCdmThenName);
        return { title: `${title} (${list.length})`, head, rows: list.map(rowFor), empty: `Aucune lettre dans la catégorie « ${title} ».` };
      })
    : null;
  return {
    frame, frameTitle: REPORT_FRAMES[frame], cdm,
    title: cdm ? `Rapport du chargé de mission — ${cdm}` : 'Rapport général du cabinet',
    kpis: cfg.kpis(summary),
    cdmTable: withCdm ? { columns: cfg.cdmColumns, rows: cfg.byCdm(rows) } : null,
    todo: { title: `${cfg.todoTitle} (${todo.length})`, head, rows: todo.map(rowFor), empty: 'Rien à traiter : tout est à jour.' },
    todoSections,
    done: {
      title: `${cfg.doneTitle} (${done.length})`,
      head: ['Client', ...(withCdm ? ['CDM'] : []), ...(cfg.doneHead || cfg.head)],
      rows: done.map(r => [T(r.client.nom, 'strong'), ...(withCdm ? [T(r.cdm)] : []), ...(cfg.doneCells || cfg.cells)(r)]),
      empty: 'Aucun dossier à jour pour le moment.',
    },
  };
}

/** Un ou plusieurs modèles selon la portée choisie : cabinet, un CDM, ou un rapport par CDM. */
export function buildReports({ frame, rows = [], scope = SCOPE_CABINET }) {
  if (scope === SCOPE_CABINET) return [buildFrameReport({ frame, rows })];
  if (scope === SCOPE_ALL_CDM) return listCdms(rows).map(cdm => buildFrameReport({ frame, rows, cdm }));
  return [buildFrameReport({ frame, rows, cdm: scope })];
}

export function reportFileTitle({ frame, scope, date = new Date() }) {
  const day = date.toISOString().slice(0, 10);
  const who = scope === SCOPE_CABINET ? 'cabinet' : scope === SCOPE_ALL_CDM ? 'par CDM' : scope;
  return `${REPORT_FRAMES[frame]} — ${who} — ${day}`;
}

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cell = c => (typeof c === 'object' && c !== null ? `<td class="${esc(c.tone)}">${esc(c.text)}</td>` : `<td>${esc(c)}</td>`);

function renderOne(m, meta, first) {
  const table = (head, rows, empty) => rows.length
    ? `<table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(cell).join('')}</tr>`).join('')}</tbody></table>`
    : `<p class="empty">${esc(empty)}</p>`;
  const cdm = m.cdmTable;
  const sum = k => cdm.rows.reduce((n, r) => n + (r[k] || 0), 0);
  return `<section class="report${first ? '' : ' break'}" data-frame="${esc(m.frame)}">
    <header><div class="brand">${esc(meta.cabinet || 'Novacab Process')}</div><h1>${esc(m.frameTitle)}</h1><h2>${esc(m.title)}</h2>
      <div class="meta">Édition Novacab Process · état au ${esc(meta.dateLabel)} · dossiers actifs uniquement</div></header>
    <div class="kpis">${m.kpis.map(k => `<div class="kpi ${esc(k.tone)}"><span>${esc(k.label)}</span><strong>${esc(k.value)}</strong></div>`).join('')}</div>
    ${cdm ? `<h3>Synthèse par chargé de mission</h3>${cdm.rows.length ? `<table><thead><tr><th>CDM</th>${cdm.columns.map(c => `<th class="num">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${cdm.rows.map(r => `<tr><td><b>${esc(r.cdm)}</b></td>${cdm.columns.map(c => `<td class="num">${esc(c.pct ? `${r[c.key]} %` : r[c.key])}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Total</td>${cdm.columns.map(c => `<td class="num">${c.pct ? '' : esc(sum(c.key))}</td>`).join('')}</tr></tfoot></table>` : '<p class="empty">Aucun dossier.</p>'}` : ''}
    ${m.sections ? m.sections.map(s => `<h3>${esc(s.title)}</h3>${table(s.head, s.rows, s.empty)}`).join('') : `${m.todoSections ? m.todoSections.map(s => `<h3>${esc(s.title)}</h3>${table(s.head, s.rows, s.empty)}`).join('') : `<h3>${esc(m.todo.title)}</h3>${table(m.todo.head, m.todo.rows, m.todo.empty)}`}<h3>${esc(m.done.title)}</h3>${table(m.done.head, m.done.rows, m.done.empty)}`} 
  </section>`;
}

const STYLE = `@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:10pt/1.4 Arial,sans-serif;color:#172033;margin:0}
.report.break{break-before:page}.report[data-frame="ebics"] .kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}.report[data-frame="ebics"] .kpi{min-width:0;padding:7px 9px}.report[data-frame="ebics"] .kpi strong{font-size:14pt}.report[data-frame="ebics"] table{table-layout:fixed}.report[data-frame="ebics"] th:nth-last-child(3),.report[data-frame="ebics"] td:nth-last-child(3),.report[data-frame="ebics"] th:nth-last-child(2),.report[data-frame="ebics"] td:nth-last-child(2){width:12%;text-align:center}.report[data-frame="ebics"] th:last-child,.report[data-frame="ebics"] td:last-child{width:24%}.report[data-frame="ebics"] td{overflow-wrap:anywhere}.report[data-frame="ebics"] h3{margin-top:14px}.report[data-frame="ebics"] table{font-size:8.2pt}.report[data-frame="ebics"] th{font-size:7.3pt}.report[data-frame="ebics"] tr{break-inside:avoid}.report>header{background:linear-gradient(115deg,#142b4a 0%,#1d4967 68%,#236b68 100%);color:#fff;padding:17px 20px 15px;border-radius:10px;margin-bottom:13px;print-color-adjust:exact;-webkit-print-color-adjust:exact}.brand{font-size:9pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#c8e5e7}h1{font-size:21pt;margin:5px 0 0;color:#fff}h2{font-size:13pt;margin:3px 0 0;color:#e1edf4;font-weight:600}
.meta{color:#d1e0e9;font-size:9pt;margin:7px 0 0}h3{font-size:11.5pt;margin:18px 0 6px;border-bottom:1px solid #dbe2ea;padding-bottom:4px;break-after:avoid}
.kpis{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.kpi{border:1px solid #d5e0e9;border-top:3px solid #2b7180;background:#f4f8fb;border-radius:7px;padding:7px 11px;min-width:112px;print-color-adjust:exact;-webkit-print-color-adjust:exact}.kpi span{display:block;font-size:8pt;color:#64748b}.kpi strong{font-size:15pt}.kpi.red strong{color:#b4443a}.kpi.green strong{color:#2f7d5f}
table{width:100%;border-collapse:collapse;font-size:9pt}thead{display:table-header-group}tr{break-inside:avoid}th{background:#f1f5f9;color:#475569;font-size:8pt;text-transform:uppercase;letter-spacing:.03em;text-align:left;padding:6px 7px;border-bottom:1px solid #cbd5e1}
td{padding:5px 7px;border-bottom:1px solid #e8edf3;vertical-align:top}.num{text-align:right}tfoot td{font-weight:700;background:#f1f5f9}td.red{color:#b4443a;font-weight:700}td.green{color:#2f7d5f}td.amber{color:#9a6f2a;font-weight:700}td.blue{color:#2f5f9e}td.muted{color:#94a3b8}td.strong{font-weight:700}
.empty{color:#64748b;font-style:italic}.done{font-size:9pt;color:#475569;margin:4px 0 0}.foot{margin-top:18px;font-size:8pt;color:#94a3b8}`;

/** Document HTML complet, prêt à imprimer. meta : { cabinet, date (Date), title }. */
export function renderReportsHtml(models, meta = {}) {
  const date = meta.date || new Date();
  const m = { ...meta, dateLabel: date.toLocaleDateString('fr-FR') };
  const body = models.length ? models.map((model, i) => renderOne(model, m, i === 0)).join('') : '<p class="empty">Aucun chargé de mission : aucun dossier actif.</p>';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(meta.title || 'Rapport Administration')}</title><style>${STYLE}</style></head><body>${body}<div class="foot">Document généré par Novacab Process — reflet des données au moment de l’export.</div><script>window.addEventListener('load',()=>{window.focus();window.print()})</script></body></html>`;
}

/** Ouvre la fenêtre d'impression (PDF via « Enregistrer au format PDF »). Retourne false si le navigateur bloque la fenêtre. */
export function openReportWindow(html) {
  const win = window.open('', '_blank');
  if (!win) return false;
  win.opener = null;
  win.document.open(); win.document.write(html); win.document.close();
  return true;
}
