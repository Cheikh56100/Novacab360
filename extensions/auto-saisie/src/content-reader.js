function normalizeText(value = '') { return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('fr-FR').replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function parsePortfolioRows(rows, headers) {
  const normalizedHeaders = headers.map(normalizeText);
  const dossierIndex = normalizedHeaders.findIndex((h) => /^(DOSSIER|SOCIETE|ENTREPRISE)$/.test(h));
  const bankIndex = normalizedHeaders.findIndex((h) => /FLUX BANCAIRE/.test(h));
  if (dossierIndex < 0 || bankIndex < 0) return { supported: false, dossiers: [] };
  const dossiers = rows.map((cells) => { const name = String(cells[dossierIndex] || '').trim(); const match = String(cells[bankIndex] || '').match(/\d+/); const bankPending = match ? Number(match[0]) : null; return { name, bankPending, hasBankWork: bankPending !== null && bankPending > 0 }; }).filter((row) => row.name);
  return { supported: true, dossierCount: dossiers.length, dossiersWithBankWork: dossiers.filter((row) => row.hasBankWork).length, bankPendingTotal: dossiers.reduce((sum, row) => sum + (row.bankPending || 0), 0), dossiers };
}

function isVisible(element) {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
}
function text(element) { return String(element?.innerText || element?.textContent || '').replace(/\s+/g, ' ').trim(); }
function headerIndex(headers, patterns) { return headers.findIndex((h) => patterns.some((pattern) => pattern.test(normalizeText(h)))); }
function readRows() {
  const tables = [...document.querySelectorAll('table,[role="grid"]')].filter(isVisible);
  const entries = [];
  for (const table of tables) {
    const headerNodes = [...table.querySelectorAll('thead th,thead td,[role="columnheader"]')].filter(isVisible);
    const headers = headerNodes.map(text);
    if (!headers.length) continue;
    const accountIndex = headerIndex(headers, [/N COMPTE/, /COMPTE/]);
    const labelIndex = headerIndex(headers, [/INTITULE/, /LIBELLE/, /DESCRIPTION/]);
    const dateIndex = headerIndex(headers, [/^DATE$/, /JOUR/]);
    const debitIndex = headerIndex(headers, [/DEBIT/]);
    const creditIndex = headerIndex(headers, [/CREDIT/]);
    const pieceIndex = headerIndex(headers, [/PIECE/]);
    const importCommentIndex = headerIndex(headers, [/COMMENTAIRE.*IMPORT/, /IMPORT.*COMMENTAIRE/]);
    const humanCommentIndex = headerIndex(headers, [/COMMENTAIRE.*(COLLABORATEUR|INTERNE|HUMAIN)/, /(COLLABORATEUR|INTERNE|HUMAIN).*COMMENTAIRE/]);
    const genericCommentIndices = headers.map((header, index) => ({ header: normalizeText(header), index }))
      .filter(item => /COMMENTAIRE/.test(item.header) && item.index !== importCommentIndex && item.index !== humanCommentIndex);
    const attachmentIndex = headerIndex(headers, [/JUSTIFICATIF/, /PIECE JOINTE/, /DOCUMENT JOINT/, /FICHIER/]);
    const referenceIndex = headerIndex(headers, [/REFERENCE BANCAIRE/, /REFERENCE IMPORT/]);
    const interbankCodeIndex = headerIndex(headers, [/CODE INTERBANCAIRE/, /CODE BANQUE/]);
    if (accountIndex < 0 || labelIndex < 0) continue;
    const rowNodes = [...table.querySelectorAll('tbody tr,[role="row"]')].filter(isVisible);
    for (const row of rowNodes) {
      const cells = [...row.querySelectorAll(':scope > td,:scope > [role="gridcell"]')];
      if (cells.length < Math.max(accountIndex, labelIndex) + 1) continue;
      const values = cells.map(text);
      const account = values[accountIndex] || '';
      const label = values[labelIndex] || '';
      if (!label || !/\d{3,}/.test(account)) continue;
      entries.push({
        rowText: text(row), account: account.match(/\d{3,}/)?.[0] || account,
        label, date: dateIndex >= 0 ? values[dateIndex] : '',
        debit: debitIndex >= 0 ? values[debitIndex] : '',
        credit: creditIndex >= 0 ? values[creditIndex] : '',
        piece: pieceIndex >= 0 ? values[pieceIndex] : '',
        sourceFlowId: row.getAttribute('data-flow-id') || row.getAttribute('data-transaction-id') || '',
        sourceEntryId: row.getAttribute('data-entry-id') || '',
        importComment: importCommentIndex >= 0 ? values[importCommentIndex] : '',
        humanComment: humanCommentIndex >= 0 ? values[humanCommentIndex] : '',
        unclassifiedComment: genericCommentIndices.map(item => values[item.index]).filter(Boolean).join(' '),
        reference: referenceIndex >= 0 ? values[referenceIndex] : '',
        interbankCode: interbankCodeIndex >= 0 ? values[interbankCodeIndex] : '',
        attachments: attachmentIndex >= 0 && values[attachmentIndex] ? [{ name: values[attachmentIndex], source: 'visible_cell' }] : [],
        complementaryText: values.filter((_, i) => i !== accountIndex && i !== labelIndex).join(' '),
        // Le nœud n'est jamais transmis au popup ; il sert seulement à dédoublonner la lecture.
        fingerprint: normalizeText(values.join('|'))
      });
    }
  }
  const seen = new Set();
  return entries.filter((entry) => {
    if (seen.has(entry.fingerprint)) return false;
    seen.add(entry.fingerprint);
    delete entry.fingerprint;
    return true;
  });
}


function ownText(element) {
  return [...element.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
}
function hasActiveMarker(element) {
  for (let node = element, depth = 0; node && node.nodeType === 1 && depth < 4; node = node.parentElement, depth++) {
    const current = node.getAttribute('aria-current');
    if (node.getAttribute('aria-selected') === 'true' || (current && current !== 'false')) return true;
    const cls = String(node.className?.baseVal ?? node.className ?? '');
    if (/(^|[\s_-])(active|selected|current)([\s_-]|$)/i.test(cls)) return true;
  }
  return false;
}
// Collecte (sans rien modifier) les textes susceptibles d'être le nom du dossier ouvert.
// Les classes CSS de MyUnisoft ne sont pas connues : on lit aussi la barre d'onglets du haut de page.
function collectDossierCandidates() {
  const out = [];
  const seen = new Set();
  const push = (source, value, element) => {
    const t = String(value || '').replace(/\s+/g, ' ').trim();
    if (t.length < 2 || t.length > 120) return;
    const rect = element ? element.getBoundingClientRect() : null;
    const key = `${source}|${t}|${rect ? Math.round(rect.top) + ':' + Math.round(rect.left) : ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      source, text: t, active: element ? hasActiveMarker(element) : false,
      top: rect ? Math.round(rect.top) : null, left: rect ? Math.round(rect.left) : null,
      tag: element ? element.tagName.toLowerCase() : '',
      cls: element ? String(element.className?.baseVal ?? element.className ?? '').slice(0, 80) : ''
    });
  };
  push('title', document.title, null);
  document.querySelectorAll('[aria-selected="true"],[aria-current]:not([aria-current="false"]),.tab-title,.company-name,[class*="society"],[class*="company"],[class*="dossier"]').forEach((el) => {
    if (isVisible(el)) push('selector', ownText(el) || text(el), el);
  });
  for (const el of document.body.querySelectorAll('span,div,a,li,button,p,b,strong,label,h1,h2,h3')) {
    if (out.length > 60) break;
    const rect = el.getBoundingClientRect();
    if (rect.top >= 45 || rect.bottom <= 0 || rect.height > 60 || rect.left < 110 || rect.width === 0) continue;
    const own = ownText(el);
    if (own && isVisible(el)) push('topbar', own, el);
  }
  return out;
}

// Lecture par position à l'écran : sert quand le tableau n'est pas un <table> / role="grid".
// On repère l'en-tête « N° Compte », puis on rattache chaque texte visible à la colonne dont il est le plus proche.
function describeNode(el) {
  const chain = [];
  for (let n = el, d = 0; n && n.nodeType === 1 && d < 5; n = n.parentElement, d++) {
    chain.push(`${n.tagName.toLowerCase()}${n.getAttribute('role') ? '[role=' + n.getAttribute('role') + ']' : ''}.${String(n.className?.baseVal ?? n.className ?? '').trim().split(/\s+/).slice(0, 3).join('.').slice(0, 60)}`);
  }
  return chain;
}
function readRowsByGeometry() {
  const H = window.innerHeight;
  const leaves = [];
  for (const el of document.body.querySelectorAll('*')) {
    const own = ownText(el);
    if (!own || own.length > 200) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > H) continue;
    if (!isVisible(el)) continue;
    leaves.push({ text: own, top: r.top, bottom: r.bottom, left: r.left, mid: (r.top + r.bottom) / 2, el });
  }
  const anchors = leaves.filter((l) => normalizeText(l.text) === 'N COMPTE').sort((a, b) => a.top - b.top);
  const entries = [];
  let structure = null;
  anchors.forEach((anchor, i) => {
    const band = leaves.filter((l) => Math.abs(l.top - anchor.top) < 6).sort((a, b) => a.left - b.left);
    const headers = band.map((l) => ({ name: normalizeText(l.text), left: l.left }));
    if (!headers.some((h) => /^(INTITULE|LIBELLE|DESCRIPTION)$/.test(h.name))) return;
    const colOf = (cell) => { let idx = -1; headers.forEach((h, k) => { if (cell.left >= h.left - 8) idx = k; }); return idx; };
    const accountCol = headers.findIndex((h) => h.name === 'N COMPTE');
    const limit = anchors[i + 1] ? anchors[i + 1].top : H;
    const region = leaves.filter((l) => l.top > anchor.bottom - 1 && l.top < limit);
    const accountCells = region.filter((l) => colOf(l) === accountCol && /^\d{3,}[A-Z0-9]*$/i.test(l.text.replace(/\s+/g, '')));
    if (accountCells.length && !structure) structure = { header: describeNode(anchor.el), accountCell: describeNode(accountCells[0].el) };
    for (const acc of accountCells) {
      const cells = region.filter((l) => Math.abs(l.mid - acc.mid) < 8).sort((a, b) => a.left - b.left);
      const row = {};
      for (const c of cells) {
        const k = colOf(c); if (k < 0) continue;
        row[k] = row[k] ? `${row[k]} ${c.text}` : c.text;
      }
      const byName = (re) => { const k = headers.findIndex((h) => re.test(h.name)); return k >= 0 ? (row[k] || '') : ''; };
      const label = byName(/^(INTITULE|LIBELLE|DESCRIPTION)$/);
      if (!label) continue;
      const accountText = row[accountCol] || acc.text;
      entries.push({
        rowText: cells.map((c) => c.text).join(' '),
        account: accountText.match(/\d{3,}[A-Z0-9]*/i)?.[0] || accountText,
        label, date: byName(/^(DATE|JOUR)$/), debit: byName(/DEBIT/), credit: byName(/CREDIT/), piece: byName(/PIECE/),
        sourceFlowId: acc.el.closest('[data-flow-id],[data-transaction-id]')?.getAttribute('data-flow-id') || acc.el.closest('[data-flow-id],[data-transaction-id]')?.getAttribute('data-transaction-id') || '',
        sourceEntryId: acc.el.closest('[data-entry-id]')?.getAttribute('data-entry-id') || '',
        importComment: byName(/COMMENTAIRE.*IMPORT|IMPORT.*COMMENTAIRE/),
        humanComment: byName(/COMMENTAIRE.*(COLLABORATEUR|INTERNE|HUMAIN)|(COLLABORATEUR|INTERNE|HUMAIN).*COMMENTAIRE/),
        unclassifiedComment: byName(/^COMMENTAIRE$/),
        reference: byName(/REFERENCE BANCAIRE|REFERENCE IMPORT/),
        interbankCode: byName(/CODE INTERBANCAIRE|CODE BANQUE/),
        attachments: byName(/JUSTIFICATIF|PIECE JOINTE|DOCUMENT JOINT|FICHIER/) ? [{ name: byName(/JUSTIFICATIF|PIECE JOINTE|DOCUMENT JOINT|FICHIER/), source: 'visible_cell' }] : [],
        complementaryText: Object.entries(row).filter(([k]) => Number(k) !== accountCol && headers[k] && !/^(INTITULE|LIBELLE|DESCRIPTION)$/.test(headers[k].name)).map(([, v]) => v).join(' ')
      });
    }
  });
  const seen = new Set();
  const unique = entries.filter((e) => { const f = normalizeText(`${e.date}|${e.account}|${e.label}|${e.rowText}`); if (seen.has(f)) return false; seen.add(f); return true; });
  return { entries: unique, anchors: anchors.length, structure };
}

function readVisiblePage() {
  const visibleText = String(document.body?.innerText || '').slice(0, 16000);
  const normalized = normalizeText(visibleText);
  const url = location.origin + location.pathname;
  const pageType = /INTEGRATION BANCAIRE EN ATTENTE/.test(normalized) ? 'bank_pending'
    : /ACCOUNTING NEWENTRY|NOUVELLE ECRITURE/.test(normalizeText(url + ' ' + visibleText)) ? 'new_entry'
      : /SUIVI DE VOS SOCIETES|SUIVI DE VOS SOCIETES/.test(normalized) ? 'portfolio'
        : 'unknown';
  const tableEntries = readRows();
  const geo = tableEntries.length ? null : readRowsByGeometry();
  let portfolio = null;
  const tables = [...document.querySelectorAll('table')].filter(isVisible);
  for (const table of tables) {
    const headers = [...table.querySelectorAll('thead th,thead td')].map(text);
    if (!headers.length) continue;
    const rows = [...table.querySelectorAll('tbody tr')].filter(isVisible).map((row) => [...row.querySelectorAll(':scope > td')].map(text));
    const parsed = parsePortfolioRows(rows, headers);
    if (parsed.supported) { portfolio = parsed; break; }
  }
  const dossierName = [...document.querySelectorAll('[aria-current="page"],.tab-title,.company-name,[class*="society"],[class*="company"]')]
    .filter(isVisible).map(text).find((value) => value && value.length < 120) || document.title;
  return {
    title: document.title, url, pageType, dossierName,
    dossierCandidates: collectDossierCandidates(),
    portfolio, entries: tableEntries.length ? tableEntries : geo.entries,
    readerInfo: { mode: tableEntries.length ? 'table' : 'geometry', headerAnchors: geo ? geo.anchors : null, structure: geo ? geo.structure : null, iframes: document.querySelectorAll('iframe').length },
    queueCount: /INTEGRATION BANCAIRE EN ATTENTE\s*\(?\s*(\d+)/.exec(visibleText)?.[1] || null,
    capturedAt: new Date().toISOString()
  };
}


function inspectAccountForm() {
  const visible = (el) => isVisible(el) && !el.disabled;
  const dialogs = [...document.querySelectorAll('[role="dialog"],[aria-modal="true"],.MuiDialog-root')].filter(isVisible);
  const roots = dialogs.length ? dialogs : [document.body];
  const controls = [];
  for (const root of roots) {
    for (const el of root.querySelectorAll('input,textarea,select,[role="combobox"],[contenteditable="true"],[role="textbox"]')) {
      if (!visible(el)) continue;
      const rect = el.getBoundingClientRect();
      const id = el.id || '';
      const labels = [...(el.labels || [])].map(text).filter(Boolean);
      const labelledBy = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
        .map((id) => document.getElementById(id)).filter(Boolean).map(text).filter(Boolean);
      const parentText = text(el.parentElement).slice(0, 180);
      controls.push({ tag: el.tagName.toLowerCase(), type: el.getAttribute('type') || '', role: el.getAttribute('role') || '',
        id, name: el.getAttribute('name') || '', placeholder: el.getAttribute('placeholder') || '',
        ariaLabel: el.getAttribute('aria-label') || '', labels, labelledBy,
        className: String(el.className?.baseVal ?? el.className ?? '').slice(0, 100),
        bounds: { top: Math.round(rect.top), left: Math.round(rect.left), width: Math.round(rect.width), height: Math.round(rect.height) },
        context: parentText });
    }
  }
  const dialogText = dialogs.map((d) => text(d).slice(0, 700));
  const buttons = roots.flatMap((root) => [...root.querySelectorAll('button,[role="button"]')].filter(isVisible)
    .map((el) => ({ text: text(el).slice(0, 100), ariaLabel: el.getAttribute('aria-label') || '', disabled: !!el.disabled })));
  return { url: location.href, dossierCandidates: collectDossierCandidates(), dialogCount: dialogs.length,
    dialogText, controls, buttons: buttons.slice(0, 30), inspectedAt: new Date().toISOString(),
    safety: 'Inspection uniquement : aucun champ modifié, aucun clic, aucune sauvegarde ou validation.' };
}

// Capture clavier : le popup Chrome ferme la liste déroulante MyUnisoft lorsqu'il prend le focus.
// Le raccourci s'exécute directement dans la page et conserve donc le champ actif.
let inspectionShortcutBound = false;
function bindInspectionShortcut() {
  if (inspectionShortcutBound) return;
  inspectionShortcutBound = true;
  document.addEventListener('keydown', async (event) => {
    if (!(event.altKey && event.shiftKey && event.code === 'KeyI')) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      const data = inspectAccountForm();
      await chrome.storage.local.set({ lastFormInspection: data });
      const toast = document.createElement('div');
      toast.textContent = `NOVACAB : inspection capturée (${data.controls.length} champ(s), ${data.dialogCount} fenêtre(s)). Ouvre ensuite l’extension pour copier le diagnostic.`;
      Object.assign(toast.style, { position: 'fixed', zIndex: '2147483647', right: '20px', bottom: '20px', maxWidth: '420px', padding: '12px 16px', background: '#183b3b', color: '#fff', border: '1px solid #42c7b5', borderRadius: '8px', font: '13px/1.4 sans-serif', boxShadow: '0 4px 18px #0005' });
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3500);
    } catch (error) {
      console.error('[NOVACAB AUTO-SAISIE] Inspection clavier impossible', error);
    }
  }, true);
}
bindInspectionShortcut();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'NOVACAB_INSPECT_ACCOUNT_FORM') {
    try { sendResponse({ ok: true, data: inspectAccountForm() }); }
    catch (error) { sendResponse({ ok: false, error: String(error?.message || error) }); }
    return true;
  }
  if (message?.type !== 'NOVACAB_READ_VISIBLE_PAGE') return false;
  try { sendResponse({ ok: true, data: readVisiblePage() }); }
  catch (error) { sendResponse({ ok: false, error: String(error?.message || error) }); }
  return true;
});
