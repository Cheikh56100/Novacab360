import { toLocalDateOnly } from '../strategic/dateOnly.js';
/* Exports budgétaires Novacab : détail métier identique en PDF et Excel. */
const esc = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const col = n => { let s=''; for(n++;n;n=Math.floor((n-1)/26)) s=String.fromCharCode(65+(n-1)%26)+s; return s; };
const crcTable = (() => { const t=[]; for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
function crc32(bytes){let c=0xffffffff;for(const x of bytes)c=crcTable[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function zip(files){const enc=new TextEncoder(),chunks=[],central=[];let off=0;const u16=n=>[n&255,n>>>8&255],u32=n=>[n&255,n>>>8&255,n>>>16&255,n>>>24&255];for(const [name,txt] of Object.entries(files)){const nb=enc.encode(name),data=enc.encode(txt),crc=crc32(data);chunks.push(new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0),...nb,...data]));central.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off),...nb]));off+=chunks.at(-1).length;}const size=central.reduce((n,x)=>n+x.length,0),end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(central.length),...u16(central.length),...u32(size),...u32(off),...u16(0)]);return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
const cell=(v,r,c,style=0)=>{const ref=`${col(c)}${r+1}`;if(typeof v==='number'&&Number.isFinite(v))return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;return `<c r="${ref}" t="inlineStr" s="${style}"><is><t>${esc(v)}</t></is></c>`;};
function sheet(rows,widths=[],withFilter=true,headerRow=1){const n=Math.max(1,...rows.map(r=>r.length));const body=rows.map((r,i)=>`<row r="${i+1}"${i===headerRow-1?' ht="38" customHeight="1"':''}>${r.map((v,j)=>cell(v,i,j,i===headerRow-1?1:0)).join('')}</row>`).join('');return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>${Array.from({length:n},(_,i)=>`<col min="${i+1}" max="${i+1}" width="${widths[i]||18}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData>${withFilter ? `<autoFilter ref="A1:${col(n-1)}${Math.max(1,rows.length)}"/>` : ''}</worksheet>`;}
const cdm = client => String(client?.chefMissionName || '').trim() || 'Non attribué';
const collaborator = client => String(client?.responsableName || '').trim() || 'Non attribué';
const columns = [
  ['NB PAIE','payroll_count'],['P.U','unit_price_ht'],['PAIE HT','payroll_ht'],['COMPTA HT','accounting_ht'],['BILAN+AG MENSUEL HT','bilan_ag_monthly_ht'],['TOTAL COMPTA MENSUEL','total_accounting_monthly_ht'],['TOTAL PRESTATIONS MENSUEL','total_monthly_ht'],['ANNUEL PAIE HT','annual_payroll_ht'],['ANNUEL COMPTA HT','annual_accounting_ht'],['TOTAL PRESTATIONS HT / AN','annual_total_ht'],['ANNUEL COMPTA TTC','annual_accounting_ttc'],['TOTAL PRESTATIONS TTC / AN','annual_total_ttc'],['COMPTABILITÉ VERSIONNÉE HT / AN','service_comptabilite'],['BOX VERSIONNÉE HT / AN','service_box'],['PAIE VERSIONNÉE HT / AN','service_paie'],['BILAN VERSIONNÉ HT / AN','service_bilan'],['AG / AGO VERSIONNÉE HT / AN','service_ag_ago']
];
const identityColumns = [['CLIENT NOVACAB','client'],['CDM','cdm'],['COLLABORATEUR','collaborator']];
const numeric = (budget,key) => {
  if (['total_monthly_ht','total_accounting_monthly_ht'].includes(key) && !/^mens/i.test(String(budget?.billing_mode ?? '').trim())) return '';
  if (key.startsWith('service_')) { const serviceCode = key.slice('service_'.length); const value = budget?.service_breakdown?.[serviceCode]; return value == null ? '' : Number(value); }
  return budget?.[key] == null || budget[key] === '' ? '' : Number(budget[key]);
};
const toExportRow = ({client={},budget={}}) => [client.nom || budget?.client_name || 'Client sans nom',cdm(client),collaborator(client),...columns.map(([,key])=>numeric(budget,key))];
const fmt = value => value === '' || value == null ? '—' : new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value));
const euro = value => value === '' || value == null ? '—' : `${fmt(value)} €`;
const groupRows = rows => {
  const groups = new Map();
  rows.forEach(item => {
    const cm = cdm(item.client);
    if (!groups.has(cm)) groups.set(cm,{name:cm,count:0,budgeted:0,missing:0,total:0,collaborators:new Map()});
    const g=groups.get(cm);g.count++;if(item.budget){g.budgeted++;g.total+=Number(item.budget.annual_total_ht)||0;}else g.missing++;
    const name=collaborator(item.client);
    if(!g.collaborators.has(name))g.collaborators.set(name,{name,count:0,budgeted:0,missing:0,total:0});
    const sub=g.collaborators.get(name);sub.count++;if(item.budget){sub.budgeted++;sub.total+=Number(item.budget.annual_total_ht)||0;}else sub.missing++;
  });
  return [...groups.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'fr')).map(g=>({...g,collaborators:[...g.collaborators.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'fr'))}));
};
const sumField = (rows,key) => rows.reduce((sum,item)=>sum+(numeric(item.budget,key)||0),0);
export function createBudgetWorkbook({rows=[],title='Ensemble du cabinet',year=2026}={}){
  const detail=[ [...identityColumns.map(x=>x[0]),...columns.map(x=>x[0])] ];
  rows.forEach(item=>detail.push(toExportRow(item)));
  const totalRow=['TOTAL','','',...columns.map(([,key])=>key==='unit_price_ht'?'':sumField(rows,key))];
  detail.push(totalRow);
  const summary=[['SYNTHÈSE BUDGÉTAIRE NOVACAB',title],['EXERCICE',year],['DATE D’EXPORT',new Date().toLocaleDateString('fr-FR')],[],['CDM','COLLABORATEUR','DOSSIERS','BUDGETS RENSEIGNÉS','À COMPLÉTER','TOTAL PRESTATIONS HT / AN']];
  groupRows(rows).forEach(g=>{
    summary.push([g.name,'',g.count,g.budgeted,g.missing,g.total]);
    g.collaborators.forEach(c=>summary.push(['',`↳ ${c.name}`,c.count,c.budgeted,c.missing,c.total]));
  });
  summary.push(['TOTAL CABINET','',rows.length,rows.filter(x=>x.budget).length,rows.filter(x=>!x.budget).length,sumField(rows,'annual_total_ht')]);
  summary.push([],['PÉRIMÈTRE','Budgets actifs uniquement. Dossiers inactifs, transférés et archivés exclus.'],['SOURCE','Affectations CDM et collaborateurs issues des fiches clients Novacab.'],['LECTURE','Les montants sont repris des champs budgétaires enregistrés. Les champs non renseignés restent vides dans le détail.']);
  const files={
    '[Content_Types].xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Détail budgets" sheetId="1" r:id="rId1"/><sheet name="Synthèse CDM" sheetId="2" r:id="rId2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Aptos"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Aptos"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF173F55"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf xfId="0" fontId="0" fillId="0" borderId="0"/><xf xfId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml':sheet(detail,[28,22,22,12,12,15,16,19,21,23,24,24,24,20,20]),
    'xl/worksheets/sheet2.xml':sheet(summary,[27,27,14,20,15,25],false,5)
  };
  return zip(files);
}
export function downloadBudgetWorkbook(args){const blob=createBudgetWorkbook(args),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Budget-Novacab-${String(args?.year||2026)}-${toLocalDateOnly()}.xlsx`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
export function createBudgetPdfHtml({rows=[],title='Ensemble du cabinet',year=2026}={}){
  const groups=groupRows(rows);
  const header=[...identityColumns.map(x=>x[0]),...columns.map(x=>x[0])];
  const body=rows.map(item=>`<tr>${toExportRow(item).map((value,index)=>`<td class="${index>=3?'num':''}">${esc(value===''?'':(index>=3?fmt(value):value))}</td>`).join('')}</tr>`).join('');
  const totals=columns.map(([,key])=>key==='unit_price_ht'?'':fmt(sumField(rows,key)));
  const summary=groups.map(g=>`<tr class="cdm"><td colspan="2"><b>${esc(g.name)}</b></td><td>${g.count}</td><td>${g.budgeted}</td><td>${g.missing}</td><td class="num">${euro(g.total)}</td></tr>${g.collaborators.map(c=>`<tr class="collab"><td></td><td>↳ ${esc(c.name)}</td><td>${c.count}</td><td>${c.budgeted}</td><td>${c.missing}</td><td class="num">${euro(c.total)}</td></tr>`).join('')}`).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Budget Novacab ${year}</title><style>
    *{box-sizing:border-box}body{font:9px Arial,sans-serif;color:#1d2939;margin:20px}header{border-bottom:3px solid #1d5664;padding-bottom:10px;margin-bottom:12px}h1{font-size:19px;margin:0 0 5px;color:#173f55}h2{font-size:13px;margin:18px 0 7px;color:#173f55}.meta{color:#667085;font-size:9px}.cards{display:flex;gap:12px;margin:16px 0 20px}.card{border:1px solid #dce4eb;border-radius:7px;padding:12px 13px;flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:10px;background:#fbfcfd}.card-label{display:block;font-size:9px;line-height:1.4;color:#667085;font-weight:600;min-height:25px}.card .card-value{display:block;padding-top:7px;border-top:1px solid #e5ebf0;width:100%;font-size:16px;line-height:1.35;color:#173f55;font-weight:700;letter-spacing:.01em;white-space:nowrap}table{width:100%;border-collapse:collapse;margin-top:8px;table-layout:auto}th{background:#173f55;color:white;text-align:left;font-size:7px;line-height:1.25}th,td{padding:5px 4px;border:1px solid #dfe5eb;vertical-align:middle}tr:nth-child(even){background:#f6f8fa}td{font-size:7px}.num{text-align:right;white-space:nowrap}.total{font-weight:bold;background:#eaf1f4}.cdm{background:#e7eff2!important;font-weight:bold}.collab td:first-child{width:15px}.collab td:nth-child(2){padding-left:13px}.foot{margin-top:14px;color:#667085;font-size:8px}@page{size:A3 landscape;margin:9mm}@media print{body{margin:0}thead{display:table-header-group}tr{break-inside:avoid}}
    </style></head><body><header><h1>NOVACAB · ÉTAT BUDGÉTAIRE ${year}</h1><strong>${esc(title)}</strong><div class="meta">Généré le ${new Date().toLocaleDateString('fr-FR')} · Dossiers actifs uniquement · Montants en euros HT ou TTC selon l’intitulé</div></header>
    <div class="cards"><div class="card"><span class="card-label">Dossiers</span><strong class="card-value">${rows.length}</strong></div><div class="card"><span class="card-label">Budgets renseignés</span><strong class="card-value">${rows.filter(x=>x.budget).length}</strong></div><div class="card"><span class="card-label">Total annuel des prestations HT</span><strong class="card-value">${euro(sumField(rows,'annual_total_ht'))}</strong></div><div class="card"><span class="card-label">Total annuel des prestations TTC</span><strong class="card-value">${euro(sumField(rows,'annual_total_ttc'))}</strong></div></div>
    <h2>Répartition hiérarchique par CDM et collaborateurs</h2><table><thead><tr><th>CDM</th><th>Collaborateur</th><th>Dossiers</th><th>Budgétés</th><th>À compléter</th><th>Budget annuel HT</th></tr></thead><tbody>${summary}</tbody></table>
    <h2>Détail budgétaire par dossier</h2><table><thead><tr>${header.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body}<tr class="total"><td colspan="3">TOTAL</td>${totals.map(v=>`<td class="num">${v}</td>`).join('')}</tr></tbody></table>
    <p class="foot">Source : budgets enregistrés dans Novacab Process et affectations issues des fiches clients Novacab. Les dossiers inactifs, transférés et archivés sont exclus. Les valeurs non renseignées ne sont pas assimilées à zéro dans le détail.</p><script>window.onload=()=>window.print();</script></body></html>`;
}
export function openBudgetPdf(args){const win=window.open('','_blank');if(!win)return false;win.document.open();win.document.write(createBudgetPdfHtml(args));win.document.close();return true;}
