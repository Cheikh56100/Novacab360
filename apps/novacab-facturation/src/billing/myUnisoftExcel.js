const text = value => value == null ? '' : String(value).trim();
const amount = value => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const normalized = text(value).replace(/\s/g, '').replace(',', '.').replace(/[€]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};
const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const displayVatRate = value => {
  const rate = Number(value || 0);
  const standards = [0, 2.1, 5.5, 10, 20];
  const nearest = standards.reduce((best, candidate) => Math.abs(candidate-rate) < Math.abs(best-rate) ? candidate : best, standards[0]);
  return Math.abs(nearest-rate) <= 0.03 ? nearest : round2(rate);
};
const parseDate = value => {
  const raw = text(value);
  const match = raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (match) return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return '';
};

const missionCategories = [
  { label: 'Expertise comptable', codes: ['EC','COMPTA','EXPCOMPTA','EXPERTISECOMPTABLE'], terms: ['expertise comptable','comptabilite'] },
  { label: 'Social & Paie RH', codes: ['SO','SOC','SOCIAL','PAIE','RH'], terms: ['social','paie','ressources humaines'] },
  { label: 'Abonnements & Services', codes: ['ABO','ABONNEMENT','ABONNEMENTS','SERVICES'], terms: ['abonnement','services'] },
  { label: 'Juridique', codes: ['JUR','JURIDIQUE'], terms: ['juridique','droit des societes'] },
  { label: 'Fiscalité', codes: ['FISC','FISCAL','FISCALITE'], terms: ['fiscal','fiscalite','impot'] },
  { label: 'Audit', codes: ['AUD','AUDIT'], terms: ['audit','commissariat aux comptes'] },
  { label: 'Conseil', codes: ['CONS','CONSEIL'], terms: ['conseil','accompagnement'] },
  { label: 'Finance', codes: ['FIN','FINANCE'], terms: ['finance','financier'] },
  { label: 'Gestion', codes: ['GEST','GESTION'], terms: ['gestion','facture electronique'] },
  { label: 'Organisation', codes: ['ORG','ORGA','ORGANISATION'], terms: ['organisation','organisation'] }
];
const missionKey = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('fr').replace(/[^A-Z0-9]/g, '');
export function resolveMissionCategory(mission, activity = '', existingCategory = '') {
  const code = missionKey(mission);
  const textValue = missionKey(`${mission} ${activity} ${existingCategory}`);
  const byCode = missionCategories.find(item => item.codes.includes(code));
  if (byCode) return byCode.label;
  const byText = missionCategories.find(item => item.terms.some(term => textValue.includes(missionKey(term))));
  if (byText) return byText.label;
  return String(existingCategory || mission || '').trim();
}

