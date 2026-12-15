import { normalizeText } from './analyzer.js';

export function parseEuroCents(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value * 100);
  let text = String(value ?? '').replace(/[\u00a0\u202f\s]/g, '').replace(/EUR|EURO|€/gi, '');
  if (!text) return null;
  const negative = /^\(.*\)$/.test(text) || text.startsWith('-');
  text = text.replace(/[()−-]/g, '');
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  text = text.replace(/[^\d.]/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const amount = Number(text);
  return Number.isFinite(amount) ? Math.round(amount * 100) * (negative ? -1 : 1) : null;
}

export function extractFlowMetadata(flow = {}) {
  const bankText = [flow.bankLabel, flow.importComment].filter(Boolean).join(' ');
  const humanText = [flow.humanComment, flow.accountingComment].filter(Boolean).join(' ');
  const unknownComment = String(flow.unclassifiedComment || '');
  const allText = `${bankText} ${humanText} ${unknownComment}`.trim();
  const references = [...new Set([
    ...(allText.match(/\b(?:REF(?:ERENCE)?|RUM|MANDAT|CHEQUE|CHQ|N°|NO)\s*[:#-]?\s*[A-Z0-9][A-Z0-9./-]{2,}/gi) || []).map(x => x.trim()),
    ...(flow.references || []).map(String)
  ])];
  const interbankCodes = [...new Set([
    ...(bankText.match(/\b(?:SEPA|SCT|SDD|CB|VIR|PRLV|CHEQUE|CHQ)\b/gi) || []).map(x => x.toUpperCase()),
    ...(flow.interbankCodes || []).map(x => String(x).toUpperCase())
  ])];
  const iban = (allText.match(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]){11,30}\b/i) || [])[0] || null;
  const attachments = Array.isArray(flow.attachments) ? flow.attachments.map(item => typeof item === 'string' ? { name: item } : item) : [];
  return {
    bankText,
    humanText,
    unknownComment,
    references,
    interbankCodes,
    iban,
    attachments,
    evidenceSources: [flow.bankLabel && 'bank_label', flow.importComment && 'import_comment', flow.humanComment && 'human_comment', flow.accountingComment && 'accounting_comment', attachments.length && 'attachment'].filter(Boolean)
  };
}

function amountOf(line) {
  const parseSide = value => String(value ?? '').trim() === '' ? 0 : parseEuroCents(value);
  const debit = parseSide(line.debit);
  const credit = parseSide(line.credit);
  if (debit === null && credit === null) return { debit: null, credit: null, amount: null };
  return {
    debit,
    credit,
    amount: Math.max(Math.abs(debit ?? 0), Math.abs(credit ?? 0))
  };
}

function lineFingerprint(line) {
  const money = amountOf(line);
  return [line.date, line.journal, line.piece, line.account, normalizeText(line.label), money.debit, money.credit].map(x => String(x ?? '').trim()).join('|');
}

function flowKey(line) {
  const money = amountOf(line);
  if (line.sourceFlowId) return `source:${String(line.sourceFlowId).trim()}`;
  return ['composite', line.date, line.journal, line.piece, normalizeText(line.label), money.amount].map(x => String(x ?? '').trim()).join('|');
}

function lineIssues(line) {
  const issues = [];
  const { debit, credit } = amountOf(line);
  if (!line.account || !/^\d{3,}[A-Z0-9]*$/i.test(String(line.account).trim())) issues.push('Compte absent ou illisible.');
  if (!line.date) issues.push('Date absente.');
  else if (!validDate(String(line.date))) issues.push('Format de date non reconnu.');
  if (!String(line.label || '').trim()) issues.push('Libellé absent.');
  if (debit === null || credit === null) issues.push('Débit/crédit illisibles.');
  if (debit !== null && credit !== null && debit > 0 && credit > 0) issues.push('Débit et crédit renseignés simultanément sur la même ligne.');
  if (debit !== null && credit !== null && (debit < 0 || credit < 0)) issues.push('Montant négatif à contrôler.');
  return issues;
}

function validDate(value) {
  let year, month, day;
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) [, year, month, day] = match;
  else {
    match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (!match) return false;
    [, day, month, year] = match;
  }
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return date.getFullYear() === Number(year) && date.getMonth() === Number(month) - 1 && date.getDate() === Number(day);
}

