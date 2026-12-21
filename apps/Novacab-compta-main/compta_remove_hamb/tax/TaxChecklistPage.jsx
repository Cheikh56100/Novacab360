import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardCheck, Plus, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { supabase } from '../src/supabase';
import './tax-checklists.css';

const TEMPLATES = {
  is: [
    ['dossier_fiscal','Rassembler la balance générale et les états comptables'],
    ['reintegrations','Identifier et contrôler les réintégrations fiscales'],
    ['deductions','Identifier et contrôler les déductions fiscales'],
    ['resultat','Déterminer le résultat fiscal et vérifier les déficits reportables'],
    ['credits','Contrôler les crédits et réductions d’impôt applicables'],
    ['liasse','Préparer la liasse fiscale (2065 et tableaux annexes)'],
    ['controle','Effectuer la revue et la validation de la déclaration'],
    ['teletransmission','Télétransmettre la déclaration et archiver l’accusé'],
    ['solde','Vérifier le solde d’IS et le paiement correspondant'],
    ['acompte_1','Acompte IS n° 1 : calcul, validation et paiement'],
    ['acompte_2','Acompte IS n° 2 : calcul, validation et paiement'],
    ['acompte_3','Acompte IS n° 3 : calcul, validation et paiement'],
    ['acompte_4','Acompte IS n° 4 : calcul, validation et paiement'],
  ],
  ir: [
    ['regime','Vérifier le régime fiscal et les personnes concernées'],
    ['revenus','Collecter et contrôler les éléments de revenus imposables'],
    ['charges','Contrôler les charges, réductions et crédits applicables'],
    ['acomptes','Vérifier les acomptes et prélèvements déjà effectués'],
    ['declaration','Préparer la déclaration de revenus / 2042-C-PRO selon la situation'],
    ['controle','Faire relire et valider les éléments déclarés'],
    ['depot','Transmettre la déclaration et archiver l’accusé'],
    ['solde','Contrôler le solde ou le remboursement éventuel'],
  ],
  cfe: [
    ['etablissement','Vérifier les établissements et leur situation au 1er janvier'],
    ['creation','Vérifier si une déclaration initiale 1447-C-SD est nécessaire'],
    ['modification','Vérifier si une déclaration modificative 1447-M-SD est nécessaire'],
    ['exoneration','Contrôler les exonérations et dispositifs applicables'],
    ['base','Vérifier la base minimum et les éléments de calcul'],
    ['avis','Récupérer et contrôler l’avis de CFE'],
    ['paiement','Vérifier l’échéance et le paiement'],
    ['archivage','Archiver l’avis et la preuve de paiement'],
  ],
  cvae: [
    ['eligibilite','Vérifier le seuil de chiffre d’affaires et l’assujettissement'],
    ['valeur_ajoutee','Calculer et contrôler la valeur ajoutée'],
    ['effectif','Vérifier les effectifs et éléments de répartition'],
    ['declaration','Préparer la déclaration 1330-CVAE si elle est requise'],
    ['acompte','Vérifier les acomptes éventuels (1329-AC)'],
    ['solde','Préparer et contrôler la liquidation (1329-DEF) si applicable'],
    ['depot','Transmettre les déclarations et archiver les accusés'],
    ['paiement','Vérifier le paiement ou l’absence de solde'],
  ],
  autres: [
    ['identifier','Identifier la déclaration et vérifier si l’entreprise est concernée'],
    ['collecter','Collecter les pièces et données nécessaires'],
    ['preparer','Préparer la déclaration'],
    ['controler','Faire contrôler et valider la déclaration'],
    ['depot','Transmettre la déclaration et archiver l’accusé'],
    ['paiement','Vérifier le paiement, le cas échéant'],
  ],
};
const CATEGORIES=[['is','Impôt sur les sociétés (IS)'],['ir','Impôt sur le revenu (IR)'],['cfe','CFE'],['cvae','CVAE'],['autres','Autres déclarations']];
const STATUS=[['a_faire','À faire'],['en_cours','En cours'],['termine','Terminé']];
const norm=v=>String(v||'').trim().toLowerCase();
export default function TaxChecklistPage({clients=[],teamMembers=[],member,session,existingPage}){
 const [category,setCategory]=useState('is'),[clientId,setClientId]=useState(''),[year,setYear]=useState(new Date().getFullYear());
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(false),[saving,setSaving]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [customLabel,setCustomLabel]=useState('');
 const activeClients=useMemo(()=>clients.filter(c=>!c.isArchived),[clients]);
 const selectedClient=activeClients.find(c=>String(c.id)===String(clientId));
 const portfolioId=member?.portefeuille_id||member?.portefeuilleId;
 const userId=session?.user?.id;
 const load=useCallback(async()=>{
   if(!portfolioId||!clientId){setRows([]);return;}
   setLoading(true);setError('');
   const {data,error:e}=await supabase.from('tax_checklist_items').select('*').eq('portefeuille_id',String(portfolioId)).eq('client_id',String(clientId)).eq('exercise',Number(year)).eq('category',category).order('created_at');
   if(e){setError(/tax_checklist_items|does not exist|schema cache/i.test(e.message||'')?'La migration fiscale 20261127_novacab_compta_prospects_and_tax_checklists.sql doit être appliquée dans Supabase.':e.message);setRows([]);}
   else setRows(data||[]);
   setLoading(false);
 },[portfolioId,clientId,year,category]);
 useEffect(()=>{load();},[load]);
 const template=category==='autres'?[]:TEMPLATES[category]||[];
 const ensureTasks=async()=>{
   if(!selectedClient||!portfolioId||!userId)return;
   setSaving('init');setError('');setNotice('');
   const current=new Set(rows.map(r=>r.item_key));
   const missing=template.filter(([key])=>!current.has(key)).map(([key,label])=>({portefeuille_id:String(portfolioId),client_id:String(clientId),exercise:Number(year),category,item_key:key,label,applicable:true,status:'a_faire',updated_by:userId}));
   if(!missing.length){setNotice('La checklist est déjà initialisée.');setSaving('');return;}
   const {error:e}=await supabase.from('tax_checklist_items').upsert(missing,{onConflict:'portefeuille_id,client_id,exercise,category,item_key'});
   if(e)setError(e.message);else{setNotice(`${missing.length} tâche(s) ajoutée(s) à la checklist.`);await load();}
   setSaving('');
 };
 const update=async(row,patch)=>{
   setSaving(row.item_key);setError('');setNotice('');
   const payload={...patch,updated_by:userId,updated_at:new Date().toISOString()};
   const {data,error:e}=await supabase.from('tax_checklist_items').update(payload).eq('id',row.id).select('*').single();
   if(e)setError(e.message);else{setRows(old=>old.map(x=>x.id===row.id?data:x));setNotice('Checklist mise à jour.');}
   setSaving('');
 };
 const addCustom=async()=>{
   const label=customLabel.trim();if(!label||!selectedClient||!portfolioId||!userId)return;
   const key=`custom_${crypto.randomUUID()}`;setSaving(key);setError('');
   const {data,error:e}=await supabase.from('tax_checklist_items').insert({portefeuille_id:String(portfolioId),client_id:String(clientId),exercise:Number(year),category,item_key:key,label,applicable:true,status:'a_faire',updated_by:userId}).select('*').single();
   if(e)setError(e.message);else{setRows(old=>[...old,data]);setCustomLabel('');setNotice('Déclaration ajoutée.');}
   setSaving('');
 };
 const summary={done:rows.filter(r=>r.applicable&&r.status==='termine').length,active:rows.filter(r=>r.applicable).length,na:rows.filter(r=>!r.applicable).length};
 if(category==='tva')return existingPage;
 return <div className="tax-checklists-page">
  <header className="tax-checklists-header"><div><span className="eyebrow">PILOTAGE FISCAL · CHECKLISTS PAR DOSSIER</span><h1>TVA & Fiscalité</h1><p>Suivez les travaux déclaratifs, leur applicabilité et leur avancement par client et par exercice.</p></div><button className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={14}/> Actualiser</button></header>
  <nav className="tax-checklist-tabs">{[['tva','TVA & déclarations'],...CATEGORIES].map(([id,label])=><button key={id} className={category===id?'active':''} onClick={()=>setCategory(id)}>{label}</button>)}</nav>
  {error&&<div className="tax-checklist-alert error"><AlertCircle size={15}/>{error}</div>}{notice&&<div className="tax-checklist-alert success"><CheckCircle2 size={15}/>{notice}</div>}
  <section className="tax-checklist-toolbar panel"><label>Client / dossier<select value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">Sélectionner un client</option>{activeClients.map(c=><option key={c.id} value={c.id}>{c.nom}</option>)}</select></label><label>Exercice<select value={year} onChange={e=>setYear(Number(e.target.value))}>{Array.from({length:7},(_,i)=>new Date().getFullYear()-3+i).map(y=><option key={y}>{y}</option>)}</select></label><div className="tax-checklist-summary"><strong>{summary.done}/{summary.active}</strong><span>tâches terminées</span><small>{summary.na} non applicable(s)</small></div></section>
  {!clientId?<section className="panel tax-checklist-empty"><ClipboardCheck size={28}/><strong>Sélectionnez un client</strong><span>La checklist fiscale de ce dossier apparaîtra ici.</span></section>:<section className="panel tax-checklist-board">
   <div className="tax-checklist-board-head"><div><span className="eyebrow">{CATEGORIES.find(x=>x[0]===category)?.[1]}</span><h2>{selectedClient?.nom} · {year}</h2><p>Les obligations non applicables peuvent être marquées « Non concerné » sans générer d’alerte de retard.</p></div>{template.length>0&&<button className="primary-button" onClick={ensureTasks} disabled={saving==='init'||loading}><Plus size={14}/>{saving==='init'?'Initialisation…':'Initialiser la checklist'}</button>}</div>
   {loading?<div className="tax-checklist-empty">Chargement…</div>:rows.length===0?<div className="tax-checklist-empty"><ClipboardCheck size={26}/><strong>Aucune tâche enregistrée</strong><span>{category==='autres'?'Ajoutez une déclaration spécifique à ce dossier.':'Initialisez la checklist pour créer les tâches de cette déclaration.'}</span></div>:<div className="tax-checklist-table-wrap"><table><thead><tr><th>Travail / formalité</th><th>Applicabilité</th><th>Avancement</th><th>Échéance</th><th>Responsable</th><th>Commentaire</th></tr></thead><tbody>{rows.map(row=><tr key={row.id} className={!row.applicable?'is-na':''}><td><strong>{row.label}</strong></td><td><select value={row.applicable?'oui':'non'} disabled={saving===row.item_key} onChange={e=>update(row,{applicable:e.target.value==='oui',status:e.target.value==='non'?'termine':(row.status==='termine'?'a_faire':row.status)})}><option value="oui">Concerné</option><option value="non">Non concerné</option></select></td><td><select value={row.status} disabled={!row.applicable||saving===row.item_key} onChange={e=>update(row,{status:e.target.value})}>{STATUS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></td><td><input type="date" value={row.due_date||''} onChange={e=>update(row,{due_date:e.target.value||null})}/></td><td><select value={row.responsable_id||''} onChange={e=>update(row,{responsable_id:e.target.value||null})}><option value="">Non affecté</option>{teamMembers.map(t=><option key={t.id} value={t.id}>{t.nom}</option>)}</select></td><td><input value={row.commentaire||''} placeholder="Note…" onChange={e=>setRows(old=>old.map(x=>x.id===row.id?{...x,commentaire:e.target.value}:x))} onBlur={e=>update(row,{commentaire:e.target.value})}/></td></tr>)}</tbody></table></div>}
   {category==='autres'&&<div className="tax-checklist-add"><input value={customLabel} onChange={e=>setCustomLabel(e.target.value)} placeholder="Nom de la déclaration ou formalité à ajouter…"/><button className="primary-button" onClick={addCustom} disabled={!customLabel.trim()||!!saving}><Plus size={14}/> Ajouter</button></div>}
   {category==='is'&&<p className="tax-checklist-note"><ShieldCheck size={14}/> Les quatre acomptes IS sont prévus dans la checklist. Marquez ceux qui ne concernent pas le dossier comme « Non concerné ».</p>}
  </section>}
 </div>;
}
