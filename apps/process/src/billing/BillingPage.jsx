import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';
import { calculateCommercialTotals } from './calculations';
import './billing.css';

const money = n => new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(n||0));
const iso = () => toLocalDateOnly();
const emptyLine = () => ({designation:'',periodicity:'ponctuelle',quantity:'1',unit_price_ht:'',discount_rate:'0',vat_rate:'20'});
const calc = calculateCommercialTotals;
const blankIdentity={logo_path:'',legal_name:'',trade_name:'',address:'',postal_code:'',city:'',phone:'',email:'',website:'',siren:'',siret:'',vat_number:'',iban:'',bic:'',primary_color:'#77BDE8',secondary_color:'#173B63'};
export default function BillingPage({workspace,session}) {
 const portfolio=workspace?.member?.portefeuilleId, clients=workspace?.clients||[];
 const [tab,setTab]=useState('quotes'),[identity,setIdentity]=useState(blankIdentity),[settings,setSettings]=useState({numbering_prefix:'FAC-',quote_prefix:'DEV-',next_invoice_number:1,next_quote_number:1,default_terms:'Paiement à 30 jours.',legal_mentions:'En cas de retard de paiement, des pénalités de retard et une indemnité forfaitaire de 40 € pour frais de recouvrement sont exigibles.'});
 const [quotes,setQuotes]=useState([]),[invoices,setInvoices]=useState([]),[prospects,setProspects]=useState([]),[prospectId,setProspectId]=useState(''),[clientId,setClientId]=useState(''),[docId,setDocId]=useState(null),[docType,setDocType]=useState('quote');
 const [number,setNumber]=useState(''),[issueDate,setIssueDate]=useState(iso()),[dueDate,setDueDate]=useState(''),[validUntil,setValidUntil]=useState(''),[reference,setReference]=useState(''),[terms,setTerms]=useState('Paiement à 30 jours.'),[notes,setNotes]=useState(''),[legalMentions,setLegalMentions]=useState(''),[lines,setLines]=useState([emptyLine()]);
 const [status,setStatus]=useState('draft'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const totals=useMemo(()=>calc(lines),[lines]), prospect=prospects.find(p=>String(p.id)===String(prospectId)), client=clients.find(c=>String(c.id)===String(clientId));
 const fmtNumber=(prefix,n)=>`${prefix}${new Date().getFullYear()}-${String(n).padStart(4,'0')}`;
 async function load(){
  if(!supabase||!portfolio)return;
  setBusy(true);setMessage('');
  try{
   const [a,b,c,d]=await Promise.all([
    supabase.from('pilotage_company_identity').select('*').eq('portefeuille_id',portfolio).maybeSingle(),
    supabase.from('pilotage_billing_settings').select('*').eq('portefeuille_id',portfolio).maybeSingle(),
    supabase.from('pilotage_quotes').select('*').eq('portefeuille_id',portfolio).order('created_at',{ascending:false}),
    supabase.from('ldm_prospects').select('id,company_name,contact_name,email,phone,activity,legal_form,quote_snapshot,notes,status,converted_client_id').eq('portefeuille_id',portfolio).order('updated_at',{ascending:false})
   ]);
   if(a.error)throw a.error;if(b.error)throw b.error;if(c.error)throw c.error;if(d.error)throw d.error;
   let ident={...blankIdentity,...(a.data||{})};
   if(ident.logo_path){const signed=await supabase.storage.from('pilotage-company-logos').createSignedUrl(ident.logo_path,3600);if(!signed.error)ident.logo_url=signed.data.signedUrl;}
   setIdentity(ident);setSettings(s=>({...s,...(b.data||{})}));setQuotes(c.data||[]);setProspects(d.data||[]);
   const inv=await supabase.from('pilotage_invoices').select('*').eq('portefeuille_id',portfolio).order('created_at',{ascending:false});
   if(inv.error)throw inv.error;setInvoices(inv.data||[]);
  }catch(e){setMessage(`${e.message||'Chargement impossible'} — vérifiez que les migrations de facturation sont appliquées.`)}finally{setBusy(false)}
 }
 useEffect(()=>{load()},[portfolio]);
 const start=async(type,row=null)=>{
  setDocType(type);setDocId(row?.id||null);setTab(type==='quote'?'quote-editor':'invoice-editor');
  const snap=row?.client_snapshot||{};setClientId(row?.client_id||'');setProspectId(row?.client_id?.startsWith('prospect:')?row.client_id.slice(9):'');
  if(row?.company_snapshot){const old={...blankIdentity,...row.company_snapshot};if(old.logo_path){const signed=await supabase.storage.from('pilotage-company-logos').createSignedUrl(old.logo_path,3600);old.logo_url=signed.data?.signedUrl||'';}setIdentity(old);}
  setNumber(row?.document_number||row?.invoice_number||'');setIssueDate(row?.issue_date||iso());setDueDate(row?.due_date||'');
  setValidUntil(row?.valid_until||'');setReference(row?.source_quote_id||'');setTerms(row?.payment_terms||settings.default_terms||'');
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
  const customerSource=docType==='quote'&&prospect?prospect:client;
  if(!portfolio||!clientId||!customerSource){setMessage(docType==='quote'?'Sélectionnez un prospect ou un client du portefeuille courant.':'Sélectionnez un client du portefeuille courant.');return}
  if(issue){
   if(!identity.legal_name.trim()||!identity.address.trim()||!identity.postal_code.trim()||!identity.city.trim()||!identity.siren.trim()||!identity.siret.trim()){
    setMessage('Avant émission, complétez la raison sociale, l’adresse, le code postal, la ville, le SIREN et le SIRET dans Identité de l’entreprise.');return;
   }
   if(docType==='invoice'&&(!dueDate||dueDate<issueDate||!legalMentions.trim())){setMessage('Pour émettre la facture, indiquez une échéance égale ou postérieure à la date d’émission et les mentions légales.');return;}
   if(docType==='quote'&&(!validUntil||validUntil<issueDate)){setMessage('Pour émettre le devis, indiquez une date de validité égale ou postérieure à la date d’émission.');return;}
  }
  if(!totals.lines.length||totals.lines.some(l=>!l.designation.trim()||Number(l.quantity)<=0)){setMessage('Chaque ligne doit avoir une désignation et une quantité positive.');return}
  setBusy(true);setMessage('');
  try{
   const issuer={...identity,logo_url:null};const customer=prospect&&docType==='quote'?{id:prospect.id,name:prospect.company_name,contact:prospect.contact_name||'',email:prospect.email||'',phone:prospect.phone||'',activity:prospect.activity||'',legal_form:prospect.legal_form||''}:{id:client.id,name:client.raisonSociale||client.nom,siren:client.siren||'',siret:client.siret||''};
   const table=docType==='quote'?'pilotage_quotes':'pilotage_invoices';
   let savedId=docId;
   const payload={portefeuille_id:portfolio,client_id:String(clientId),created_by:session?.user?.id,client_snapshot:customer,company_snapshot:issuer,lines:totals.lines,totals:{ht:totals.ht,vat:totals.vat,ttc:totals.ttc},issue_date:issueDate,due_date:docType==='invoice'?dueDate:null,valid_until:docType==='quote'?validUntil:null,payment_terms:terms,notes,legal_mentions:legalMentions,source_quote_id:docType==='invoice'&&reference?reference:null,status:issue?'issued':'draft'};
   if(docType==='quote')payload.quote_number=number||null;else payload.invoice_number=number||null;
   if(savedId){const {error}=await supabase.from(table).update(payload).eq('id',savedId).eq('portefeuille_id',portfolio);if(error)throw error;}
   else {const {data,error}=await supabase.from(table).insert(payload).select('id').single();if(error)throw error;savedId=data.id;setDocId(savedId);}
   setMessage(issue?'Document marqué comme émis.':'Brouillon enregistré.');await load();setIdentity({...blankIdentity,...issuer,logo_url:identity.logo_url||''});
   if(issue&&savedId){const col=docType==='quote'?'quote_number':'invoice_number';const {data,error}=await supabase.from(table).select(col).eq('id',savedId).eq('portefeuille_id',portfolio).single();if(!error)setNumber(data?.[col]||'');}
  }catch(e){setMessage(e.message||'Enregistrement impossible.')}finally{setBusy(false)}
 };
 const print=()=>window.print();
 const setLine=(i,k,v)=>setLines(ls=>ls.map((l,j)=>j===i?{...l,[k]:v}:l));
 const field=(label,key,type='text')=><label className="bill-field"><span>{label}</span><input type={type} value={identity[key]??''} onChange={e=>setIdentity(x=>({...x,[key]:e.target.value}))}/></label>;
 const editor=docType==='quote'?'quote':'invoice';
 return <div className="page-content bill-page">
  <div className="page-heading"><div><div className="eyebrow">GESTION COMMERCIALE</div><h1>Devis & facturation</h1><p>Documents commerciaux, identité de l’entreprise et suivi des émissions.</p></div><button className="secondary-button" onClick={load} disabled={busy}>Actualiser</button></div>
  <div className="bill-tabs">{[['quotes','Devis'],['invoices','Factures'],['identity','Identité de l’entreprise'],['settings','Paramètres']].map(([k,v])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{v}</button>)}</div>
  {message&&<div className="bridge-error" role="status">{message}</div>}
  {['quotes','invoices'].includes(tab)&&<section className="panel bill-list"><div className="bill-list-head"><div><h3>{tab==='quotes'?'Devis':'Factures'}</h3><p className="muted">Documents du portefeuille connecté uniquement.</p></div><button className="primary-button" onClick={()=>start(tab==='quotes'?'quote':'invoice')}>+ Nouveau {tab==='quotes'?'devis':'document'}</button></div>
   {(tab==='quotes'?quotes:invoices).length===0?<p className="muted">Aucun document enregistré pour le moment.</p>:<div className="table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Date</th><th>Montant TTC</th><th>Statut</th><th></th></tr></thead><tbody>{(tab==='quotes'?quotes:invoices).map(r=><tr key={r.id}><td>{r.quote_number||r.invoice_number||'Brouillon'}</td><td>{r.client_snapshot?.name||'Client'}</td><td>{r.issue_date||'—'}</td><td>{money(r.totals?.ttc)}</td><td>{tab==='invoices'?<select className="bill-status-select" value={r.status} onChange={async e=>{const {error}=await supabase.from('pilotage_invoices').update({status:e.target.value}).eq('id',r.id).eq('portefeuille_id',portfolio);if(error)setMessage(error.message);else await load();}}>{[['draft','Brouillon'],['issued','Émise'],['sent','Envoyée'],['partially_paid','Partiellement payée'],['paid','Payée'],['overdue','En retard'],['cancelled','Annulée']].map(([v,l])=><option value={v} key={v}>{l}</option>)}</select>:<span className="bill-status">{r.status}</span>}</td><td><button className="text-button" onClick={()=>start(tab==='quotes'?'quote':'invoice',r)}>Ouvrir</button></td></tr>)}</tbody></table></div>}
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
   <section className="panel bill-editor"><div className="bill-list-head"><h3>{docType==='quote'?'Éditeur de devis':'Éditeur de facture'}</h3><button className="text-button" onClick={()=>setTab(docType==='quote'?'quotes':'invoices')}>← Retour</button></div>
    <label className="bill-field"><span>{docType==='quote'?'Prospect / client':'Client'}</span><select value={docType==='quote'&&prospectId?`prospect:${prospectId}`:clientId} onChange={e=>{const v=e.target.value;if(v.startsWith('prospect:')){const pid=v.slice(9),p=prospects.find(x=>String(x.id)===pid);setProspectId(pid);setClientId(v);if(p?.quote_snapshot?.lines?.length){setLines(p.quote_snapshot.lines.map(x=>({...emptyLine(),designation:x.label||x.name||'',periodicity:x.periodicity==='monthly'?'mensuelle':(x.periodicity==='annual'?'annuelle':'ponctuelle'),quantity:String(x.quantity||1),unit_price_ht:String(x.unitPrice??x.unit_price_ht??x.total??0),discount_rate:'0',vat_rate:String(settings.vat_rate??20)})));}setNotes(p?.notes||'');}else{setProspectId('');setClientId(v);}}}><option value="">Sélectionner…</option>{docType==='quote'&&prospects.map(p=><option key={`p-${p.id}`} value={`prospect:${p.id}`}>{p.company_name} · prospect</option>)}{clients.map(c=><option key={c.id} value={c.id}>{c.raisonSociale||c.nom}</option>)}</select></label>
    <div className="bill-fields"><label className="bill-field"><span>Date d’émission</span><input type="date" value={issueDate} onChange={e=>setIssueDate(e.target.value)}/></label>
    {docType==='quote'?<label className="bill-field"><span>Valable jusqu’au</span><input type="date" value={validUntil} onChange={e=>setValidUntil(e.target.value)}/></label>:<label className="bill-field"><span>Date d’échéance</span><input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label>}
    {docType==='invoice'&&<label className="bill-field bill-wide"><span>Devis d’origine</span><select value={reference} onChange={e=>{const q=quotes.find(x=>x.id===e.target.value);setReference(e.target.value);if(q){if(clients.some(c=>String(c.id)===String(q.client_id)))setClientId(q.client_id);setLines((q.lines||[]).map(x=>({...emptyLine(),designation:x.designation||x.label||'',periodicity:x.periodicity==='monthly'?'mensuelle':(x.periodicity==='annual'?'annuelle':'ponctuelle'),quantity:String(x.quantity||1),unit_price_ht:String(x.unit_price_ht??x.unitPrice??0),discount_rate:String(x.discount_rate||0),vat_rate:String(x.vat_rate??20)})));setTerms(q.payment_terms||terms);setNotes(q.notes||'');}}}><option value="">Sans devis d’origine</option>{quotes.map(q=><option key={q.id} value={q.id}>{q.quote_number||'Devis brouillon'} · {q.client_snapshot?.name||'Client'}</option>)}</select></label>}
    </div>
    <div className="bill-lines-title"><h4>Prestations</h4><button className="text-button" onClick={()=>setLines(x=>[...x,emptyLine()])}>+ Ajouter une ligne</button></div>
    {lines.map((l,i)=><div className="bill-line" key={i}><label className="bill-field bill-wide"><span>Désignation</span><input value={l.designation} onChange={e=>setLine(i,'designation',e.target.value)}/></label>
     <label className="bill-field"><span>Type</span><select value={l.periodicity} onChange={e=>setLine(i,'periodicity',e.target.value)}><option value="ponctuelle">Ponctuelle</option><option value="mensuelle">Récurrente mensuelle</option><option value="annuelle">Récurrente annuelle</option></select></label>
     <label className="bill-field"><span>Quantité</span><input type="number" min="0.01" step="0.01" value={l.quantity} onChange={e=>setLine(i,'quantity',e.target.value)}/></label>
     <label className="bill-field"><span>Prix unitaire HT (€)</span><input type="number" min="0" step="0.01" value={l.unit_price_ht} onChange={e=>setLine(i,'unit_price_ht',e.target.value)}/></label>
     <label className="bill-field"><span>Remise (%)</span><input type="number" min="0" max="100" step="0.01" value={l.discount_rate} onChange={e=>setLine(i,'discount_rate',e.target.value)}/></label>
     <label className="bill-field"><span>TVA (%)</span><input type="number" min="0" step="0.01" value={l.vat_rate} onChange={e=>setLine(i,'vat_rate',e.target.value)}/></label>
     <div className="bill-line-total"><b>{money(totals.lines[i]?.total_ht)} HT</b><small>{money(totals.lines[i]?.total_ttc)} TTC</small></div><button className="text-button danger" onClick={()=>setLines(x=>x.filter((_,j)=>j!==i))} disabled={lines.length===1}>Supprimer</button>
    </div>)}
    <label className="bill-field"><span>Conditions de règlement</span><textarea value={terms} onChange={e=>setTerms(e.target.value)}/></label><label className="bill-field"><span>Conditions générales / notes</span><textarea value={notes} onChange={e=>setNotes(e.target.value)}/></label>
    {docType==='invoice'&&<label className="bill-field"><span>Mentions légales de la facture</span><textarea value={legalMentions} onChange={e=>setLegalMentions(e.target.value)}/></label>}
    <div className="bill-actions">{status==='draft'&&<><button className="secondary-button" onClick={()=>persist(false)} disabled={busy}>Enregistrer brouillon</button><button className="primary-button" onClick={()=>persist(true)} disabled={busy}> {docType==='quote'?'Émettre le devis':'Émettre la facture'}</button></>}<button className="secondary-button" onClick={print}>Imprimer / PDF</button></div>
   </section>
   <section className="bill-paper" id="bill-print" style={{'--bill-primary':identity.primary_color||'#77BDE8','--bill-secondary':identity.secondary_color||'#173B63'}}>
    <header className="bill-paper-head"><div>{identity.logo_url&&<img src={identity.logo_url} alt="Logo"/>}<strong>{identity.legal_name||identity.trade_name||'Votre entreprise'}</strong><small>{[identity.address,[identity.postal_code,identity.city].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</small><small>{[identity.email,identity.phone,identity.website].filter(Boolean).join(' · ')}</small><small>{identity.siren&&`SIREN ${identity.siren}`} {identity.siret&&` · SIRET ${identity.siret}`}</small></div><h1>{docType==='quote'?'DEVIS':'FACTURE'}</h1></header>
    <div className="bill-paper-meta"><div><small>DESTINATAIRE</small><b>{prospect&&docType==='quote'?prospect.company_name:(client?.raisonSociale||client?.nom||'Client / prospect')}</b><span>{prospect&&docType==='quote'?(prospect.contact_name||prospect.email||''):(client?.siren?`SIREN ${client.siren}`:'')}</span></div><div><small>DOCUMENT</small><b>{number||'BROUILLON'}</b><span>Émis le {issueDate}</span><span>{docType==='quote'?`Valable jusqu’au ${validUntil||'—'}`:`Échéance ${dueDate||'—'}`}</span></div></div>
    <p className="bill-paper-intro">Nous vous remercions de votre confiance. Vous trouverez ci-dessous le détail de nos prestations.</p>
    <table><thead><tr><th>Désignation</th><th>Qté</th><th>PU HT</th><th>Remise</th><th>TVA</th><th className="right">Total HT</th></tr></thead><tbody>{totals.lines.map((l,i)=><tr key={i}><td><b>{l.designation||'Prestation'}</b><small>{l.periodicity}</small></td><td>{l.quantity}</td><td>{money(l.unit_price_ht)}</td><td>{l.discount_rate}%</td><td>{l.vat_rate}%</td><td className="right">{money(l.total_ht)}</td></tr>)}</tbody></table>
    <div className="bill-paper-totals"><div><span>Total HT</span><b>{money(totals.ht)}</b><span>TVA</span><b>{money(totals.vat)}</b><strong>Total TTC</strong><strong>{money(totals.ttc)}</strong></div></div>
    <div className="bill-paper-terms"><b>Conditions de règlement</b><p>{terms||'—'}</p>{notes&&<><b>Conditions générales</b><p>{notes}</p></>}</div>
    {docType==='invoice'&&<div className="bill-bank"><b>Coordonnées bancaires</b><p>IBAN : {identity.iban||'À renseigner'} · BIC : {identity.bic||'À renseigner'}</p><p>{legalMentions||'—'}</p></div>}
    {docType==='quote'&&<div className="bill-signature"><b>Bon pour accord</b><p>Date, nom et signature du client :</p></div>}
    <footer>{identity.legal_name||identity.trade_name||''} · {identity.address||''} {identity.postal_code||''} {identity.city||''} · {identity.vat_number||''}</footer>
   </section>
  </div>}
 </div>
}
