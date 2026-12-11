/* Suivi AGO 0.4.3 — contrôle Infogreffe uniquement (0.4.4 : URL de résultats directe) */
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const state={clients:[],history:[],settings:{delay:6,wait:8},busy:false,stop:false};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanSiren=v=>String(v||'').replace(/\D/g,'').slice(0,9);
const fmtDate=v=>{if(!v)return'—';const d=new Date(v);return Number.isNaN(+d)?String(v):d.toLocaleString('fr-FR')};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function toast(s){const e=$('#toast');e.textContent=s;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',3600)}
async function persist(){await chrome.storage.local.set({clients:state.clients,history:state.history,settings:state.settings})}
async function load(){const d=await chrome.storage.local.get(['clients','history','settings']);state.clients=d.clients||[];state.history=d.history||[];state.settings={...state.settings,...(d.settings||{})};render()}
function setTab(t){$$('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));$$('.view').forEach(v=>v.classList.toggle('active',v.id===t));if(t==='settings')fillSettings()}
$$('.tab').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));$('#settingsBtn').onclick=()=>setTab('settings');
function badge(s){let c='neutral';if(/à vérifier|connexion|captcha|erreur|non détecté|candidat|documents à examiner/i.test(s))c='warn';return `<span class="pill ${c}">${esc(s||'Jamais contrôlé')}</span>`}
function resultLabel(r){if(!r)return'Jamais contrôlé';return r.overall||'À vérifier'}
const yearsCols=()=>{const y=new Date().getFullYear();return [y-5,y-4,y-3,y-2,y-1]};
function yearCell(r,y){const ex=(r?.infogreffe?.exercises||[]).find(e=>e.year===y);if(!ex)return `<span class="muted">${r?.checkedAt?'Non listé':'—'}</span>`;return `<span class="pill ${ex.status==='Déposé'?'ok':'bad'}">${esc(ex.status)}</span>`}
function clientRows(list){if(!list.length)return'<div class="empty">Aucune société. Importez un CSV ou ajoutez un dossier.</div>';return `<div class="tablewrap"><table><thead><tr><th>Société / SIREN</th>${yearsCols().map(y=>`<th>${y}</th>`).join('')}<th>Infogreffe</th><th>Dernier contrôle</th><th>Actions</th></tr></thead><tbody>${list.map(c=>{const r=c.lastResult||{};return `<tr><td><span class="company">${esc(c.name||'Dénomination inconnue')}</span><span class="sub">${esc(c.siren)}${c.legalForm?' · '+esc(c.legalForm):''}</span></td>${yearsCols().map(y=>`<td>${yearCell(r,y)}</td>`).join('')}<td>${badge(r.infogreffe?.status)}</td><td>${r.checkedAt?fmtDate(r.checkedAt):'—'}</td><td><button data-check="${esc(c.siren)}" ${state.busy?'disabled':''}>Contrôler</button> <button data-detail="${esc(c.siren)}">Détails</button></td></tr>`}).join('')}</tbody></table></div>`}
function render(){
 const count=state.clients.length, checked=state.clients.filter(c=>c.lastResult).length;
 const docs=state.clients.reduce((n,c)=>n+(c.lastResult?.infogreffe?.links?.length||0),0);
 const review=state.clients.filter(c=>c.lastResult&&c.lastResult.overall!=='Contrôle Infogreffe terminé').length;
 $('#mClients').textContent=count;$('#mPages').textContent=checked;$('#mDocs').textContent=docs;$('#mReview').textContent=review;
 renderClients();renderRecent();renderHistory();
}
function renderClients(){const q=($('#clientSearch')?.value||'').toLowerCase();const l=state.clients.filter(c=>`${c.name} ${c.siren} ${c.legalForm||''}`.toLowerCase().includes(q)).sort((a,b)=>(a.name||'').localeCompare(b.name||''));$('#clientsTable').innerHTML=clientRows(l)}
function renderRecent(){const q=($('#quickSearch')?.value||'').toLowerCase();const l=state.clients.filter(c=>`${c.name} ${c.siren}`.toLowerCase().includes(q)).sort((a,b)=>(b.lastResult?.checkedAt||'').localeCompare(a.lastResult?.checkedAt||'')).slice(0,12);$('#recentTable').innerHTML=clientRows(l)}
function renderHistory(){const h=state.history.slice().reverse().slice(0,300);$('#historyTable').innerHTML=h.length?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Société</th><th>SIREN</th><th>Infogreffe</th><th>Note</th></tr></thead><tbody>${h.map(x=>`<tr><td>${fmtDate(x.at)}</td><td>${esc(x.name)}</td><td>${esc(x.siren)}</td><td>${badge(x.infogreffe)}</td><td>${esc(x.note||'')}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Aucun contrôle enregistré.</div>'}
function fillSettings(){$('#delay').value=state.settings.delay||6;$('#wait').value=state.settings.wait||8}
$('#saveSettings').onclick=async()=>{state.settings.delay=Math.max(3,Math.min(30,Number($('#delay').value)||6));state.settings.wait=Math.max(4,Math.min(25,Number($('#wait').value)||8));await persist();$('#settingsStatus').textContent='Enregistré';toast('Réglages enregistrés.')};
function parseCSV(text){const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());if(!lines.length)return[];const sep=(lines[0].match(/;/g)||[]).length>(lines[0].match(/,/g)||[]).length?';':',';const parse=line=>{let a=[],v='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i+1]==='"'&&q){v+='"';i++}else if(c==='"')q=!q;else if(c===sep&&!q){a.push(v.trim());v=''}else v+=c}a.push(v.trim());return a};const head=parse(lines.shift()).map(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));const idx=names=>head.findIndex(h=>names.includes(h));const si=idx(['siren','siren entreprise']),ni=idx(['denomination','nom','raison sociale','entreprise']),li=idx(['forme_juridique','forme juridique','forme']),di=idx(['date_cloture','date cloture','cloture']),ci=idx(['collaborateur','responsable']);return lines.map(line=>{const a=parse(line),s=cleanSiren(a[si]);if(s.length!==9)return null;return{name:a[ni]||'',siren:s,legalForm:a[li]||'',closeDate:a[di]||'',collaborator:a[ci]||''}}).filter(Boolean)}
$('#importBtn').onclick=()=>$('#csvFile').click();
$('#csvFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;const rows=parseCSV(await f.text());let n=0;for(const x of rows){const old=state.clients.find(c=>c.siren===x.siren);if(old)Object.assign(old,x);else{state.clients.push({...x,id:crypto.randomUUID()});n++}}await persist();render();toast(`${rows.length} ligne(s) importée(s), ${n} nouvelle(s) société(s).`);e.target.value=''};
$('#addBtn').onclick=()=>$('#clientDialog').showModal();
$('#saveClient').onclick=async e=>{e.preventDefault();const siren=cleanSiren($('#newSiren').value);if(siren.length!==9){toast('Le SIREN doit comporter 9 chiffres.');return}if(state.clients.some(c=>c.siren===siren)){toast('Ce SIREN existe déjà.');return}state.clients.push({id:crypto.randomUUID(),name:$('#newName').value.trim(),siren,legalForm:$('#newLegal').value.trim(),closeDate:$('#newClose').value});await persist();$('#clientDialog').close();$('#clientForm').reset();render();toast('Société ajoutée.')};
$('#clientForm').addEventListener('submit',e=>{if(e.submitter?.id!=='saveClient')$('#clientDialog').close()});
$('#clientSearch').oninput=renderClients;$('#quickSearch').oninput=renderRecent;
document.addEventListener('click',e=>{const b=e.target.closest('[data-check]');if(b)runOne(b.dataset.check);const d=e.target.closest('[data-detail]');if(d)showDetails(d.dataset.detail)});
async function waitTab(tabId){await new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;chrome.tabs.onUpdated.removeListener(listener);resolve()};const listener=(id,info)=>{if(id===tabId&&info.status==='complete')finish()};chrome.tabs.onUpdated.addListener(listener);chrome.tabs.get(tabId,t=>{if(t?.status==='complete')finish()});setTimeout(finish,30000)})}
async function sendWithRetry(tabId,msg){for(let i=0;i<8;i++){try{return await chrome.tabs.sendMessage(tabId,msg)}catch(e){await wait(700)}}return null}
function waitForManualAction(tabId, site, reason){
 return new Promise(resolve=>{
   const label=site==='infogreffe'?'Infogreffe':'DATA INPI';
   $('#progress').hidden=false;
   $('#progress').innerHTML=`<b>Intervention nécessaire — ${label}</b><p>${esc(reason)}</p><p>Terminez la connexion ou la vérification directement dans l’onglet du site, puis revenez ici.</p><div class="row"><button id="resumeSite" class="primary">J’ai terminé — reprendre la lecture</button><button id="skipSite">Passer cette source</button><button id="openSite">Afficher l’onglet du site</button></div>`;
   const clean=()=>{ $('#resumeSite')?.removeEventListener('click',resume); $('#skipSite')?.removeEventListener('click',skip); $('#openSite')?.removeEventListener('click',focus); };
   const resume=()=>{clean();resolve('resume')}; const skip=()=>{clean();resolve('skip')}; const focus=()=>chrome.tabs.update(tabId,{active:true});
   $('#resumeSite').addEventListener('click',resume); $('#skipSite').addEventListener('click',skip); $('#openSite').addEventListener('click',focus);
 });
}
async function inspectInfogreffe(tabId,c){
 const url='https://www.infogreffe.fr/recherche-entreprise-dirigeant/resultats-de-recherche?recherche=Entreprises&entreprisePage=0&entreprisePageSize=10&dirigeantPage=0&dirigeantPageSize=10&phrase='+encodeURIComponent(c.siren);
 // 1. Ouverture directe de la page de résultats pour ce SIREN (équivaut à SIREN + Entrée, sans dépendre d'un événement clavier simulé).
 await chrome.tabs.update(tabId,{url,active:true});
 await waitTab(tabId);
 await wait(2500);

 // 2. Attendre la page des résultats puis cliquer sur le lien de la société dont la carte contient le SIREN exact.
 let selected=null;
 for(let t=0;t<25;t++){
   await wait(800);
   selected=await sendWithRetry(tabId,{type:'ago:select-company',siren:c.siren});
   if(selected?.ok)break;
   const snap=await sendWithRetry(tabId,{type:'ago:read-dom',siren:c.siren});
   const x=snap?.result||{};
   if(x.captcha)return {status:'Vérification humaine requise',url:x.url||url,exactSiren:false,links:[],excerpt:(x.body||'').slice(0,4000)};
 }
 if(!selected?.ok){
   const snap=await sendWithRetry(tabId,{type:'ago:read-dom',siren:c.siren});const x=snap?.result||{};
   return {status:selected?.reason||'Société non trouvée dans les résultats',url:x.url||url,title:x.title||'',capturedAt:new Date().toISOString(),exactSiren:!!x.exactSiren,companyName:x.companyName||'',legalForm:x.legalForm||'',links:x.links||[],excerpt:(x.body||'').slice(0,5000)};
 }

 // 3. Attendre l'ouverture de la fiche société.
 await wait(4500);

 // 4. Cliquer sur la carte « Comptes annuels » (le clic remonte au composant de la carte).
 let opened=null;
 for(let attempt=0;attempt<12;attempt++){
   opened=await sendWithRetry(tabId,{type:'ago:open-accounts'});
   if(opened?.ok)break;
   await wait(900);
 }
 if(!opened?.ok){
   const snap=await sendWithRetry(tabId,{type:'ago:read-dom',siren:c.siren});const x=snap?.result||{};
   return {status:opened?.reason||'Carte Comptes annuels non détectée',url:x.url||url,title:x.title||'',capturedAt:new Date().toISOString(),exactSiren:true,companyName:selected.name||'',links:x.links||[],excerpt:(x.body||'').slice(0,5000)};
 }

 // 5. Attendre l'affichage du panneau Comptes annuels, puis lire le libellé de dépôt.
 await wait(3000);
 let read=null;
 for(let attempt=0;attempt<10;attempt++){
   read=await sendWithRetry(tabId,{type:'ago:read-accounts',siren:c.siren});
   if(read?.ok && read.result?.panelReady)break;
   await wait(800);
 }
 if(!read?.ok)return {status:'Panneau Comptes annuels ouvert, lecture impossible',url,title:'',capturedAt:new Date().toISOString(),exactSiren:true,companyName:selected.name||'',links:[],excerpt:''};
 const x=read.result||{};
 const status=x.depositStatus==='Déposé'?'Déposé (5 derniers exercices)':x.depositStatus==='Non déposé'?`Non déposé : ${(x.nonDepYears||[]).join(', ')}`:'À vérifier — résultat Infogreffe ambigu';
 return {status,depositStatus:x.depositStatus||'À vérifier',exercises:x.exercises||[],summary:x.summary||'',url:x.url||url,title:x.title||'',capturedAt:x.capturedAt||new Date().toISOString(),exactSiren:true,companyName:selected.name||x.companyName||'',legalForm:x.legalForm||'',years:x.years||[],accountRows:x.accountRows||[],nonDepositLines:x.nonDepositLines||[],explicitDepositLines:x.explicitDepositLines||[],links:x.documentLinks||[],excerpt:x.excerpt||'',pageText:(x.body||'').slice(0,7000)};
}
async function inspectSite(tabId,site,c){
 if(site==='infogreffe')return inspectInfogreffe(tabId,c);
 const url='https://data.inpi.fr/';
 await chrome.tabs.update(tabId,{url,active:true});await waitTab(tabId);await wait(1200);
 let started=await sendWithRetry(tabId,{type:'ago:search-dom',site,siren:c.siren});
 await wait((state.settings.wait||8)*1000);
 let read=await sendWithRetry(tabId,{type:'ago:read-dom',siren:c.siren});
 if(!read?.ok&&started?.ok)read=started;
 if(!read?.ok)return {status:started?.reason||'Page non détectée',url,links:[],excerpt:''};
 let x=read.result||{};
 if(x.captcha)return {status:'CAPTCHA — contrôle manuel requis sur DATA INPI',url:x.url||url,title:x.title||'',capturedAt:new Date().toISOString(),exactSiren:!!x.exactSiren,companyName:x.companyName||'',legalForm:x.legalForm||'',links:x.links||[],excerpt:(x.body||'').slice(0,5000),pageText:(x.body||'').slice(0,5000)};
 return {status:x.exactSiren?'SIREN retrouvé — données affichées à examiner':started?.reason||'Correspondance non confirmée',url:x.url||url,title:x.title||'',capturedAt:x.capturedAt||new Date().toISOString(),exactSiren:!!x.exactSiren,companyName:x.companyName||'',legalForm:x.legalForm||'',relevant:/(comptes annuels|bilan|acte|assemblée générale)/i.test(x.body||''),links:x.links||[],excerpt:(x.body||'').slice(0,5000),pageText:(x.body||'').slice(0,5000)};
}
async function checkClient(siren,tabId){
 const c=state.clients.find(x=>x.siren===siren); if(!c)return;
 $('#progress').hidden=false;
 $('#progress').innerHTML=`<b>Contrôle Infogreffe</b><p>${esc(c.name||'Dénomination à identifier')} (${c.siren})</p><p class="muted">SIREN → Entrée → sélection de la société → Comptes annuels.</p>`;
 const infogreffe=await inspectInfogreffe(tabId,c);
 if(!c.name&&infogreffe?.companyName)c.name=infogreffe.companyName;
 if(!c.legalForm&&infogreffe?.legalForm)c.legalForm=infogreffe.legalForm;
 const r={checkedAt:new Date().toISOString(),infogreffe,inpi:null,overall:infogreffe?.depositStatus==='Déposé'||infogreffe?.depositStatus==='Non déposé'?'Contrôle Infogreffe terminé':'À vérifier'};
 c.lastResult=r;
 state.history.push({at:r.checkedAt,siren:c.siren,name:c.name,infogreffe:infogreffe?.status||'Erreur',note:infogreffe?.depositStatus||'Résultat Infogreffe à confirmer'});
 await persist();render();return r;
}
async function runOne(siren){if(state.busy)return;state.busy=true;render();let tab;try{tab=await chrome.tabs.create({url:'about:blank',active:true});await checkClient(siren,tab.id);toast('Recherche terminée. Vérifiez les documents candidats.')}catch(e){toast(`Erreur : ${e.message}`)}finally{state.busy=false;$('#progress').hidden=true;render()}}
async function runAll(){if(state.busy)return;if(!state.clients.length){toast('Importez ou ajoutez des sociétés.');return}state.busy=true;state.stop=false;render();let tab=null,done=0;try{tab=await chrome.tabs.create({url:'about:blank',active:true});for(const c of state.clients){if(state.stop)break;try{await checkClient(c.siren,tab.id)}catch(err){c.lastResult={checkedAt:new Date().toISOString(),overall:'À vérifier',error:err.message};await persist()}done++;render();if(done<state.clients.length)await wait((state.settings.delay||6)*1000)}toast(`Campagne terminée : ${done}/${state.clients.length} société(s) traitée(s).`)}catch(e){toast(`Campagne interrompue : ${e.message}`)}finally{state.busy=false;$('#progress').hidden=true;render()}}
$('#checkAll').onclick=runAll;
function showDetails(siren){const c=state.clients.find(x=>x.siren===siren);if(!c)return;const r=c.lastResult||{};const siteBlock=(label,x)=>`<h3>${label}</h3>${x?`<p>${badge(x.status)} <a href="${esc(x.url||'#')}" target="_blank" rel="noreferrer">Ouvrir la page consultée ↗</a></p><p class="sub">${esc(x.title||'')} · ${fmtDate(x.capturedAt)}</p><pre>${esc(x.excerpt||'Aucun extrait pertinent récupéré.')}</pre>${x.depositStatus?`<h4>Résultat du dépôt : ${esc(x.depositStatus)}</h4>`:''}${(x.years||[]).length?`<p><b>Exercices détectés :</b> ${x.years.map(esc).join(', ')}</p>`:''}${(x.accountRows||[]).length?`<h4>Détails affichés par Infogreffe</h4><ul>${x.accountRows.map(row=>`<li>${esc(row)}</li>`).join('')}</ul>`:''}${(x.links||[]).map(l=>`<p><a href="${esc(l.href)}" target="_blank" rel="noreferrer">${esc(l.text||l.href)} ↗</a></p>`).join('')}`:'<p>Pas encore contrôlé.</p>'}`;
 const html=`<div class="detail"><h2>${esc(c.name)} — ${esc(c.siren)}</h2>${siteBlock('Infogreffe',r.infogreffe)}<p class="notice">Le contrôle porte uniquement sur les informations affichées dans la rubrique Comptes annuels d'Infogreffe. Un résultat ambigu reste classé « À vérifier ».</p></div>`;
 const w=window.open('','_blank');if(w){w.document.write(`<meta charset="utf-8"><title>Détails Suivi AGO</title><style>body{font:14px Arial;max-width:900px;margin:35px auto;padding:0 20px;color:#172033}pre{white-space:pre-wrap;background:#f4f6f9;padding:12px;border-radius:8px}a{color:#1457ad}.notice{background:#fff5d8;padding:12px}</style>${html}`);w.document.close()}else toast('Autorisez les fenêtres contextuelles pour afficher les détails.')}
$('#exportCsv').onclick=()=>{const ys=yearsCols();const rows=[['Société','SIREN','Forme','Date clôture',...ys,'Résultat Infogreffe','Dernier contrôle'],...state.clients.map(c=>[c.name,c.siren,c.legalForm,c.closeDate,...ys.map(y=>{const e=(c.lastResult?.infogreffe?.exercises||[]).find(x=>x.year===y);return e?e.status:(c.lastResult?'Non listé':'')}),c.lastResult?.infogreffe?.status||'',c.lastResult?.checkedAt||''])];download('suivi-ago.csv',rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\n'),'text/csv;charset=utf-8')};
$('#exportJson').onclick=()=>download('suivi-ago-sauvegarde.json',JSON.stringify({clients:state.clients,history:state.history,settings:state.settings},null,2),'application/json');
function download(name,data,type){const a=document.createElement('a'),u=URL.createObjectURL(new Blob(['\ufeff',data],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
$('#clearHistory').onclick=async()=>{if(!confirm('Effacer tout l’historique ?'))return;state.history=[];await persist();render();toast('Historique effacé.')};
load();