export function buildBankFlows(rawLines = []) {
  const rows = rawLines.map((line, index) => ({ ...line, _index: index }));
  const frequencies = new Map();
  for (const row of rows) {
    const fingerprint = lineFingerprint(row);
    frequencies.set(fingerprint, (frequencies.get(fingerprint) || 0) + 1);
  }
  const buckets = new Map();
  for (const row of rows) {
    const key = flowKey(row);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(row);
  }

  return [...buckets.entries()].map(([key, lines]) => {
    const alerts = [];
    const duplicate = lines.some(line => (frequencies.get(lineFingerprint(line)) || 0) > 1);
    if (duplicate) alerts.push('Doublon exact détecté ; rapprochement suspendu.');
    if (lines.length !== 2) alerts.push(lines.length > 2 ? 'Plus de deux lignes partagent cette identité ; association ambiguë.' : 'Contrepartie non trouvée dans les lignes lues.');
    const lineAlertMap = lines.map(lineIssues);
    for (const issues of lineAlertMap) alerts.push(...issues);
    const normalized = lines.map(line => ({ ...line, _money: amountOf(line) }));
    const debitTotal = normalized.reduce((sum, line) => sum + (line._money.debit || 0), 0);
    const creditTotal = normalized.reduce((sum, line) => sum + (line._money.credit || 0), 0);
    if (lines.length === 2 && debitTotal !== creditTotal) alerts.push('Débit et crédit non équilibrés.');
    const debitLines = normalized.filter(line => (line._money.debit || 0) > 0);
    const creditLines = normalized.filter(line => (line._money.credit || 0) > 0);
    if (lines.length === 2 && (!debitLines.length || !creditLines.length || debitLines.length !== 1 || creditLines.length !== 1)) alerts.push('Structure débit/crédit atypique.');
    const bankLines = normalized.filter(line => String(line.account || '').startsWith('512'));
    const counterparties = normalized.filter(line => !String(line.account || '').startsWith('512'));
    if (lines.length === 2 && (bankLines.length !== 1 || counterparties.length !== 1)) alerts.push('Une ligne bancaire 512 et une contrepartie unique sont requises.');
    const balanced = lines.length === 2 && debitTotal === creditTotal && debitTotal > 0 && !alerts.some(a => /simultanément|illisibles|négatif|absent ou illisible/.test(a));
    const safe = balanced && !duplicate && alerts.length === 0;
    const sharedFlowId = lines.map(line => String(line.sourceFlowId || line.transactionId || '')).filter(Boolean);
    const stable = sharedFlowId.length === lines.length && new Set(sharedFlowId).size === 1;
    return {
      flowId: `flow-${hash(key)}`,
      identityKey: key,
      identityConfidence: stable ? 'source_id' : 'composite_unverified',
      status: safe ? 'ready_for_analysis' : 'blocked',
      lines: normalized.map(({ _money, _index, ...line }) => ({ ...line, sourceRowIndex: _index })),
      bankLine: bankLines.length === 1 ? bankLines[0] : null,
      counterparty: counterparties.length === 1 ? counterparties[0] : null,
      bankLabel: bankLines[0]?.bankLabel || bankLines[0]?.label || '',
      importComment: lines.map(line => line.importComment).filter(Boolean).join(' '),
      humanComment: lines.map(line => line.humanComment).filter(Boolean).join(' '),
      unclassifiedComment: lines.map(line => line.unclassifiedComment).filter(Boolean).join(' '),
      attachments: lines.flatMap(line => line.attachments || []),
      debitCents: debitTotal,
      creditCents: creditTotal,
      balanced,
      duplicate,
      alerts: [...new Set(alerts)],
      metadata: extractFlowMetadata({
        bankLabel: bankLines[0]?.bankLabel || bankLines[0]?.label || '',
        importComment: lines.map(line => line.importComment).filter(Boolean).join(' '),
        humanComment: lines.map(line => line.humanComment).filter(Boolean).join(' '),
        accountingComment: lines.map(line => line.accountingComment).filter(Boolean).join(' '),
        unclassifiedComment: lines.map(line => line.unclassifiedComment).filter(Boolean).join(' '),
        references: lines.map(line => line.reference).filter(Boolean),
        interbankCodes: lines.map(line => line.interbankCode).filter(Boolean),
        attachments: lines.flatMap(line => line.attachments || [])
      })
    };
  });
}

function hash(value) {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  return (result >>> 0).toString(16).padStart(8, '0');
}