const monthNames = /^(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)\s+\d{4}$/i;
const colIndex = ref => { let n = 0; for (const char of ref) n = n * 26 + char.charCodeAt(0) - 64; return n - 1; };
const xmlDecode = value => value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const xmlEscape = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export function parseMyUnisoftRows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) throw new Error('Le fichier Excel ne contient pas de lignes exploitables.');
  const headers = rows[0].map(text);
  const index = Object.fromEntries(headers.map((h, i) => [h.toLocaleLowerCase('fr'), i]));
  const get = (row, name) => row[index[name.toLocaleLowerCase('fr')]] ?? '';
  if (!['client', 'date', 'n° pièce', 'total ht', 'tva', 'total ttc'].every(k => index[k] !== undefined)) {
    throw new Error('Colonnes MyUnisoft manquantes : Client, Date, N° Pièce, Total HT, TVA et Total TTC sont nécessaires.');
  }
  let currentClient = '', currentDossier = '', currentInvoice = null;
  const invoices = [];
  const flush = () => {
    if (!currentInvoice) return;
    if (!currentInvoice.lines.length) {
      const ht = currentInvoice.source_totals.ht;
      const vat = currentInvoice.source_totals.vat;
      currentInvoice.lines.push({
        category: 'Reprise MyUnisoft', designation: 'Prestations facturées', period_label: currentInvoice.period_label,
        periodicity: 'ponctuelle', quantity: 1, unit_price_ht: ht, discount_rate: 0,
        vat_rate: ht ? displayVatRate(vat / ht * 100) : 0, source_mission: '', source_millesime: '', source_activity: '', source_type: ''
      });
    }
    const missionOrder = new Map(missionCategories.map((item, index) => [item.label, index]));
    currentInvoice.lines = currentInvoice.lines
      .map((line, index) => ({ ...line, _sourceOrder: index }))
      .sort((a, b) => (missionOrder.get(a.category) ?? 99) - (missionOrder.get(b.category) ?? 99) || a._sourceOrder - b._sourceOrder)
      .map(({ _sourceOrder, ...line }) => ({ ...line, quantity: line.quantity || 1, unit_price_ht: round2(line.unit_price_ht) }));
    currentInvoice.document_type = currentInvoice.source_totals.ht < 0 || currentInvoice.source_totals.ttc < 0 ? 'credit_note' : 'invoice';
    currentInvoice.source_reference = `myunisoft:${currentInvoice.invoice_number}:${currentInvoice.issue_date}`;
    invoices.push(currentInvoice);
    currentInvoice = null;
  };

  for (const row of rows.slice(1)) {
    const clientCell = text(get(row, 'Client'));
    if (clientCell && clientCell.toLocaleLowerCase('fr') !== 'total') {
      flush(); currentClient = clientCell; currentDossier = text(get(row, 'N° dossier'));
      continue;
    }
    if (clientCell.toLocaleLowerCase('fr') === 'total') { flush(); continue; }
    const dateCell = text(get(row, 'Date'));
    const invoiceDate = parseDate(dateCell);
    const invoiceNumber = text(get(row, 'N° Pièce'));
    if (invoiceDate && invoiceNumber) {
      flush();
      currentInvoice = {
        client_name: currentClient, dossier_number: currentDossier, issue_date: invoiceDate,
        invoice_number: invoiceNumber.replace(/\.0$/, ''), ldm: text(get(row, 'LDM')),
        period_label: '', source_totals: { ht: round2(amount(get(row, 'Total HT'))), vat: round2(amount(get(row, 'TVA'))), ttc: round2(amount(get(row, 'Total TTC'))) },
        lines: [], source_row: rows.indexOf(row) + 1
      };
      continue;
    }
    if (monthNames.test(dateCell)) {
      flush();
      continue;
    }
    if (!currentInvoice) continue;
    const mission = text(get(row, 'Mission'));
    const millesime = text(get(row, 'Millésime'));
    const activity = text(get(row, 'Activité'));
    const label = text(get(row, 'Libellé Facturation'));
    const type = text(get(row, 'Type'));
    const period = text(get(row, 'Période'));
    const quantity = amount(get(row, 'Qté')) || 1;
    const ht = round2(amount(get(row, 'Total HT')));
    const vat = round2(amount(get(row, 'TVA')));
    const ttc = round2(amount(get(row, 'Total TTC')));
    if (!(mission || millesime || activity || label || type || period) || (!ht && !vat && !ttc)) continue;
    const activityLabel = activity.includes('—') ? activity.split('—').slice(1).join('—').trim() : activity;
    const description = [activityLabel, label].filter(Boolean).join(' — ') || mission || 'Prestation';
    const category = resolveMissionCategory(mission, activity, type);
    currentInvoice.lines.push({
      category, designation: description,
      period_label: period || currentInvoice.period_label, periodicity: 'ponctuelle', quantity,
      unit_price_ht: round2(ht / quantity), discount_rate: 0, vat_rate: ht ? displayVatRate(vat / ht * 100) : 0,
      source_mission: mission, source_millesime: millesime, source_activity: activity, source_type: type,
      source_totals: { ht, vat, ttc }
    });
  }
  flush();
  if (!invoices.length) throw new Error('Aucune facture détectée. Vérifiez que le fichier est un export de facturation MyUnisoft.');
  return invoices;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne prend pas en charge la décompression de ce fichier Excel.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function readXlsxRows(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('Fichier Excel invalide : archive ZIP introuvable.');
  const count = view.getUint16(end + 10, true); let cursor = view.getUint32(end + 16, true);
  const files = new Map(); const decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('Structure ZIP Excel illisible.');
    const method = view.getUint16(cursor + 10, true), size = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true);
    const offset = view.getUint32(cursor + 42, true); const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue;
    if (view.getUint32(offset, true) !== 0x04034b50) continue;
    const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
    const packed = bytes.slice(start, start + size);
    const content = method === 0 ? packed : method === 8 ? await inflateRaw(packed) : null;
    if (!content) throw new Error(`Compression Excel non prise en charge : ${name}`);
    files.set(name, decoder.decode(content));
  }
  const sharedXml = files.get('xl/sharedStrings.xml') || '';
  const sharedStrings = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(match => [...match[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => xmlDecode(t[1])).join(''));
  const sheetPath = [...files.keys()].find(name => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  if (!sheetPath) throw new Error('Aucune feuille Excel lisible trouvée.');
  const xml = files.get(sheetPath); const rows = [];
  for (const rowMatch of xml.matchAll(/<row\b[^>]*\br="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const cellMatch of rowMatch[2].matchAll(/<c\b[^>]*\br="([A-Z]+)\d+"([^>]*)>([\s\S]*?)<\/c>/g)) {
      const col = colIndex(cellMatch[1]); const attrs = cellMatch[2]; const body = cellMatch[3];
      const value = body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? body.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? '';
      const decoded = xmlDecode(value);
      row[col] = /\bt="s"/.test(attrs) ? (sharedStrings[Number(decoded)] ?? '') : decoded;
    }
    rows[Number(rowMatch[1]) - 1] = row;
  }
  return rows.filter(Boolean);
}

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) { crc ^= byte; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  return (crc ^ -1) >>> 0;
}
function u16(view, offset, value) { view.setUint16(offset, value, true); }
function u32(view, offset, value) { view.setUint32(offset, value >>> 0, true); }
function zipStore(files) {
  const encoder = new TextEncoder(), chunks = [], central = []; let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const filename = encoder.encode(name), data = encoder.encode(content), crc = crc32(data);
    const local = new Uint8Array(30 + filename.length); const lv = new DataView(local.buffer);
    u32(lv,0,0x04034b50);u16(lv,4,20);u16(lv,6,0x0800);u16(lv,8,0);u32(lv,14,crc);u32(lv,18,data.length);u32(lv,22,data.length);u16(lv,26,filename.length);u16(lv,28,0);local.set(filename,30);
    chunks.push(local,data);
    const entry = new Uint8Array(46 + filename.length); const ev = new DataView(entry.buffer);
    u32(ev,0,0x02014b50);u16(ev,4,20);u16(ev,6,20);u16(ev,8,0x0800);u16(ev,10,0);u32(ev,16,crc);u32(ev,20,data.length);u32(ev,24,data.length);u16(ev,28,filename.length);u16(ev,30,0);u16(ev,32,0);u16(ev,34,0);u16(ev,36,0);u32(ev,38,0);u32(ev,42,offset);entry.set(filename,46);central.push(entry);offset += local.length + data.length;
  }
  const centralSize = central.reduce((sum, item) => sum + item.length, 0); chunks.push(...central);
  const end = new Uint8Array(22); const ev = new DataView(end.buffer);u32(ev,0,0x06054b50);u16(ev,8,central.length);u16(ev,10,central.length);u32(ev,12,centralSize);u32(ev,16,offset);chunks.push(end);
  const total = chunks.reduce((sum, item) => sum + item.length, 0); const out = new Uint8Array(total); let cursor=0; for(const chunk of chunks){out.set(chunk,cursor);cursor+=chunk.length;} return out;
}

