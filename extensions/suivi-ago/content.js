// Suivi AGO — navigation visuelle dans les pages publiques, sans API.
'use strict';
const SITE = location.hostname.includes('infogreffe') ? 'infogreffe' : location.hostname.includes('data.inpi') ? 'inpi' : '';
const clean = v => String(v || '').replace(/\D/g, '');
const norm = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const visible = el => !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');

function findSearchInput() {
  const inputs=[...document.querySelectorAll('input:not([type="hidden"]):not([type="password"]),textarea')].filter(visible);
  const scored=inputs.map(el=>{
    const meta=[el.placeholder,el.name,el.id,el.getAttribute('aria-label'),el.getAttribute('title')].join(' ').toLowerCase();
    const r=el.getBoundingClientRect();
    let score=0;
    if(/siren|siret/.test(meta))score+=30;
    if(/entreprise|soci[eé]t[eé]|recherche|rechercher/.test(meta))score+=15;
    if(/search|query|term/.test(meta))score+=8;
    if(el.type==='search')score+=5;
    // Sur l'accueil Infogreffe, privilégier la grande barre centrale plutôt que la recherche du bandeau.
    score+=Math.min(r.width,1100)/35;
    if(r.top>180)score+=18;
    if(r.top<150)score-=8;
    if(el.disabled||el.readOnly)score-=50;
    return {el,score};
  }).sort((a,b)=>b.score-a.score);
  return scored[0]?.score>0?scored[0].el:inputs[0];
}
function setNativeValue(input,value){
  const proto=input.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
  const setter=Object.getOwnPropertyDescriptor(proto,'value')?.set;
  if(setter)setter.call(input,value);else input.value=value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
}
function findSubmit(input) {
  const form = input?.closest('form');
  if (form) {
    const b = [...form.querySelectorAll('button,[type="submit"],input[type="submit"]')].find(x=>!x.disabled && visible(x));
    if (b) return b;
  }
  return [...document.querySelectorAll('button,[role="button"],input[type="submit"]')]
    .find(x=>/rechercher|recherche|valider|search/i.test((x.innerText||x.value||x.getAttribute('aria-label')||'')) && visible(x));
}
async function searchSiren(siren){
  let input=findSearchInput();
  for(let i=0;!input&&i<12;i++){await sleep(600);input=findSearchInput()}
  if(!input)return {ok:false,reason:'Champ de recherche Infogreffe non détecté.'};
  input.focus();
  setNativeValue(input,siren);
  await sleep(250);
  // Procédure demandée : saisir le SIREN puis appuyer sur Entrée.
  // Aucun clic sur le bouton de recherche et aucun autre contrôle à cette étape.
  input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));
  input.dispatchEvent(new KeyboardEvent('keypress',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));
  input.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));
  return {ok:true};
}
function pageInfo(siren){
  const body=document.body?.innerText||'';
  const lines=body.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const exactSiren=lines.some(x=>clean(x)===siren)||body.includes(siren);
  let companyName='';
  const i=lines.findIndex(x=>clean(x)===siren||x.includes(siren));
  if(i>=0){companyName=[lines[i-1],lines[i+1],lines[i-2]].find(x=>x&&clean(x)!==siren&&x.length>2&&x.length<180&&!/(siren|siret|identifiant|recherche|résultat)/i.test(x))||''}
  const legalForm=(lines.find(x=>/(société à responsabilité limitée|\bsarl\b|\bsas\b|\bsasu\b|société anonyme|\bsci\b|\beurl\b)/i.test(x))||'').slice(0,100);
  const terms=/(compte[s]? annuel[s]?|bilan[s]?|acte[s]?|proc[eè]s[- ]verbal|assembl[eé]e g[eé]n[eé]rale|approbation des comptes|d[eé]cision[s]? des associ[eé]s)/i;
  const links=[...document.querySelectorAll('a[href]')].filter(visible).map(a=>({text:(a.innerText||a.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,180),href:a.href})).filter(x=>x.text&&/^https?:/.test(x.href));
  const captcha=/(captcha|vérification de sécurité|je ne suis pas un robot|confirmez que vous êtes humain)/i.test(body);
  const login=!!document.querySelector('input[type="password"]')||(/connectez-vous|se connecter|identifiez-vous/i.test(body)&&!exactSiren);
  return {site:SITE,url:location.href,title:document.title,capturedAt:new Date().toISOString(),exactSiren,companyName,legalForm,captcha,login,body,links};
}
function findCompanyResult(siren){
  const hasSiren=el=>clean(el?.innerText||el?.textContent||'').includes(siren);
  const anchors=[...document.querySelectorAll('a[href]')].filter(visible).filter(a=>!/(tablissement|surveillance|kbis|commander)/i.test(a.innerText||a.textContent||''));
  const candidates=[];
  for(const anchor of anchors){
    let node=anchor;
    for(let depth=0;depth<8&&node;depth++,node=node.parentElement){
      if(!visible(node))continue;
      const text=(node.innerText||node.textContent||'').replace(/\s+/g,' ').trim();
      if(hasSiren(node)&&text.length<1400){
        candidates.push({anchor,node,text,depth});
        break;
      }
    }
  }
  candidates.sort((a,b)=>a.text.length-b.text.length||a.depth-b.depth);
  const found=candidates[0];
  if(!found)return {ok:false,reason:'Aucune carte de résultat contenant exactement le SIREN recherché. Aucun clic effectué.'};
  const name=(found.anchor.innerText||found.anchor.textContent||'').replace(/\s+/g,' ').trim();
  const href=found.anchor.href||'';
  found.anchor.click();
  return {ok:true,name,href,cardText:found.text.slice(0,700)};
}
function findAccountsEntry(){
  const nodes=[...document.querySelectorAll('body *')].filter(visible);
  const candidates=nodes.filter(el=>{
    const t=norm(el.innerText||el.textContent||'');
    return t==='comptes annuels';
  }).sort((a,b)=>{
    const ta=(a.innerText||a.textContent||'').length;
    const tb=(b.innerText||b.textContent||'').length;
    return ta-tb;
  });
  const tile=candidates.find(el=>{let n=el;for(let i=0;i<5&&n;i++,n=n.parentElement){if(/bilans, comptes de resultat et annexes/.test(norm(n.innerText||''))&&(n.innerText||'').length<400)return true}return false});
  let target=tile||candidates[0];
  if(!target){
    target=nodes.filter(el=>{
      const t=norm(el.innerText||el.textContent||'');
      return t.startsWith('comptes annuels ') && t.length<180;
    }).sort((a,b)=>(a.innerText||'').length-(b.innerText||'').length)[0];
  }
  if(!target)return {ok:false,reason:'Carte « Comptes annuels » introuvable sur la fiche société.'};
  // Click on the title itself; the event bubbles to the card component, as in manual navigation.
  target.click();
  return {ok:true,text:(target.innerText||target.textContent||'').trim().slice(0,200)};
}
function extractAccounts(siren){
  const p=pageInfo(siren);
  const body=(document.body?.innerText||'').replace(/\u00a0/g,' ');
  const lines=body.split(/\n+/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  const exerciseLines=lines.filter(x=>/(cl[oô]ture de l['’]exercice|exercice au|exercice clos|au 31\/12\/20\d{2}|au 30\/06\/20\d{2})/i.test(x));
  const nonDepositLines=lines.filter(x=>/certificat de non[- ]d[eé]p[oô]t|non[- ]d[eé]p[oô]t/i.test(x));
  const explicitDepositLines=lines.filter(x=>/^(?:comptes annuels|documents?)\s+(?:ont\s+été\s+)?d[eé]pos[eé]s?\b|^d[eé]pos[eé](?:\s+le\b|$)|d[eé]p[oô]t\s+(?:des comptes\s+)?(?:effectu[eé]|enregistr[eé])/i.test(x));
  const financialDocLines=lines.filter(x=>/^(bilan|compte de r[eé]sultat|annexe|liasse|comptes annuels)\b/i.test(x));
  const panelReady=/(prix ht|cl[oô]ture de l['’]exercice|certificat de non[- ]d[eé]p[oô]t)/i.test(body);
  // Découpage par exercice : « Clôture de l'exercice au JJ/MM/AAAA » + lignes suivantes jusqu'au prochain exercice.
  const exercises=[];let cur=null;
  for(const l of lines){
    const m=l.match(/cl[oô]ture de l['’]exercice au\s+(\d{2})\/(\d{2})\/(\d{4})/i);
    if(m){cur={date:`${m[1]}/${m[2]}/${m[3]}`,year:+m[3],lines:[]};exercises.push(cur);continue}
    if(/^(poursuivre ma navigation|voir le panier)/i.test(l)){cur=null;continue}
    if(cur)cur.lines.push(l);
  }
  const minYear=new Date().getFullYear()-5;
  const last5=exercises.filter(x=>x.year>=minYear).map(x=>({date:x.date,year:x.year,status:x.lines.some(t=>/non[- ]d[eé]p[oô]t/i.test(t))?'Non déposé':'Déposé',lines:x.lines.slice(0,6)})).sort((a,b)=>b.year-a.year);
  // Règle : « non-dépôt » affiché pour un exercice => Non déposé ; sinon Déposé. Global = Non déposé si au moins un des 5 derniers exercices l'est.
  let depositStatus='À vérifier';
  if(panelReady&&last5.length)depositStatus=last5.some(x=>x.status==='Non déposé')?'Non déposé':'Déposé';
  const nonDepYears=last5.filter(x=>x.status==='Non déposé').map(x=>x.year);
  const summary=last5.length?last5.map(x=>`${x.year} : ${x.status}`).join(' · '):'Aucun exercice listé';
  const years=[...new Set((exerciseLines.join(' ')+' '+body.match(/20\d{2}/g)?.join(' ')).match(/20\d{2}/g)||[])].slice(0,15);
  const accountRows=[...new Set([...exerciseLines,...nonDepositLines,...explicitDepositLines,...financialDocLines])].slice(0,80);
  const docLinks=p.links.filter(x=>/(comptes annuels|bilan|t[eé]l[eé]charger|consulter|document)/i.test(x.text));
  const excerpt=lines.filter(x=>/(comptes annuels|cl[oô]ture|exercice|certificat de non|non[- ]d[eé]p[oô]t|d[eé]pos[eé]|bilan|compte de r[eé]sultat|annexe|format num[eé]rique|format papier)/i.test(x)).slice(0,120).join('\n');
  return {...p,depositStatus,exercises:last5,summary,nonDepYears,years,accountRows,nonDepositLines,explicitDepositLines,financialDocLines,excerpt:excerpt.slice(0,9000),documentLinks:docLinks,relevant:/comptes annuels/i.test(body),panelReady};
}
async function waitForText(re,timeout=16000){const end=Date.now()+timeout;while(Date.now()<end){if(re.test(document.body?.innerText||''))return true;await sleep(400)}return false}
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
 if(msg?.type==='ago:search-dom'&&msg.site===SITE){(async()=>{const r=await searchSiren(String(msg.siren||''));sendResponse(r.ok?{ok:true,result:pageInfo(String(msg.siren||''))}:r)})().catch(e=>sendResponse({ok:false,reason:e.message}));return true}
 if(msg?.type==='ago:select-company'&&SITE==='infogreffe'){try{sendResponse(findCompanyResult(String(msg.siren||'')))}catch(e){sendResponse({ok:false,reason:e.message})}}
 if(msg?.type==='ago:open-accounts'&&SITE==='infogreffe'){try{sendResponse(findAccountsEntry())}catch(e){sendResponse({ok:false,reason:e.message})}}
 if(msg?.type==='ago:read-accounts'&&SITE==='infogreffe'){sendResponse({ok:true,result:extractAccounts(String(msg.siren||''))})}
 if(msg?.type==='ago:read-dom'){sendResponse({ok:true,result:pageInfo(String(msg.siren||''))})}
});
