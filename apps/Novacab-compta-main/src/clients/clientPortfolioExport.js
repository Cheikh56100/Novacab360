import { getClientAccountingSoftware } from './accountingSoftware';
const EXCLUDED_PROFILE_KEYS = new Set(['shareholders', 'beneficial_owners']);
const xmlEscape = value => String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const clean = value => value === null || value === undefined ? '' : (typeof value === 'object' ? JSON.stringify(value) : String(value));

function flatten(value, prefix = '', out = {}) {
  if (value === null || value === undefined || value === '') return out;
  if (Array.isArray(value)) {
    if (value.length && value.every(v => v && typeof v === 'object')) value.forEach((v, i) => flatten(v, `${prefix} ${i + 1}`, out));
    else out[prefix] = value.join(' | ');
    return out;
  }
  if (typeof value === 'object') {
    Object.entries(value).forEach(([key, child]) => {
      if (EXCLUDED_PROFILE_KEYS.has(key)) return;
      flatten(child, prefix ? `${prefix} / ${key}` : key, out);
    });
    return out;
  }
  out[prefix] = String(value);
  return out;
}

const labelFor = path => {
  const parts = path.split(' / ');
  const last = parts[parts.length - 1];
  const known = {
    nom: 'Nom du client', raison_sociale: 'Raison sociale', siren: 'SIREN', siret: 'SIRET', legal_form: 'Forme juridique',
    formeJuridique: 'Forme juridique', forme_juridique: 'Forme juridique', code_naf: 'Code NAF', naf: 'Code NAF',
    activity: 'Activité', activite: 'Activité', email: 'E-mail', phone: 'Téléphone', telephone: 'Téléphone',
    date_cloture: 'Date de clôture', dateCloture: 'Date de clôture', logiciel: 'Logiciel comptable',
    statut_dossier: 'Statut du dossier', statutDossier: 'Statut du dossier', chefMission: 'Chef de mission', collab: 'Collaborateur'
  };
  if (known[last]) return known[last];
  return parts.map(p => p.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())).join(' · ');
};

function classify(path) {
  const s = path.toLowerCase();
  if (/siren|siret|raison|nom|client|forme|legal_form|capital|immatric|rcs|greffe|creation|date_creation/.test(s)) return 'Identité';
  if (/adresse|postal|ville|pays|cedex|siege|street|zip|country|city/.test(s)) return 'Adresse & activité';
  if (/fiscal|tva|impot|regime|naf|activit|ape|cloture|exercice|bilan/.test(s)) return 'Juridique & fiscal';
  if (/logiciel|comptab|mission|collabor|chef|honoraire|factur|suivi|statut|portefeuille/.test(s)) return 'Organisation comptable';
  if (/contact|dirigeant|representant|president|gerant|email|telephone|phone|mobile|fonction/.test(s)) return 'Contacts & dirigeants';
  return 'Informations complémentaires';
}