const columns = ['Client','N° dossier','Date','N° Pièce','LDM','Mission','Millésime','Activité','Libellé Facturation','Type','Période','Qté','Total HT','TVA','Total TTC','PDF Facture'];
export function buildMyUnisoftStyleRows(invoices, clients = []) {
  const rows = [columns];
  const clientById = new Map(clients.map(c => [String(c.id), c]));
  const groups = new Map();
  for (const invoice of invoices) {
    const client = clientById.get(String(invoice.client_id)) || {};
    const name = invoice.client_snapshot?.name || client.raisonSociale || client.nom || 'Client';
    const dossier = invoice.client_snapshot?.client_code || client.codeClient || client.code_client || '';
    const key = `${name}|${dossier}`; if (!groups.has(key)) groups.set(key, { name, dossier, invoices: [] }); groups.get(key).invoices.push(invoice);
  }
  const hyperlinks = []; let rowNumber = 2;
  const grandTotal={ht:0,vat:0,ttc:0};
  for (const group of groups.values()) {
    const sorted = group.invoices.slice().sort((a,b)=>String(a.issue_date).localeCompare(String(b.issue_date)));
    const total = sorted.reduce((acc, inv)=>({ht:acc.ht+Number(inv.totals?.ht||0),vat:acc.vat+Number(inv.totals?.vat||0),ttc:acc.ttc+Number(inv.totals?.ttc||0)}),{ht:0,vat:0,ttc:0});
    grandTotal.ht+=total.ht;grandTotal.vat+=total.vat;grandTotal.ttc+=total.ttc;
    rows.push([group.name,group.dossier,'','','','','','','','','','',round2(total.ht),round2(total.vat),round2(total.ttc),'']); rowNumber++;
    const byMonth = new Map(); for(const inv of sorted){const month=String(inv.issue_date||'').slice(0,7);if(!byMonth.has(month))byMonth.set(month,[]);byMonth.get(month).push(inv);}
    for(const [month, monthInvoices] of byMonth){
      const monthTotal=monthInvoices.reduce((a,inv)=>({ht:a.ht+Number(inv.totals?.ht||0),vat:a.vat+Number(inv.totals?.vat||0),ttc:a.ttc+Number(inv.totals?.ttc||0)}),{ht:0,vat:0,ttc:0});
      const [year,mm]=month.split('-'); const monthLabel=month?new Date(Number(year),Number(mm)-1,1).toLocaleDateString('fr-FR',{month:'long',year:'numeric'}):'';
      rows.push(['','',monthLabel,'','','','','','','','', '',round2(monthTotal.ht),round2(monthTotal.vat),round2(monthTotal.ttc),'']);rowNumber++;
      for(const inv of monthInvoices){
        const lines=Array.isArray(inv.lines)?inv.lines:[]; const first=lines[0]||{};
        const issueDate=String(inv.issue_date||''); const displayDate=/^\d{4}-\d{2}-\d{2}$/.test(issueDate)?`${issueDate.slice(8,10)}/${issueDate.slice(5,7)}/${issueDate.slice(0,4)}`:issueDate;
        rows.push(['','',displayDate,inv.invoice_number||'',inv.source_metadata?.ldm||'','','','','','','','',Number(inv.totals?.ht||0),Number(inv.totals?.vat||0),Number(inv.totals?.ttc||0),'PDF Facture']);
        const url = `${globalThis.location?.origin||''}${globalThis.location?.pathname||'/'}?invoice=${encodeURIComponent(inv.id)}`;
        hyperlinks.push({cell:`P${rowNumber}`,url}); rowNumber++;
        for(const line of lines){rows.push(['','','','','',line.source_mission||line.category||'',line.source_millesime||'',line.source_activity||'',line.designation||'',line.source_type||'',line.period_label||'',Number(line.quantity||1),round2(Number(line.total_ht ?? Number(line.quantity||1)*Number(line.unit_price_ht||0))),round2(Number(line.vat_amount||0)),round2(Number(line.total_ttc||0)),'']);rowNumber++;}
      }
    }
  }
  if(groups.size>1 || invoices.length>0) rows.push(['Total','','','','','','','','','','','',round2(grandTotal.ht),round2(grandTotal.vat),round2(grandTotal.ttc),'']);
  return { rows, hyperlinks };
}

