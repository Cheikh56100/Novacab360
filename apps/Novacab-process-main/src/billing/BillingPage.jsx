import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';
import { calculateCommercialTotals } from './calculations';
import './billing.css';

const money = n => new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(n||0));
const iso = () => toLocalDateOnly();
const dateFr = value => {
 if(!value) return '—';
 const parts=String(value).slice(0,10).split('-');
 return parts.length===3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
};
const firstValue = (...values) => values.find(v => v !== undefined && v !== null && String(v).trim() !== '') || '';
const emptyLine = () => ({category:'',designation:'',period_label:'',periodicity:'ponctuelle',quantity:'1',unit_price_ht:'',discount_rate:'0',vat_rate:'20'});
const calc = calculateCommercialTotals;
const blankIdentity={logo_path:'',legal_name:'',trade_name:'',address:'',postal_code:'',city:'',phone:'',email:'',website:'',siren:'',siret:'',vat_number:'',iban:'',bic:'',primary_color:'#98aac7',secondary_color:'#423e38'};
export default function BillingPage({workspace,session}) {
 const portfolio=workspace?.member?.portefeuilleId, clients=workspace?.clients||[];
 const [tab,setTab]=useState('invoices'),[identity,setIdentity]=useState(blankIdentity),[settings,setSettings]=useState({numbering_prefix:'FAC-',quote_prefix:'DEV-',next_invoice_number:1,next_quote_number:1,default_terms:'Paiement à 30 jours.',legal_mentions:'En cas de retard de paiement, des pénalités de retard et une indemnité forfaitaire de 40 € pour frais de recouvrement sont exigibles.'});
 const [invoices,setInvoices]=useState([]),[clientId,setClientId]=useState(''),[docId,setDocId]=useState(null),[docType,setDocType]=useState('invoice');
 const [number,setNumber]=useState(''),[issueDate,setIssueDate]=useState(iso()),[dueDate,setDueDate]=useState(''),[validUntil,setValidUntil]=useState(''),[reference,setReference]=useState(''),[terms,setTerms]=useState('Paiement à 30 jours.'),[notes,setNotes]=useState(''),[legalMentions,setLegalMentions]=useState(''),[lines,setLines]=useState([emptyLine()]);
 const [status,setStatus]=useState('draft'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const totals=useMemo(()=>calc(lines),[lines]), client=clients.find(c=>String(c.id)===String(clientId));
 const fmtNumber=(prefix,n)=>`${prefix}${new Date().getFullYear()}-${String(n).padStart(4,'0')}`;
 async function load(){
  if(!supabase||!portfolio)return;
  setBusy(true);setMessage('');
  try{
   const [a,b,c,d]=await Promise.all([
    supabase.from('pilotage_company_identity').select('*').eq('portefeuille_id',portfolio).maybeSingle(),
    supabase.from('pilotage_billing_settings').select('*').eq('portefeuille_id',portfolio).maybeSingle(),
   ]);
   if(a.error)throw a.error;if(b.error)throw b.error;
   let ident={...blankIdentity,...(a.data||{})};
   if(ident.logo_path){const signed=await supabase.storage.from('pilotage-company-logos').createSignedUrl(ident.logo_path,3600);if(!signed.error)ident.logo_url=signed.data.signedUrl;}
   setIdentity(ident);setSettings(s=>({...s,...(b.data||{})}));
   const inv=await supabase.from('pilotage_invoices').select('*').eq('portefeuille_id',portfolio).order('created_at',{ascending:false});
   if(inv.error)throw inv.error;setInvoices(inv.data||[]);
  }catch(e){setMessage(`${e.message||'Chargement impossible'} — vérifiez que les migrations de facturation sont appliquées.`)}finally{setBusy(false)}
 }
 useEffect(()=>{load()},[portfolio]);
 const start=async(row=null)=>{
  setDocType('invoice');setDocId(row?.id||null);setTab('invoice-editor');
  const snap=row?.client_snapshot||{};setClientId(row?.client_id||'');
  if(row?.company_snapshot){const old={...blankIdentity,...row.company_snapshot};if(old.logo_path){const signed=await supabase.storage.from('pilotage-company-logos').createSignedUrl(old.logo_path,3600);old.logo_url=signed.data?.signedUrl||'';}setIdentity(old);}
  setNumber(row?.document_number||row?.invoice_number||'');setIssueDate(row?.issue_date||iso());setDueDate(row?.due_date||'');
  setValidUntil('');setReference('');setTerms(row?.payment_terms||settings.default_terms||'');
  setNotes(row?.notes||'');setLegalMentions(row?.legal_mentions||settings.legal_mentions||'');setLines(Array.isArray(row?.lines)&&row.lines.length?row.lines.map(x=>({...emptyLine(),...x})): [emptyLine()]);setStatus(row?.status||'draft');
 };
 const saveIdentity=async()=>{
  if(!portfolio) return;
  setBusy(true);try{const row={...identity,logo_url:null,portefeuille_id:portfolio,updated_by:session?.user?.id,updated_at:new Date().toISOString()};const {error}=await supabase.from('pilotage_company_identity').upsert(row,{onConflict:'portefeuille_id'});if(error)throw error;setMessage('Identité de l’entreprise enregistrée.')}catch(e){setMessage(e.message)}finally{setBusy(false)}
 };
 const saveSettings=async()=>{
  setBusy(true);try{const row={...settings,portefeuille_id:portfolio,updated_by:session?.user?.id};const {error}=await supabase.from('pilotage_billing_settings').upsert(row,{onConflict:'portefeuille_id'});if(error)throw error;setMessage('Paramètres enregistrés.')}catch(e){setMessage(e.message)}finally{setBusy(false)}
 };
 const persist=async(issue=false)=>{
  const customerSource=client;
  if(!portfolio||!clientId||!customerSource){setMessage('Sélectionnez un client du portefeuille courant.');return}
  if(issue){
   if(!identity.legal_name.trim()||!identity.address.trim()||!identity.postal_code.trim()||!identity.city.trim()||!identity.siren.trim()||!identity.siret.trim()){
    setMessage('Avant émission, complétez la raison sociale, l’adresse, le code postal, la ville, le SIREN et le SIRET dans Identité de l’entreprise.');return;
   }
   if(docType==='invoice'&&(!dueDate||dueDate<issueDate||!legalMentions.trim())){setMessage('Pour émettre la facture, indiquez une échéance égale ou postérieure à la date d’émission et les mentions légales.');return;}
   }
  if(!totals.lines.length||totals.lines.some(l=>!l.designation.trim()||Number(l.quantity)<=0)){setMessage('Chaque ligne doit avoir une désignation et une quantité positive.');return}
  setBusy(true);setMessage('');
  try{
   const issuer={...identity,logo_url:null};const customer={id:client.id,name:client.raisonSociale||client.raison_sociale||client.nom,siren:client.siren||'',siret:client.siret||'',address:firstValue(client.adresse,client.address,client.adresseSiege),address_extra:firstValue(client.complementAdresse,client.address_extra),postal_code:firstValue(client.codePostal,client.postal_code),city:firstValue(client.ville,client.city),country:firstValue(client.pays,client.country,'France'),vat_number:firstValue(client.numeroTVA,client.tva,client.vat_number),client_code:firstValue(client.codeClient,client.code_client,client.code),rum:firstValue(client.rum,client.RUM)};
   const table='pilotage_invoices';
   let savedId=docId;
   const payload={portefeuille_id:portfolio,client_id:String(clientId),created_by:session?.user?.id,client_snapshot:customer,company_snapshot:issuer,lines:totals.lines,totals:{ht:totals.ht,vat:totals.vat,ttc:totals.ttc},issue_date:issueDate,due_date:dueDate,valid_until:null,payment_terms:terms,notes,legal_mentions:legalMentions,source_quote_id:docType==='invoice'&&reference?reference:null,status:issue?'issued':'draft'};
   payload.invoice_number=number||null;
   if(savedId){const {error}=await supabase.from(table).update(payload).eq('id',savedId).eq('portefeuille_id',portfolio);if(error)throw error;}
   else {const {data,error}=await supabase.from(table).insert(payload).select('id').single();if(error)throw error;savedId=data.id;setDocId(savedId);}
   setMessage(issue?'Document marqué comme émis.':'Brouillon enregistré.');await load();setIdentity({...blankIdentity,...issuer,logo_url:identity.logo_url||''});
   if(issue&&savedId){const col='invoice_number';const {data,error}=await supabase.from(table).select(col).eq('id',savedId).eq('portefeuille_id',portfolio).single();if(!error)setNumber(data?.[col]||'');}
  }catch(e){setMessage(e.message||'Enregistrement impossible.')}finally{setBusy(false)}
 };
 const print=()=>window.print();
 const setLine=(i,k,v)=>setLines(ls=>ls.map((l,j)=>j===i?{...l,[k]:v}:l));
 const field=(label,key,type='text')=><label className="bill-field"><span>{label}</span><input type={type} value={identity[key]??''} onChange={e=>setIdentity(x=>({...x,[key]:e.target.value}))}/></label>;
 const editor='invoice';
 return <div className="page-content bill-page">
  <div className="page-heading"><div><div className="eyebrow">GESTION COMMERCIALE</div><h1>Devis & facturation</h1><p>NOVACAB assure le suivi de la facturation et des documents commerciaux du dossier.</p></div><button className="secondary-button" onClick={load} disabled={busy}>Actualiser</button></div>
  <div className="bill-tabs">{[['invoices','Factures'],['identity','Identité de l’entreprise'],['settings','Paramètres']].map(([k,v])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{v}</button>)}</div>
  {message&&<div className="bridge-error" role="status">{message}</div>}
  {tab==='invoices'&&<section className="panel bill-list"><div className="bill-list-head"><div><h3>Factures</h3><p className="muted">Documents du portefeuille connecté uniquement.</p></div><button className="primary-button" onClick={()=>start()}>+ Nouvelle facture</button></div>
   {invoices.length===0?<p className="muted">Aucun document enregistré pour le moment.</p>:<div className="table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Date</th><th>Montant TTC</th><th>Statut</th><th></th></tr></thead><tbody>{invoices.map(r=><tr key={r.id}><td>{r.quote_number||r.invoice_number||'Brouillon'}</td><td>{r.client_snapshot?.name||'Client'}</td><td>{r.issue_date||'—'}</td><td>{money(r.totals?.ttc)}</td><td><select className="bill-status-select" value={r.status} onChange={async e=>{const {error}=await supabase.from('pilotage_invoices').update({status:e.target.value}).eq('id',r.id).eq('portefeuille_id',portfolio);if(error)setMessage(error.message);else await load();}}>{[['draft','Brouillon'],['issued','Émise'],['sent','Envoyée'],['partially_paid','Partiellement payée'],['paid','Payée'],['overdue','En retard'],['cancelled','Annulée']].map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></td><td><button className="text-button" onClick={()=>start(r)}>Ouvrir</button></td></tr>)}</tbody></table></div>}
  </section>}
  {tab==='identity'&&<section className="panel bill-settings"><h3>Identité de l’entreprise</h3><p className="muted">Cette identité est rattachée au portefeuille de la société connectée et copiée dans chaque document émis.</p>
   <div className="bill-fields">
    <label className="bill-field"><span>Logo (PNG, JPG, SVG)</span><input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>2*1024*1024){setMessage('Logo limité à 2 Mo.');return;}const path=`${portfolio}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;const {error}=await supabase.storage.from('pilotage-company-logos').upload(path,f,{upsert:false,contentType:f.type});if(error){setMessage(error.message);return;}const {data:signed,error:signedError}=await supabase.storage.from('pilotage-company-logos').createSignedUrl(path,3600);if(signedError){setMessage(signedError.message);return;}setIdentity(x=>({...x,logo_path:path,logo_url:signed.signedUrl}));}}/></label>
    {identity.logo_url&&<div className="bill-logo"><img src={identity.logo_url} alt="Logo de l’entreprise"/></div>}
    {field('Raison sociale','legal_name')}{field('Nom commercial','trade_name')}{field('Adresse du siège','address')}{field('Code postal','postal_code')}{field('Ville','city')}{field('Téléphone','phone','tel')}{field('E-mail','email','email')}{field('Site Internet','website','url')}{field('SIREN','siren')}{field('SIRET','siret')}{field('TVA intracommunautaire','vat_number')}{field('IBAN','iban')}{field('BIC','bic')}
    {field('Couleur principale','primary_color','color')}{field('Couleur secondaire','secondary_color','color')}
   </div><button className="primary-button" disabled={busy} onClick={saveIdentity}>Enregistrer l’identité</button>
  </section>}
  {tab==='settings'&&<section className="panel bill-settings"><h3>Paramètres de numérotation et de règlement</h3><div className="bill-fields">
   <label className="bill-field"><span>Préfixe devis</span><input value={settings.quote_prefix||'DEV-'} onChange={e=>setSettings(x=>({...x,quote_prefix:e.target.value}))}/></label>
   <label className="bill-field"><span>Préfixe facture</span><input value={settings.numbering_prefix||'FAC-'} onChange={e=>setSettings(x=>({...x,numbering_prefix:e.target.value}))}/></label>
   <label className="bill-field"><span>Prochain numéro devis</span><input type="number" min="1" value={settings.next_quote_number||1} onChange={e=>setSettings(x=>({...x,next_quote_number:Number(e.target.value)}))}/></label>
   <label className="bill-field"><span>Prochain numéro facture</span><input type="number" min="1" value={settings.next_invoice_number||1} onChange={e=>setSettings(x=>({...x,next_invoice_number:Number(e.target.value)}))}/></label>
   <label className="bill-field bill-wide"><span>Conditions de règlement</span><textarea value={settings.default_terms||''} onChange={e=>setSettings(x=>({...x,default_terms:e.target.value}))}/></label>
   <label className="bill-field bill-wide"><span>Mentions légales par défaut</span><textarea value={settings.legal_mentions||''} onChange={e=>setSettings(x=>({...x,legal_mentions:e.target.value}))}/></label>
  </div><button className="primary-button" onClick={saveSettings} disabled={busy}>Enregistrer les paramètres</button></section>}
  {(tab==='quote-editor'||tab==='invoice-editor')&&<div className="bill-workspace">
   <section className="panel bill-editor"><div className="bill-list-head"><h3>Éditeur de facture</h3><button className="text-button" onClick={()=>setTab('invoices')}>← Retour</button></div>
    <label className="bill-field"><span>Client</span><select value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">Sélectionner un client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.raisonSociale||c.nom}</option>)}</select></label>
    <div className="bill-fields"><label className="bill-field"><span>Date d’émission</span><input type="date" value={issueDate} onChange={e=>setIssueDate(e.target.value)}/></label>
    <label className="bill-field"><span>Date d’échéance</span><input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label>
    </div>
    <div className="bill-lines-title"><h4>Prestations</h4><button className="text-button" onClick={()=>setLines(x=>[...x,emptyLine()])}>+ Ajouter une ligne</button></div>
    {lines.map((l,i)=><div className="bill-line" key={i}>
     {docType==='invoice'&&<label className="bill-field"><span>Rubrique / famille</span><input placeholder="Ex. Expertise comptable" value={l.category||''} onChange={e=>setLine(i,'category',e.target.value)}/></label>}
     <label className="bill-field bill-wide"><span>Désignation</span><input value={l.designation} onChange={e=>setLine(i,'designation',e.target.value)}/></label>
     {docType==='invoice'&&<label className="bill-field"><span>Période facturée</span><input placeholder="Ex. Janvier 2026" value={l.period_label||''} onChange={e=>setLine(i,'period_label',e.target.value)}/></label>}
     <label className="bill-field"><span>Type</span><select value={l.periodicity} onChange={e=>setLine(i,'periodicity',e.target.value)}><option value="ponctuelle">Ponctuelle</option><option value="mensuelle">Récurrente mensuelle</option><option value="annuelle">Récurrente annuelle</option></select></label>
     <label className="bill-field"><span>Quantité</span><input type="number" min="0.01" step="0.01" value={l.quantity} onChange={e=>setLine(i,'quantity',e.target.value)}/></label>
     <label className="bill-field"><span>Prix unitaire HT (€)</span><input type="number" min="0" step="0.01" value={l.unit_price_ht} onChange={e=>setLine(i,'unit_price_ht',e.target.value)}/></label>
     <label className="bill-field"><span>Remise (%)</span><input type="number" min="0" max="100" step="0.01" value={l.discount_rate} onChange={e=>setLine(i,'discount_rate',e.target.value)}/></label>
     <label className="bill-field"><span>TVA (%)</span><input type="number" min="0" step="0.01" value={l.vat_rate} onChange={e=>setLine(i,'vat_rate',e.target.value)}/></label>
     <div className="bill-line-total"><b>{money(totals.lines[i]?.total_ht)} HT</b><small>{money(totals.lines[i]?.total_ttc)} TTC</small></div><button className="text-button danger" onClick={()=>setLines(x=>x.filter((_,j)=>j!==i))} disabled={lines.length===1}>Supprimer</button>
    </div>)}
    <label className="bill-field"><span>Conditions de règlement</span><textarea value={terms} onChange={e=>setTerms(e.target.value)}/></label><label className="bill-field"><span>Conditions générales / notes</span><textarea value={notes} onChange={e=>setNotes(e.target.value)}/></label>
    {docType==='invoice'&&<label className="bill-field"><span>Mentions légales de la facture</span><textarea value={legalMentions} onChange={e=>setLegalMentions(e.target.value)}/></label>}
    <div className="bill-actions">{status==='draft'&&<><button className="secondary-button" onClick={()=>persist(false)} disabled={busy}>Enregistrer brouillon</button><button className="primary-button" onClick={()=>persist(true)} disabled={busy}> Émettre la facture</button></>}<button className="secondary-button" onClick={print}>Imprimer / PDF</button></div>
   </section>
   {docType==='invoice'?<section className="bill-paper bill-invoice-paper" id="bill-print">
    <div className="invoice-brand-row">
     <div className="invoice-issuer">
      {identity.logo_url&&<img src={identity.logo_url} alt="Logo de l’entreprise"/>}
      <strong>{identity.legal_name||identity.trade_name||'Votre entreprise'}</strong>
      <span>{identity.address||''}</span>
      <span>{[identity.postal_code,identity.city].filter(Boolean).join(' ')}</span>
      <span>{identity.country||'France'}</span>
     </div>
     <div className="invoice-recipient">
      <strong>{client?.raisonSociale||client?.raison_sociale||client?.nom||'Client'}</strong>
      <span>{firstValue(client?.adresse,client?.address,client?.adresseSiege,client?.head_office)}</span>
      <span>{[firstValue(client?.complementAdresse,client?.address_extra),firstValue(client?.codePostal,client?.postal_code),firstValue(client?.ville,client?.city)].filter(Boolean).join(' ')}</span>
      <span>{firstValue(client?.pays,client?.country,'France')}</span>
     </div>
    </div>
    <div className="invoice-meta-row">
     <div className="invoice-meta-left">
      <span>{identity.city?`À ${identity.city}`:''}</span>
      <span>Date : {dateFr(issueDate)}</span>
      <span>Pièce : {number||'Brouillon'}</span>
      <span>Code Client : {firstValue(client?.codeClient,client?.code_client,client?.code,client?.id)}</span>
     </div>
    </div>
    <h1 className="invoice-title">FACTURE</h1>
    <p className="invoice-intro">Veuillez trouver ci-dessous la facture de nos prestations :</p>
    <table className="invoice-lines-table">
     <thead><tr><th>Désignation</th><th>Période</th><th className="right">Qté</th><th className="right">PU HT</th><th className="right">Total HT</th><th className="right">TVA</th></tr></thead>
     <tbody>{totals.lines.map((l,i)=><React.Fragment key={i}>
      {l.category&&<tr className="invoice-category-row"><td colSpan="6">{l.category}</td></tr>}
      <tr>
       <td>{l.designation||'Prestation'}</td>
       <td>{l.period_label||''}</td>
       <td className="right">{Number(l.quantity||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
       <td className="right">{money(l.unit_price_ht)}</td>
       <td className="right">{money(l.total_ht)}</td>
       <td className="right">{Number(l.vat_rate||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})}%</td>
      </tr>
     </React.Fragment>)}</tbody>
    </table>
    <div className="invoice-bottom-grid">
     <div className="invoice-payment-block">
      <table className="invoice-vat-table"><thead><tr><th>Base HT</th><th>Taux TVA</th><th>Montant TVA</th></tr></thead>
       <tbody>{Object.values(totals.lines.reduce((acc,l)=>{const k=String(Number(l.vat_rate||0));acc[k]??={rate:Number(l.vat_rate||0),base:0,vat:0};acc[k].base+=Number(l.total_ht||0);acc[k].vat+=Number(l.vat_amount||0);return acc;},{})).map(v=><tr key={v.rate}><td>{money(v.base)}</td><td>{v.rate.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})}</td><td>{money(v.vat)}</td></tr>)}</tbody>
      </table>
      <p className="invoice-payment-intro">En votre aimable règlement aux conditions suivantes</p>
      <table className="invoice-payment-table"><thead><tr><th>Date d'échéance</th><th>Règlement</th><th className="right">Montant</th></tr></thead>
       <tbody><tr><td>{dateFr(dueDate)}</td><td>{terms||'À définir'}</td><td className="right">{money(totals.ttc)}</td></tr></tbody>
      </table>
      {notes&&<p className="invoice-payment-note">{notes}</p>}
     </div>
     <div className="invoice-total-box">
      <div><span>Total HT :</span><b>{money(totals.ht)}</b></div>
      <div><span>Total TVA :</span><b>{money(totals.vat)}</b></div>
      <div><span>Total TTC :</span><b>{money(totals.ttc)}</b></div>
      <div className="invoice-net"><strong>Net à payer :</strong><strong>{money(totals.ttc)}</strong></div>
     </div>
    </div>
    <div className="invoice-client-info">
     <strong>Informations client :</strong>
     <span>Siège social : {[firstValue(client?.adresse,client?.address,client?.adresseSiege),firstValue(client?.complementAdresse,client?.address_extra),firstValue(client?.codePostal,client?.postal_code),firstValue(client?.ville,client?.city),firstValue(client?.pays,client?.country,'France')].filter(Boolean).join(' ')||'—'}</span>
     <span>N° TVA : {firstValue(client?.numeroTVA,client?.tva,client?.vat_number,'—')} / SIREN : {firstValue(client?.siren,'—')}</span>
     {firstValue(client?.rum,client?.RUM)&&<span>RUM : {firstValue(client?.rum,client?.RUM)}</span>}
    </div>
    <div className="invoice-legal-mentions">
     <p>{legalMentions||'En cas de retard de paiement, des pénalités de retard calculées conformément à l’article L441-10 du Code de commerce sont exigibles sans qu’un rappel soit nécessaire, ainsi qu’une indemnité forfaitaire pour frais de recouvrement de 40 euros.'}</p>
     <p>Pas d'escompte pour paiement anticipé, passée la date d'échéance.</p>
    </div>
    <footer className="invoice-footer">
     <strong>{identity.legal_name||identity.trade_name||''} · {[identity.address,identity.postal_code,identity.city,identity.country||'France'].filter(Boolean).join(' ')}</strong>
     <span>{identity.legal_form?`${identity.legal_form} · `:''}{identity.capital?`au capital de ${identity.capital} · `:''}R.C.S. · SIRET : {identity.siret||'—'} · APE : {identity.ape||'—'} · TVA N° : {identity.vat_number||'—'}</span>
     <span>Tél : {identity.phone||'—'} · E-mail : {identity.email||'—'} · Web : {identity.website||'—'}</span>
    </footer>
   </section>:<section className="bill-paper" id="bill-print" style={{'--bill-primary':identity.primary_color||'#98aac7','--bill-secondary':identity.secondary_color||'#423e38'}}>
    <header className="bill-paper-head"><div>{identity.logo_url&&<img src={identity.logo_url} alt="Logo"/>}<strong>{identity.legal_name||identity.trade_name||'Votre entreprise'}</strong><small>{[identity.address,[identity.postal_code,identity.city].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</small><small>{[identity.email,identity.phone,identity.website].filter(Boolean).join(' · ')}</small><small>{identity.siren&&`SIREN ${identity.siren}`} {identity.siret&&` · SIRET ${identity.siret}`}</small></div><h1>DEVIS</h1></header>
    <div className="bill-paper-meta"><div><small>DESTINATAIRE</small><b>{client?.raisonSociale||client?.raison_sociale||client?.nom||'Client'}</b><span>{client?.siren?`SIREN ${client.siren}`:''}</span></div><div><small>DOCUMENT</small><b>{number||'BROUILLON'}</b><span>Émis le {dateFr(issueDate)}</span><span>Échéance {dateFr(dueDate)}</span></div></div>
    <p className="bill-paper-intro">Nous vous remercions de votre confiance. Vous trouverez ci-dessous le détail de nos prestations.</p>
    <table><thead><tr><th>Désignation</th><th>Qté</th><th>PU HT</th><th>Remise</th><th>TVA</th><th className="right">Total HT</th></tr></thead><tbody>{totals.lines.map((l,i)=><tr key={i}><td><b>{l.designation||'Prestation'}</b><small>{l.periodicity}</small></td><td>{l.quantity}</td><td>{money(l.unit_price_ht)}</td><td>{l.discount_rate}%</td><td>{l.vat_rate}%</td><td className="right">{money(l.total_ht)}</td></tr>)}</tbody></table>
    <div className="bill-paper-totals"><div><span>Total HT</span><b>{money(totals.ht)}</b><span>TVA</span><b>{money(totals.vat)}</b><strong>Total TTC</strong><strong>{money(totals.ttc)}</strong></div></div>
    <div className="bill-paper-terms"><b>Conditions de règlement</b><p>{terms||'—'}</p>{notes&&<><b>Conditions générales</b><p>{notes}</p></>}</div>
    <div className="bill-signature"><b>Bon pour accord</b><p>Date, nom et signature du client :</p></div>
    <footer>{identity.legal_name||identity.trade_name||''} · {identity.address||''} {identity.postal_code||''} {identity.city||''} · {identity.vat_number||''}</footer>
   </section>}
  </div>}
 </div>
}