function columnLetter(n) {
  let s = '';
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
  }
  return (crc ^ -1) >>> 0;
}
const u16 = n => [n & 255, (n >>> 8) & 255];
const u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
function makeZip(files) {
  const enc = new TextEncoder();
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const n = enc.encode(name), data = enc.encode(content), crc = crc32(data);
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(n.length), ...u16(0), ...n, ...data]);
    locals.push(local);
    const central = new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...n]);
    centrals.push(central); offset += local.length;
  }
  const centralSize = centrals.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(centrals.length), ...u16(centrals.length), ...u32(centralSize), ...u32(offset), ...u16(0)]);
  return new Blob([...locals, ...centrals, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function worksheetXml(columns, rows) {
  const all = [columns, ...rows];
  const widths = columns.map((header, ci) => {
    const maxContent = all.reduce((max, row) => Math.max(max, String(row[ci] ?? '').length), String(header).length);
    // Approximation d'un ajustement automatique Excel, plafonnée pour éviter
    // qu'une valeur exceptionnellement longue rende la feuille inutilisable.
    return Math.min(60, Math.max(12, Math.ceil(maxContent * 0.92) + 3));
  });
  const rowXml = all.map((row, ri) => {
    const cells = row.map((value, ci) => {
      const ref = `${columnLetter(ci + 1)}${ri + 1}`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(clean(value))}</t></is></c>`;
    }).join('');
    const longestWrapped = row.reduce((max, value, ci) => {
      const width = Math.max(12, widths[ci] - 3);
      const lines = String(value ?? '').split(/\r?\n/).reduce((n, part) => n + Math.max(1, Math.ceil(part.length / width)), 0);
      return Math.max(max, lines);
    }, 1);
    const height = ri === 0 ? 32 : Math.min(72, Math.max(21, 15 * longestWrapped));
    return `<row r="${ri + 1}" ht="${height}" customHeight="1">${cells}</row>`;
  }).join('');
  const lastCol = columnLetter(Math.max(columns.length, 1));
  const lastRow = Math.max(all.length, 1);
  const cols = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>${cols}</cols><sheetData>${rowXml}</sheetData><autoFilter ref="A1:${lastCol}${lastRow}"/><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
}

function workbookFiles(sheets) {
  const files = {};
  const sheetOverrides = sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  files['[Content_Types].xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheetOverrides}</Types>`;
  files['_rels/.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  files['xl/workbook.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
  files['xl/_rels/workbook.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`;
  // OOXML child elements are emitted in schema order; Excel rejects malformed style records.
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = worksheetXml(s.columns, s.rows); });
  return files;
}

const firstValue = (...values) => values.find(value => value !== undefined && value !== null && String(value).trim() !== '') ?? '';
const joinAddress = legal => [legal?.head_office, legal?.address_extra, legal?.postal_code, legal?.city, legal?.country].filter(v => String(v ?? '').trim()).join(', ');
const asText = value => Array.isArray(value) ? value.join(' / ') : value ?? '';

// L'archivage administratif prime sur le statut métier du dossier.
function clientStatusLabel(client = {}) {
  const archived = client.archiveDossier !== null && client.archiveDossier !== undefined && client.archiveDossier !== false
    && (typeof client.archiveDossier !== 'string' || client.archiveDossier.trim() !== '')
    && (typeof client.archiveDossier !== 'object' || Object.keys(client.archiveDossier).length > 0);
  const status = String(client.statutDossier || 'actif').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (archived || ['archive', 'archivee', 'archived'].includes(status)) return 'Archivé';
  if (['inactif', 'inactive'].includes(status)) return 'Inactif';
  if (['transfere', 'transferee', 'transfert'].includes(status)) return 'Transféré';
  if (['cloture', 'ferme'].includes(status)) return 'Clôturé';
  return 'Actif';
}

export function downloadClientPortfolioXlsx(clients = [], profiles = new Map(), appName = 'Novacab') {
  // La feuille principale est organisée d'abord par responsabilités du dossier,
  // puis par identité juridique et enfin par activité/coordonnées.
  const identityColumns = ['Dossier client', 'Statut du dossier', 'Collaborateur', 'Chef de mission (CDM)', 'Expert-comptable', 'SIREN', 'SIRET', 'Forme juridique', 'Code APE / NAF', 'Activité correspondant au code NAF', 'Date de création', 'Adresse du siège', 'Capital social'];
  const peopleColumns = ['Client', 'Type', 'Prénom', 'Nom', 'Fonction', 'Service / département', 'E-mail', 'Téléphone', 'Contact principal', 'Date de nomination', 'Fin de mandat', 'Statut du mandat'];
  identityColumns.splice(2, 0, 'Logiciel comptable');
  const identityRows = [];
  const peopleRows = [];
  const sortedClients = [...clients].sort((a, b) => String(a?.nom || a?.raison_sociale || '').localeCompare(String(b?.nom || b?.raison_sociale || ''), 'fr', { sensitivity: 'base' }));
  for (const client of sortedClients) {
    const profile = profiles.get(String(client.id)) || client.clientProfile || {};
    const legal = profile.legal || {};
    const activity = profile.activity || {};
    const raw = client.raw_data || {};
    const clientName = firstValue(legal.legal_name, client.nom, client.raison_sociale, raw.nom, raw.raison_sociale);
    identityRows.push([
      clientName,
      clientStatusLabel(client),
      getClientAccountingSoftware(client),
      firstValue(client.responsableName, client.collab, client.collaborateurAssistantName, client.collaborateurAssistant),
      firstValue(client.chefMissionName, client.chefMission),
      firstValue(client.expertName, client.expert),
      firstValue(legal.siren, client.siren, raw.siren),
      firstValue(legal.siret, client.siret, raw.siret),
      firstValue(legal.legal_form, legal.forme_juridique, client.formeJuridique, raw.formeJuridique, raw.forme_juridique),
      firstValue(activity.naf_code, activity.code_naf, activity.naf, legal.naf_code, legal.code_naf, legal.naf, client.code_ape, client.code_naf, client.naf, client.nafCode, raw.code_ape, raw.codeApe, raw.code_naf, raw.codeNaf, raw.naf_code, raw.nafCode, raw.naf),
      firstValue(activity.naf_label, activity.main_activity, activity.activity_label, legal.naf_label, legal.main_activity, client.activite, client.activity, client.secteur, raw.naf_label, raw.libelle_activite_principale, raw.main_activity, raw.mainActivity, raw.activite, raw.activity, raw.secteur, raw.sector),
      firstValue(legal.creation_date, client.dateCreation, client.date_creation, raw.date_creation),
      joinAddress(legal) || firstValue(client.adresse, client.head_office, raw.adresse, raw.adresseSiege, raw.head_office, raw.headOffice),
      firstValue(legal.capital, client.capital, raw.capital)
    ]);
    for (const leader of Array.isArray(profile.leaders) ? profile.leaders : []) {
      peopleRows.push([clientName, 'Dirigeant', leader.first_name, leader.last_name, leader.function, '', leader.email, leader.phone, '', leader.appointment_date, leader.end_date, leader.mandate_status]);
    }
    for (const contact of Array.isArray(profile.contacts) ? profile.contacts : []) {
      peopleRows.push([clientName, 'Contact', contact.first_name, contact.last_name, contact.function, contact.department, contact.email, contact.phone, contact.is_primary === true ? 'Oui' : contact.is_primary === false ? 'Non' : '', '', '', '']);
    }
  }
  const sheets = [
    { name: 'IDENTITÉ DES CLIENTS', columns: identityColumns, rows: identityRows },
    { name: 'CONTACTS & DIRIGEANTS', columns: peopleColumns, rows: peopleRows }
  ];
  const blob = makeZip(workbookFiles(sheets));
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${appName}-extraction-clients-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return clients.length;
}
