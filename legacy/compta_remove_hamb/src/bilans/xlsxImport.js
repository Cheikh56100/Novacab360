const decoder = new TextDecoder();
const norm = s => String(s || '').trim().toLowerCase().replace(/°/g, '').replace(/\+/g, '_plus_').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
async function unzip(file) {
  const bytes = new Uint8Array(await file.arrayBuffer()), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let eocd=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--) if(view.getUint32(i,true)===0x06054b50){eocd=i;break;}
  if(eocd<0) throw new Error('Fichier Excel invalide : archive ZIP introuvable.');
  const count=view.getUint16(eocd+10,true),offset=view.getUint32(eocd+16,true),files=new Map();let p=offset;
  for(let i=0;i<count;i++){if(view.getUint32(p,true)!==0x02014b50)throw new Error('Structure XLSX non reconnue.');const method=view.getUint16(p+10,true),compressedSize=view.getUint32(p+20,true),nl=view.getUint16(p+28,true),el=view.getUint16(p+30,true),cl=view.getUint16(p+32,true),local=view.getUint32(p+42,true),name=decoder.decode(bytes.slice(p+46,p+46+nl)),lp=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true),size=compressedSize;files.set(name,{method,compressed:bytes.slice(lp,lp+size)});p+=46+nl+el+cl;}
  return async name=>{const f=files.get(name);if(!f)return null;if(f.method===0)return decoder.decode(f.compressed);if(f.method!==8||!('DecompressionStream'in globalThis))throw new Error('Ce navigateur ne permet pas de lire ce fichier Excel. Enregistrez-le en CSV pour l’importer.');const stream=new Blob([f.compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return decoder.decode(await new Response(stream).arrayBuffer());};
}
const xml=text=>new DOMParser().parseFromString(text,'application/xml');
const colIndex=ref=>{let n=0;for(const c of ref.match(/^[A-Z]+/)[0])n=n*26+c.charCodeAt(0)-64;return n-1;};
const excelDate=n=>new Date(Date.UTC(1899,11,30)+Number(n)*86400000).toISOString().slice(0,10);
export async function parseBilanWorkbook(file){
 const read=await unzip(file),wbText=await read('xl/workbook.xml');if(!wbText)throw new Error('Classeur Excel illisible.');const wb=xml(wbText),sheets=[...wb.getElementsByTagName('sheet')],sheet=sheets.find(s=>s.getAttribute('name')==='Liste des bilans')||sheets[0];if(!sheet)throw new Error('Aucun onglet exploitable.');
 const rels=xml(await read('xl/_rels/workbook.xml.rels')),rel=[...rels.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===sheet.getAttribute('r:id'));let path=rel?.getAttribute('Target')||'worksheets/sheet1.xml';path=path.startsWith('/')?path.slice(1):path.startsWith('xl/')?path:`xl/${path.replace(/^\.\//,'')}`;
 const doc=xml(await read(path)),sharedText=await read('xl/sharedStrings.xml'),shared=sharedText?[...xml(sharedText).getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join('')):[],rows=[...doc.getElementsByTagName('sheetData')[0].getElementsByTagName('row')];
 const parseRow=row=>{const out=[];for(const c of [...row.getElementsByTagName('c')]){const idx=colIndex(c.getAttribute('r')),type=c.getAttribute('t'),formula=c.getElementsByTagName('f')[0];let v=c.getElementsByTagName('v')[0]?.textContent??'';if(type==='s')v=shared[Number(v)]??'';else if(type==='inlineStr')v=[...c.getElementsByTagName('t')].map(t=>t.textContent).join('');else if(type==='b')v=v==='1';else if(type==='e'||/^#(REF!|N\/A|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!)/.test(v)){(out._errors||(out._errors=[])).push({column:c.getAttribute('r'),value:v||'Erreur de formule'});v=null;}else if(formula&&!v){(out._errors||(out._errors=[])).push({column:c.getAttribute('r'),value:'Valeur calculée absente'});v=null;}else if(v!==''&&Number.isFinite(Number(v)))v=Number(v);out[idx]=v;}return out;};
 const hr=rows.find(r=>Number(r.getAttribute('r'))===3);if(!hr)throw new Error('La ligne d’en-tête (ligne 3) est introuvable dans « Liste des bilans ».');const headers=parseRow(hr).map(norm),records=[];
 for(const row of rows){const sourceRow=Number(row.getAttribute('r'));if(sourceRow<4)continue;const vals=parseRow(row),record={};headers.forEach((h,i)=>{if(h)record[h]=vals[i]??null;});if(!record.clients)continue;for(const k of ['date_de_cloture','date_previsionnelle_de_sortie','date_previsionnelle_de_sortie_des_bilans'])if(typeof record[k]==='number')record[k]=excelDate(record[k]);record.source_excel_row=sourceRow;record.source_key=`row-${sourceRow}`;record.source_errors=vals._errors||[];records.push(record);}
 if(!records.length)throw new Error('Aucun dossier client trouvé dans l’onglet « Liste des bilans ».');return{sheet:sheet.getAttribute('name'),records,errors:[]};
}
export async function parseBilanCsv(file){const text=(await file.text()).replace(/^\uFEFF/,'');const lines=text.split(/\r?\n/).filter(Boolean),first=lines[0]||'',sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',';const parse=line=>{const out=[];let s='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&q&&line[i+1]==='"'){s+='"';i++;}else if(c==='"')q=!q;else if(c===sep&&!q){out.push(s);s='';}else s+=c;}out.push(s);return out;};const headers=parse(lines[0]).map(norm),records=[];lines.slice(1).forEach((line,i)=>{const vals=parse(line),r={};headers.forEach((h,j)=>{if(h)r[h]=vals[j]??null;});if(r.clients){r.source_excel_row=i+2;r.source_key=`row-${i+2}`;r.source_errors=[];records.push(r);}});if(!records.length)throw new Error('Aucune ligne client trouvée dans le CSV.');return{sheet:'CSV',records,errors:[]};}

/** Lecteur générique d'un onglet Excel tabulaire (ligne 1 = en-têtes). */
export async function parseWorkbookTable(file, preferredSheet = 'Suivi LM', options = {}) {
  const read = await unzip(file);
  const wbText = await read('xl/workbook.xml');
  if (!wbText) throw new Error('Classeur Excel illisible.');
  const wb = xml(wbText);
  const sheets = [...wb.getElementsByTagName('sheet')];
  const sheet = sheets.find(s => s.getAttribute('name') === preferredSheet) || sheets[0];
  if (!sheet) throw new Error('Aucun onglet exploitable dans le classeur.');
  const rels = xml(await read('xl/_rels/workbook.xml.rels'));
  const rel = [...rels.getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === sheet.getAttribute('r:id'));
  let path = rel?.getAttribute('Target') || 'worksheets/sheet1.xml';
  path = path.startsWith('/') ? path.slice(1) : path.startsWith('xl/') ? path : `xl/${path.replace(/^\.\//, '')}`;
  const doc = xml(await read(path));
  const sharedText = await read('xl/sharedStrings.xml');
  const shared = sharedText ? [...xml(sharedText).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const rows = [...doc.getElementsByTagName('sheetData')[0].getElementsByTagName('row')];
  const parseRow = row => {
    const out = [];
    for (const c of [...row.getElementsByTagName('c')]) {
      const idx = colIndex(c.getAttribute('r')), type = c.getAttribute('t');
      let v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      if (type === 's') v = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') v = [...c.getElementsByTagName('t')].map(t => t.textContent).join('');
      else if (type === 'b') v = v === '1' ? 'Oui' : 'Non';
      else if (v !== '' && Number.isFinite(Number(v))) v = Number(v);
      out[idx] = v;
    }
    return out;
  };
  const nonEmpty = rows.filter(r => parseRow(r).some(v => v !== undefined && v !== null && String(v).trim() !== ''));
  if (nonEmpty.length < 2) throw new Error('L’onglet ne contient pas de tableau exploitable.');
  const headerRow = options.headerRowNumber ? rows.find(r => Number(r.getAttribute('r')) === options.headerRowNumber) : nonEmpty[0];
  if (!headerRow) throw new Error(`La ligne d’en-tête ${options.headerRowNumber} est introuvable.`);
  const headers = parseRow(headerRow).map(norm), records = [];
  const dataRows = options.dataStartRowNumber ? nonEmpty.filter(r => Number(r.getAttribute('r')) >= options.dataStartRowNumber) : nonEmpty.filter(r => Number(r.getAttribute('r')) > Number(headerRow.getAttribute('r')));
  for (const row of dataRows) {
    const values = parseRow(row), record = {};
    headers.forEach((h, i) => { if (h) record[h] = values[i] ?? ''; });
    if (!Object.values(record).some(v => String(v ?? '').trim())) continue;
    record.source_excel_row = Number(row.getAttribute('r'));
    records.push(record);
  }
  return { sheet: sheet.getAttribute('name'), records };
}
