const clean = value => String(value ?? '').trim();

/**
 * Read the local JSON backup produced by the Suivi AGO browser extension.
 * Detection results are returned as evidence only: they never certify a filing.
 */
export function parseAgoBackup(input) {
  let payload = input;
  if (typeof input === 'string') {
    try { payload = JSON.parse(input); }
    catch { throw new Error('Le fichier Suivi AGO ne contient pas un JSON valide.'); }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Array.isArray(payload.clients)) {
    throw new Error('Format Suivi AGO invalide : la liste clients est absente.');
  }
  const seen = new Set();
  const clients = [];
  for (const row of payload.clients) {
    const siren = clean(row?.siren).replace(/\s/g, '');
    if (!/^\d{9}$/.test(siren)) throw new Error('Un dossier Suivi AGO contient un SIREN invalide.');
    if (seen.has(siren)) throw new Error(`Le SIREN ${siren} apparaît plusieurs fois dans la sauvegarde Suivi AGO.`);
    seen.add(siren);
    const infogreffe = row?.lastResult?.infogreffe || null;
    const exercises = Array.isArray(infogreffe?.exercises) ? infogreffe.exercises.flatMap(item => {
      const year = Number(item?.year);
      if (!Number.isInteger(year) || year < 1900 || year > 2200) return [];
      const status = ['Déposé', 'Non déposé'].includes(clean(item?.status)) ? clean(item.status) : 'À vérifier';
      return [{ year, detectedStatus: status, lines: Array.isArray(item?.lines) ? item.lines.map(clean).filter(Boolean).slice(0, 20) : [] }];
    }) : [];
    clients.push({
      siren,
      name: clean(row?.name),
      legalForm: clean(row?.legalForm),
      checkedAt: clean(row?.lastResult?.checkedAt || infogreffe?.capturedAt),
      overallStatus: clean(infogreffe?.depositStatus || infogreffe?.status || 'À vérifier'),
      url: clean(infogreffe?.url),
      excerpt: clean(infogreffe?.excerpt).slice(0, 5000),
      exercises,
    });
  }
  return { schema: 'suivi-ago/1', clients };
}

/** Attach external registry evidence without changing the operational AGO status. */
export function attachInfogreffeEvidence(record, evidence) {
  const current = record && typeof record === 'object' && !Array.isArray(record) ? record : {};
  const externalChecks = current.externalChecks && typeof current.externalChecks === 'object' ? current.externalChecks : {};
  return { ...current, externalChecks: { ...externalChecks, infogreffe: { ...evidence, humanReviewStatus: 'pending' } } };
}


/** Parse a delimited text file while respecting quoted separators and escaped quotes. */
function parseDelimitedText(input) {
  const source = String(input ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const firstLine = source.split('\n', 1)[0] || '';
  const candidates = [';', '\t', ','];
  const delimiter = candidates.sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(cell); cell = '';
    } else if (char === '\n' && !quoted) {
      row.push(cell); cell = '';
      if (row.some(value => clean(value))) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (cell.length || row.length) { row.push(cell); if (row.some(value => clean(value))) rows.push(row); }
  if (!rows.length) throw new Error('Le fichier CSV Suivi AGO est vide.');
  const headers = rows.shift().map(value => clean(value).replace(/^\uFEFF/, ''));
  if (!headers.includes('SIREN')) throw new Error('Format CSV Suivi AGO invalide : colonne SIREN absente.');
  return rows.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

/** Import the CSV export of the Suivi AGO extension. Unlisted is never treated as not filed. */
export function parseAgoCsv(input) {
  const rows = parseDelimitedText(input);
  const seen = new Set();
  const clients = [];
  for (const row of rows) {
    const siren = clean(row.SIREN).replace(/\s/g, '');
    if (!siren) continue;
    if (!/^\d{9}$/.test(siren)) throw new Error(`Le SIREN « ${siren} » est invalide dans le CSV Suivi AGO.`);
    if (seen.has(siren)) throw new Error(`Le SIREN ${siren} apparaît plusieurs fois dans le CSV Suivi AGO.`);
    seen.add(siren);
    const exercises = Object.entries(row).flatMap(([column, rawStatus]) => {
      if (!/^\d{4}$/.test(column)) return [];
      const year = Number(column), raw = clean(rawStatus);
      if (!raw || year < 1900 || year > 2200) return [];
      const normalized = raw.toLocaleLowerCase('fr-FR');
      const detectedStatus = normalized === 'déposé' || normalized === 'depose'
        ? 'Déposé'
        : normalized === 'non déposé' || normalized === 'non depose'
          ? 'Non déposé'
          : 'À vérifier';
      return [{ year, detectedStatus, rawStatus: raw, lines: [raw] }];
    });
    clients.push({
      siren,
      name: clean(row['Société']),
      legalForm: clean(row['Forme']),
      checkedAt: clean(row['Dernier contrôle']),
      overallStatus: clean(row['Résultat Infogreffe']) || 'À vérifier',
      url: '',
      excerpt: '',
      exercises,
    });
  }
  if (!clients.length) throw new Error('Aucun dossier avec SIREN valide dans le CSV Suivi AGO.');
  return { schema: 'suivi-ago-csv/1', clients };
}

export * from './annualAssemblyRules.js';

export * from './annualAssemblyMetrics.js';
