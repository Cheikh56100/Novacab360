export function parseCSV(text) {
  const first = text.split(/\r?\n/).find(x=>x.trim()) || '';
  const delimiter = (first.match(/;/g)||[]).length >= (first.match(/,/g)||[]).length ? ';' : ',';
  const rows=[]; let row=[], cell='', quoted=false;
  for(let i=0;i<text.length;i++){ const c=text[i]; if(c==='"' && text[i+1]==='"' && quoted){cell+='"';i++;} else if(c==='"'){quoted=!quoted;} else if(c===delimiter&&!quoted){row.push(cell.trim());cell='';} else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell='';} else cell+=c; }
  row.push(cell.trim()); if(row.some(Boolean))rows.push(row);
  if(rows.length<2) return [];
  const headers=rows.shift().map(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));
  const pick=(r,terms)=>{const idx=headers.findIndex(h=>terms.some(t=>h.includes(t)));return idx>=0?r[idx]||'':'';};
  return rows.map(r=>{
    const raw=pick(r,['montant','amount']);
    const credit=pick(r,['credit','versement']); const debit=pick(r,['debit']);
    const amount=raw || (credit ? credit : (debit ? `-${debit}` : ''));
    return {date:pick(r,['date operation','date','operation date']),valueDate:pick(r,['date valeur','value date']),amount,description:pick(r,['libelle','description','motif']),reference:pick(r,['reference','ref','transaction']),counterparty:pick(r,['tiers','beneficiaire','payeur','nom'])};
  }).filter(x=>x.date&&x.amount);
}
export const parseDate=v=>{
  const s=String(v||'').trim();
  let year,month,day;
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) [year,month,day]=s.split('-').map(Number);
  else {
    const m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
    if(!m)return '';
    day=Number(m[1]);month=Number(m[2]);year=Number(m[3].length===2?'20'+m[3]:m[3]);
  }
  const date=new Date(Date.UTC(year,month-1,day));
  if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return '';
  return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
};
export const parseAmount=v=>{let s=String(v||'').replace(/[\s\u00a0\u202f]/g,'').replace(/[€]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.');if(/^\(.*\)$/.test(s))s='-'+s.slice(1,-1);const n=Number(s);return Number.isFinite(n)?n:NaN;};
