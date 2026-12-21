const text = value => value == null ? '' : String(value).trim();
const first = (...values) => values.find(value => value !== undefined && value !== null && text(value) !== '') ?? '';
const numeric = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const safePath = value => text(value).replace(/\\/g, '/').replace(/^\.\//, '').split('/').filter(part => part && part !== '.' && part !== '..').join('/');

export function getMadEntries(payload) {
  const data = payload?.data ?? payload;
  const entries = data?.entries;
  if (!Array.isArray(entries)) throw new Error('Ce fichier ne contient pas de tableau « data.entries » au format MAD.');
  return entries;
}

function accountNumber(movement) {
  return text(movement?.account?.number ?? movement?.account?.accountNumber);
}

function classifyEntry(entry) {
  const journalType = text(entry?.journal?.type).toLowerCase();
  const journalCode = text(entry?.journal?.customerReferenceCode ?? entry?.journal?.name).toUpperCase();
  const numbers = (entry?.movements ?? []).map(accountNumber);
  if (/achat|purchase/.test(journalType) || /^(AC|ACH|ACHAT)$/.test(journalCode)) return 'purchase';
  if (/vente|sale/.test(journalType) || /^(VT|VE|VENTE)$/.test(journalCode)) return 'sale';
  if (journalType || journalCode) return 'other';
  const hasPurchaseAccounts = numbers.some(n => /^(40|60|61|62)/.test(n));
  const hasSalesAccounts = numbers.some(n => /^(41|70|71)/.test(n));
  if (hasPurchaseAccounts && !hasSalesAccounts) return 'purchase';
  if (hasSalesAccounts && !hasPurchaseAccounts) return 'sale';
  return 'other';
}

function sanitizeRawEntry(entry) {
  const clone = JSON.parse(JSON.stringify(entry ?? {}));
  const strip = collection => Object.values(collection ?? {}).forEach(item => {
    if (item && typeof item === 'object' && text(item.type).toUpperCase() === 'BASE64') item.value = '';
  });
  strip(clone.attachments);
  (clone.movements ?? []).forEach(movement => strip(movement?.attachments));
  return clone;
}

function getAttachments(entry) {
  const all = [];
  const add = (collection, origin) => Object.entries(collection ?? {}).forEach(([name, value]) => {
    if (!value || typeof value !== 'object') return;
    all.push({ name, type: text(value.type).toUpperCase(), value: text(value.value), origin });
  });
  add(entry?.attachments, 'entry');
  (entry?.movements ?? []).forEach((movement, index) => add(movement?.attachments, `movement:${index}`));
  const seen = new Set();
  return all.filter(item => {
    const key = `${item.name}|${item.type}|${item.value}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

export function normalizeMadEntry(entry, index = 0) {
  const movements = Array.isArray(entry?.movements) ? entry.movements : [];
  const kind = classifyEntry(entry);
  const partyMovement = movements.find(m => /^(401|404|411|416)/.test(accountNumber(m)));
  const partyName = first(partyMovement?.account?.name, partyMovement?.description, 'Tiers non identifié');
  const partyAccount = accountNumber(partyMovement);
  const invoiceNumber = first(...movements.map(m => m?.invoiceNumber), ...movements.map(m => m?.freeNumber), entry?.invoiceNumber);
  const amounts = movements.reduce((acc, movement) => {
    const number = accountNumber(movement);
    const debit = numeric(movement?.value?.debit);
    const credit = numeric(movement?.value?.credit);
    const amount = numeric(movement?.value?.amount);
    if (/^(6|7)/.test(number)) acc.ht += Math.abs(debit || credit || amount);
    if (/^445/.test(number)) acc.vat += Math.abs(debit || credit || amount);
    if (/^(401|404|411|416)/.test(number)) acc.ttc += Math.abs(debit || credit || amount);
    return acc;
  }, { ht: 0, vat: 0, ttc: 0 });
  const allText = [invoiceNumber, ...movements.map(m => m?.description), entry?.additionalProducerProperties?.comment].join(' ').toLowerCase();
  const documentType = /avoir|credit note|credit memo/.test(allText) ? 'credit_note' : kind;
  const attachments = getAttachments(entry);
  return {
    source_entry_id: first(entry?.producerId, `entry-${index + 1}`),
    source_invoice_number: invoiceNumber || `Écriture ${first(entry?.producerId, index + 1)}`,
    document_type: documentType,
    direction: kind,
    journal_name: first(entry?.journal?.name, entry?.journal?.customerReferenceCode, 'Journal non renseigné'),
    journal_type: text(entry?.journal?.type),
    issue_date: text(entry?.date).slice(0, 10) || null,
    due_date: text(entry?.dueDate).slice(0, 10) || null,
    currency: first(entry?.currency?.code, 'EUR'),
    party_name: partyName,
    party_account: partyAccount,
    totals: { ht: amounts.ht, vat: amounts.vat, ttc: amounts.ttc },
    movements: movements.map(m => ({
      id: text(m?.producerId), description: text(m?.description), account_number: accountNumber(m),
      account_name: text(m?.account?.name), debit: numeric(m?.value?.debit), credit: numeric(m?.value?.credit),
      amount: numeric(m?.value?.amount), invoice_number: text(m?.invoiceNumber),
      lettering: m?.lettering ?? null, analytics: m?.analytics ?? []
    })),
    attachments,
    raw_entry: sanitizeRawEntry(entry)
  };
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne sait pas décompresser cette archive ZIP. Importez le JSON et les PDF séparément.');
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    throw new Error('Impossible de décompresser une entrée ZIP. Vérifiez que l’archive n’est pas protégée par mot de passe et qu’elle est complète.');
  }
}

export async function readMadZip(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error('Archive ZIP invalide : répertoire central introuvable.');
  const count = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  const files = new Map();
  const decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('Répertoire ZIP illisible.');
    const flags = view.getUint16(cursor + 8, true), method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true), nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = safePath(decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength)));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!name || name.endsWith('/')) continue;
    if (flags & 1) throw new Error('Archive ZIP chiffrée : veuillez fournir une archive non protégée.');
    if (view.getUint32(localOffset, true) !== 0x04034b50) continue;
    const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    const content = method === 0 ? compressed : method === 8 ? await inflateRaw(compressed) : null;
    if (!content) throw new Error(`Compression ZIP non prise en charge pour ${name}.`);
    files.set(name, new Blob([content], { type: mimeFromName(name) }));
  }
  const candidates = [...files.entries()].filter(([name]) => name.toLowerCase().endsWith('.json'));
  if (!candidates.length) throw new Error('Aucun fichier JSON trouvé dans cette archive ZIP.');
  for (const [jsonName, blob] of candidates) {
    try {
      const payload = JSON.parse(await blob.text());
      if (Array.isArray(payload?.data?.entries) || Array.isArray(payload?.entries)) return { payload, files, jsonName };
    } catch { /* ignore les JSON annexes non MAD */ }
  }
  throw new Error('Aucun export MAD complet contenant « data.entries » n’a été trouvé dans cette archive ZIP.');
}

export function mimeFromName(name) {
  const ext = text(name).split('.').pop().toLowerCase();
  return ({ pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', xml: 'application/xml', tif: 'image/tiff', tiff: 'image/tiff' })[ext] || 'application/octet-stream';
}

function findFile(files, reference) {
  const wanted = safePath(reference).toLowerCase();
  if (!wanted) return null;
  if (files.has(wanted)) return files.get(wanted);
  for (const [name, file] of files) if (name.toLowerCase() === wanted || name.split('/').pop().toLowerCase() === wanted.split('/').pop()) return file;
  return null;
}

export async function prepareMadImport({ file, extraFiles = [] }) {
  let payload, files = new Map();
  if (file.name.toLowerCase().endsWith('.zip')) {
    const archive = await readMadZip(file); payload = archive.payload; files = archive.files;
  } else {
    payload = JSON.parse(await file.text());
  }
  for (const attachment of extraFiles) files.set(attachment.webkitRelativePath || attachment.name, attachment);
  const entries = getMadEntries(payload);
  const documents = entries.map(normalizeMadEntry).filter(doc => doc.direction !== 'other' || doc.attachments.length > 0);
  for (const document of documents) {
    document.resolved_attachments = document.attachments.map(item => {
      let blob = null;
      if (item.type === 'BASE64' && item.value) {
        try { const raw = atob(item.value.includes(',') ? item.value.split(',').pop() : item.value); const bytes = Uint8Array.from(raw, c => c.charCodeAt(0)); blob = new Blob([bytes], { type: mimeFromName(item.name) }); } catch { /* malformed base64 stays visible as unresolved */ }
      } else if (item.type === 'FILE') blob = findFile(files, item.value);
      else if (item.type === 'URL') blob = findFile(files, item.name) || findFile(files, item.value.split('/').pop().split('?')[0]);
      return { ...item, blob, resolved: Boolean(blob) };
    });
  }
  return { metadata: payload?.metadata ?? {}, accountingFolder: payload?.data?.accountingFolder ?? null, documents, totalEntries: entries.length };
}