export function createXlsxWorkbook(rows, hyperlinks = []) {
  const colName = n => { let s=''; for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s; };
  const cells=[];
  rows.forEach((row,r)=>row.forEach((value,c)=>{
    if(value===undefined||value===null||value==='')return;
    const ref=`${colName(c)}${r+1}`;
    if(typeof value==='number') cells.push(`<c r="${ref}"><v>${Number.isFinite(value)?value:0}</v></c>`);
    else cells.push(`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`);
  }));
  const rowXml=rows.map((row,i)=>`<row r="${i+1}">${cells.filter(x=>new RegExp(`r="[A-Z]+${i+1}"`).test(x)).join('')}</row>`).join('');
  const rels=hyperlinks.map((h,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xmlEscape(h.url)}" TargetMode="External"/>`).join('');
  const links=hyperlinks.map((h,i)=>`<hyperlink ref="${h.cell}" r:id="rId${i+1}"/>`).join('');
  const files={
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Export" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetData>${rowXml}</sheetData>${links?`<hyperlinks>${links}</hyperlinks>`:''}</worksheet>`,
    'xl/worksheets/_rels/sheet1.xml.rels':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`
  };
  return zipStore(files);
}

export async function parseMyUnisoftExcel(file) {
  const rows = await readXlsxRows(file);
  return parseMyUnisoftRows(rows);
}
