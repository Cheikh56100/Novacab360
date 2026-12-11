import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, CircleAlert, ClipboardCheck, FileCheck2, History, Plus, Save, X } from 'lucide-react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';

const CATEGORIES = [
  ['identification','Identification et vérification'],['beneficial_owners','Bénéficiaires effectifs'],['activity','Activité et relation d’affaires'],
  ['funds_origin','Origine des fonds'],['documents','Pièces justificatives'],['ongoing_review','Suivi de la relation'],['other','Autre']
];
const STATUSES = [['planned','À réaliser'],['in_progress','En cours'],['completed','Réalisée'],['not_applicable','Non applicable']];
const PRIORITIES = [['low','Basse'],['normal','Normale'],['high','Haute']];
const DOCUMENT_STATUSES = [['not_required','Non requise'],['expected','Attendue'],['received','Reçue'],['verified','Contrôlée et validée'],['rejected','À régulariser']];
const EMPTY = {title:'',category:'identification',description:'',status:'planned',priority:'normal',assigned_to:'',due_date:'',document_id:'',document_status:'not_required',evidence_note:''};
const date = value => value ? new Date(`${value.slice(0,10)}T12:00:00`).toLocaleDateString('fr-FR') : '—';

export default function DiligencesPanel({caseRow,client,session,onBack}) {
  const [rows,setRows]=useState([]),[docs,setDocs]=useState([]),[history,setHistory]=useState([]),[form,setForm]=useState(EMPTY),[editing,setEditing]=useState('');
  const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[showHistory,setShowHistory]=useState(false),[showForm,setShowForm]=useState(false);
  const portfolioId=String(caseRow.portefeuille_id||'');
  async function load(){
    setLoading(true);setError('');
    try{
      const [d,files,h]=await Promise.all([
        supabase.from('lcbft_diligences').select('*').eq('case_id',caseRow.id).order('created_at',{ascending:false}),
        supabase.from('pilotage_client_documents').select('id,name,document_type,added_at').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('added_at',{ascending:false}),
        supabase.from('lcbft_diligence_history').select('*').eq('case_id',caseRow.id).order('changed_at',{ascending:false}).limit(100)
      ]);
      for(const r of [d,files,h])if(r.error)throw r.error;
      setRows(d.data||[]);setDocs(files.data||[]);setHistory(h.data||[]);
    }catch(e){setError(e.message||'Chargement des diligences impossible.');}finally{setLoading(false);}
  }
  useEffect(()=>{load();},[caseRow.id]);
  const stats=useMemo(()=>({total:rows.length,done:rows.filter(x=>['completed','not_applicable'].includes(x.status)).length,late:rows.filter(x=>x.status!=='completed'&&x.status!=='not_applicable'&&x.due_date&&x.due_date<toLocalDateOnly()).length,documentsExpected:rows.filter(x=>['expected','rejected'].includes(x.document_status)).length}),[rows]);
  function edit(row){setEditing(row.id);setForm({...EMPTY,...row,document_id:row.document_id||'',due_date:row.due_date||''});setShowForm(true);setNotice('');}
  function startNew(){setEditing('');setForm(EMPTY);setShowForm(true);setNotice('');}
  function reset(){setEditing('');setForm(EMPTY);setShowForm(false);}
  async function save(e){
    e.preventDefault();if(!form.title.trim())return;
    setSaving(true);setError('');setNotice('');
    try{
      if(['received','verified'].includes(form.document_status)&&!form.document_id){setError('Associez le justificatif reçu avant de le déclarer reçu ou contrôlé.');setSaving(false);return;}
      const payload={...form,case_id:caseRow.id,portefeuille_id:portfolioId,client_id:String(client.id),document_id:form.document_id||null,completed_at:form.status==='completed'?(editing?(rows.find(x=>x.id===editing)?.completed_at||new Date().toISOString()):new Date().toISOString()):null,updated_by_user_id:session.user.id,updated_at:new Date().toISOString()};
      let result;
      if(editing) result=await supabase.from('lcbft_diligences').update(payload).eq('id',editing).select().single();
      else result=await supabase.from('lcbft_diligences').insert({...payload,created_by_user_id:session.user.id}).select().single();
      if(result.error)throw result.error;
      setNotice(editing?'Diligence mise à jour et historisée.':'Diligence créée et historisée.');reset();await load();
    }catch(e){setError(e.message||'Enregistrement impossible.');}finally{setSaving(false);}
  }
  const overdue=row=>row.status!=='completed'&&row.status!=='not_applicable'&&row.due_date&&row.due_date<toLocalDateOnly();
  return <div className="dl-panel">
    <div className="dl-hero"><div className="dl-hero-copy"><span className="dl-eyebrow">SUIVI OPÉRATIONNEL · LCB-FT</span><h3><ClipboardCheck size={20}/> Diligences</h3><p>{client.nom} · planifier les contrôles, suivre leur réalisation et centraliser les preuves.</p></div><div className="dl-hero-actions"><button className="secondary-button" onClick={onBack}><ArrowLeft size={14}/> Retour au dossier</button><button className="primary-button" onClick={startNew}><Plus size={15}/> Nouvelle diligence</button></div></div>
    {error&&<div className="lcbft-error" role="alert"><CircleAlert size={15}/>{error}</div>}{notice&&<div className="lcbft-success" role="status"><CheckCircle2 size={15}/>{notice}</div>}
    {loading?<p>Chargement des diligences…</p>:<>
      <div className="dl-stats dl-stats-four"><div><span>Diligences</span><strong>{stats.total}</strong></div><div><span>Terminées / non applicables</span><strong>{stats.done}</strong></div><div className={stats.documentsExpected?'is-late':''}><span>Pièces attendues / à régulariser</span><strong>{stats.documentsExpected}</strong></div><div className={stats.late?'is-late':''}><span>Échéances dépassées</span><strong>{stats.late}</strong></div></div>
      {stats.late>0&&<div className="lcbft-error"><CircleAlert size={15}/>{stats.late} diligence(s) ont dépassé leur échéance. Une revue par le responsable est nécessaire.</div>}
      {showForm&&<form className="dl-form" onSubmit={save}>
        <div className="dl-form-head"><h4>{editing?'Modifier la diligence':'Créer une diligence'}</h4>{editing&&<button type="button" className="secondary-button" onClick={reset}><X size={14}/> Annuler</button>}</div>
        <div className="ck-grid">
          <label className="ck-field ck-wide"><span>Contrôle / diligence à réaliser *</span><input required maxLength="180" value={form.title} onChange={e=>setForm(x=>({...x,title:e.target.value}))} placeholder="Ex. Vérifier l’identité du représentant légal"/></label>
          <label className="ck-field"><span>Catégorie</span><select value={form.category} onChange={e=>setForm(x=>({...x,category:e.target.value}))}>{CATEGORIES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="ck-field"><span>Statut</span><select value={form.status} onChange={e=>setForm(x=>({...x,status:e.target.value}))}>{STATUSES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="ck-field"><span>Priorité</span><select value={form.priority} onChange={e=>setForm(x=>({...x,priority:e.target.value}))}>{PRIORITIES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="ck-field"><span>Responsable</span><input value={form.assigned_to} onChange={e=>setForm(x=>({...x,assigned_to:e.target.value}))} placeholder="Nom du collaborateur"/></label>
          <label className="ck-field"><span>Échéance</span><input type="date" value={form.due_date} onChange={e=>setForm(x=>({...x,due_date:e.target.value}))}/></label>
          <label className="ck-field ck-wide"><span>Description / consignes</span><textarea rows="2" value={form.description} onChange={e=>setForm(x=>({...x,description:e.target.value}))} placeholder="Préciser le contrôle attendu et les éléments à examiner…"/></label>
          <label className="ck-field"><span>Statut de la pièce</span><select value={form.document_status} onChange={e=>setForm(x=>({...x,document_status:e.target.value}))}>{DOCUMENT_STATUSES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="ck-field"><span>Justificatif associé {['received','verified'].includes(form.document_status)?'*':''}</span><select value={form.document_id} required={['received','verified'].includes(form.document_status)} onChange={e=>setForm(x=>({...x,document_id:e.target.value}))}><option value="">Aucun document lié</option>{docs.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
          <label className="ck-field"><span>Référence / résultat du contrôle</span><textarea rows="2" value={form.evidence_note} onChange={e=>setForm(x=>({...x,evidence_note:e.target.value}))} placeholder="Source consultée, résultat, référence du justificatif…"/></label>
        </div>
        <div className="dl-form-actions"><small>Chaque création et modification est conservée dans l’historique du dossier.</small><button className="primary-button" type="submit" disabled={saving||!form.title.trim()}><Save size={15}/>{saving?'Enregistrement…':editing?'Enregistrer les modifications':'Ajouter la diligence'}</button></div>
      </form>}
      <section className="dl-list"><div className="dl-list-head"><div><span className="dl-eyebrow">PLAN D’ACTION</span><h4>Plan de diligences</h4><p>Les contrôles définis pour ce dossier et leur état d’avancement.</p></div><span className="dl-count">{rows.length} élément(s)</span></div>
        {!rows.length?<div className="empty-state"><FileCheck2 size={24}/><strong>Aucune diligence enregistrée</strong><span>Créez le premier contrôle à effectuer pour ce dossier.</span></div>:rows.map(row=><article className={`dl-item ${overdue(row)?'is-overdue':''}`} key={row.id}>
          <div className="dl-item-main"><div className="dl-item-title"><strong>{row.title}</strong><span className={`dl-status ${row.status}`}>{STATUSES.find(x=>x[0]===row.status)?.[1]||row.status}</span>{row.priority==='high'&&<span className="dl-priority">Priorité haute</span>}</div>
            <p>{CATEGORIES.find(x=>x[0]===row.category)?.[1]||'Autre'}{row.assigned_to?` · Responsable : ${row.assigned_to}`:''}{row.due_date?` · Échéance : ${date(row.due_date)}`:''}</p>
            {row.description&&<p>{row.description}</p>}{row.evidence_note&&<div className="dl-evidence"><CheckCircle2 size={14}/>{row.evidence_note}</div>}
            {row.document_status&&row.document_status!=='not_required'&&<small className={`dl-doc-status ${row.document_status}`}>Pièce : {DOCUMENT_STATUSES.find(x=>x[0]===row.document_status)?.[1]||row.document_status}</small>}
            {row.document_id&&<small className="dl-doc-ref">Justificatif : {docs.find(d=>d.id===row.document_id)?.name||'Document lié'}{row.document_status==='verified'&&row.document_checked_at?` · contrôlé le ${new Date(row.document_checked_at).toLocaleDateString('fr-FR')}`:''}</small>}
            {overdue(row)&&<small className="dl-overdue-label">Échéance dépassée</small>}
          </div><button className="secondary-button" onClick={()=>edit(row)}>Modifier</button>
        </article>)}
      </section>
      <section className="dl-history"><div className="dl-list-head"><div><h4><History size={16}/> Historique des diligences</h4><p>Journal des créations et modifications, avec état complet enregistré.</p></div><button className="secondary-button" onClick={()=>setShowHistory(x=>!x)}>{showHistory?'Masquer':'Consulter'}</button></div>
        {showHistory&&(history.length?<div className="ck-history">{history.map(h=><div key={h.id}><History size={14}/><span><strong>{h.action==='created'?'Diligence créée':'Diligence modifiée'} · {h.snapshot?.title||'Diligence'}</strong><small>{new Date(h.changed_at).toLocaleString('fr-FR')} · {h.changed_by_user_id===session.user.id?'Vous':'Membre du cabinet'} · Statut : {STATUSES.find(x=>x[0]===h.snapshot?.status)?.[1]||h.snapshot?.status}</small></span></div>)}</div>:<p>Aucun événement historisé.</p>)}
      </section>
    </>}
  </div>;
}
