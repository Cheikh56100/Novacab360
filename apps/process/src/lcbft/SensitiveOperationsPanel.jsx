import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Activity, AlertTriangle, CheckCircle2, History, Plus, Save, X } from 'lucide-react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';

const TYPES = [
  ['amount','Montant inhabituel'],['frequency','Fréquence ou répétition inhabituelle'],
  ['complexity','Montage complexe ou sans justification apparente'],['profile','Incohérence avec le profil du client'],
  ['third_party','Intervention d’un tiers'],['geography','Dimension géographique inhabituelle'],
  ['cash','Opération en espèces'],['other','Autre événement atypique']
];
const STATUSES = [['open','À analyser'],['in_review','En cours d’analyse'],['awaiting_info','En attente d’informations'],['closed','Analyse clôturée']];
const CONCLUSIONS = [['pending','À déterminer'],['explained','Opération expliquée'],['additional_checks','Vérifications complémentaires'],['internal_escalation','Transmission au référent interne']];
const EMPTY = {event_date:toLocalDateOnly(),operation_type:'other',reference:'',amount:'',currency:'EUR',description:'',detection_source:'',analysis:'',conclusion:'pending',status:'open',assigned_to:'',follow_up_date:'',document_id:''};
const date = v => v ? new Date(`${v.slice(0,10)}T12:00:00`).toLocaleDateString('fr-FR') : '—';

export default function SensitiveOperationsPanel({caseRow,client,session,onBack}) {
  const [rows,setRows]=useState([]),[docs,setDocs]=useState([]),[history,setHistory]=useState([]),[form,setForm]=useState(EMPTY),[editing,setEditing]=useState('');
  const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[showHistory,setShowHistory]=useState(false),[showForm,setShowForm]=useState(false);
  const portfolioId=String(caseRow.portefeuille_id||'');
  async function load(){
    setLoading(true);setError('');
    try{
      const [ops,files,h]=await Promise.all([
        supabase.from('lcbft_sensitive_operations').select('*').eq('case_id',caseRow.id).order('event_date',{ascending:false}),
        supabase.from('pilotage_client_documents').select('id,name,document_type,added_at').eq('portefeuille_id',portfolioId).eq('client_id',String(client.id)).order('added_at',{ascending:false}),
        supabase.from('lcbft_sensitive_operation_history').select('*').eq('case_id',caseRow.id).order('changed_at',{ascending:false}).limit(100)
      ]);
      for(const r of [ops,files,h])if(r.error)throw r.error;
      setRows(ops.data||[]);setDocs(files.data||[]);setHistory(h.data||[]);
    }catch(e){setError(e.message||'Chargement des opérations sensibles impossible.');}finally{setLoading(false);}
  }
  useEffect(()=>{load();},[caseRow.id]);
  const stats=useMemo(()=>({total:rows.length,active:rows.filter(r=>r.status!=='closed').length,followup:rows.filter(r=>r.status!=='closed'&&r.follow_up_date&&r.follow_up_date<toLocalDateOnly()).length}),[rows]);
  function edit(row){setEditing(row.id);setForm({...EMPTY,...row,amount:row.amount??'',document_id:row.document_id||'',follow_up_date:row.follow_up_date||''});setShowForm(true);setNotice('');}
  function startNew(){setEditing('');setForm({...EMPTY,event_date:toLocalDateOnly()});setShowForm(true);setNotice('');}
  function reset(){setEditing('');setForm({...EMPTY,event_date:toLocalDateOnly()});setShowForm(false);}
  async function save(e){
    e.preventDefault();if(!form.description.trim())return;
    setSaving(true);setError('');setNotice('');
    try{
      const payload={...form,case_id:caseRow.id,portefeuille_id:portfolioId,client_id:String(client.id),amount:form.amount===''?null:Number(form.amount),document_id:form.document_id||null,updated_by_user_id:session.user.id,updated_at:new Date().toISOString()};
      const result=editing
        ? await supabase.from('lcbft_sensitive_operations').update(payload).eq('id',editing).select().single()
        : await supabase.from('lcbft_sensitive_operations').insert({...payload,created_by_user_id:session.user.id}).select().single();
      if(result.error)throw result.error;
      setNotice(editing?'Analyse mise à jour et historisée.':'Événement enregistré et historisé.');reset();await load();
    }catch(e){setError(e.message||'Enregistrement impossible.');}finally{setSaving(false);}
  }
  return <div className="so-panel">
    <div className="so-hero"><div className="so-hero-copy"><span className="so-eyebrow">ANALYSE FACTUELLE · LCB-FT</span><h3><Activity size={20}/> Opérations sensibles</h3><p>{client.nom} · consigner les événements atypiques, documenter les vérifications et organiser leur suivi.</p></div><div className="so-hero-actions"><button className="secondary-button" onClick={onBack}><ArrowLeft size={14}/> Retour au dossier</button><button className="primary-button" onClick={startNew}><Plus size={15}/> Nouvel événement</button></div></div>
    <div className="so-notice"><AlertTriangle size={17}/><p>Un événement atypique constitue un point d’analyse, pas une conclusion automatique. Les faits, vérifications et suites sont appréciés par le professionnel compétent. <strong>Ne consignez ici aucune information relative à une éventuelle déclaration de soupçon ni à son existence.</strong></p></div>
    {error&&<div className="lcbft-error" role="alert">{error}</div>}{notice&&<div className="lcbft-success" role="status"><CheckCircle2 size={15}/>{notice}</div>}
    {loading?<p>Chargement des événements…</p>:<>
      <div className="so-stats"><div><span>Événements recensés</span><strong>{stats.total}</strong></div><div><span>Analyses non clôturées</span><strong>{stats.active}</strong></div><div className={stats.followup?'is-late':''}><span>Suivis échus</span><strong>{stats.followup}</strong></div></div>
      {showForm&&<form className="so-form" onSubmit={save}>
        <div className="dl-form-head"><h4>{editing?'Modifier l’analyse':'Enregistrer un événement atypique'}</h4>{editing&&<button type="button" className="secondary-button" onClick={reset}><X size={14}/> Annuler</button>}</div>
        <div className="ck-grid">
          <label className="ck-field"><span>Date de l’événement *</span><input type="date" required value={form.event_date} onChange={e=>setForm(x=>({...x,event_date:e.target.value}))}/></label>
          <label className="ck-field"><span>Nature de l’atypisme *</span><select value={form.operation_type} onChange={e=>setForm(x=>({...x,operation_type:e.target.value}))}>{TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="ck-field"><span>Référence interne de l’opération</span><input maxLength="120" value={form.reference} onChange={e=>setForm(x=>({...x,reference:e.target.value}))} placeholder="Référence de pièce ou d’écriture"/></label>
          <label className="ck-field"><span>Montant (facultatif)</span><input type="number" min="0" step="0.01" value={form.amount} onChange={e=>setForm(x=>({...x,amount:e.target.value}))} placeholder="0,00"/></label>
          <label className="ck-field"><span>Devise</span><input maxLength="3" value={form.currency} onChange={e=>setForm(x=>({...x,currency:e.target.value.toUpperCase()}))}/></label>
          <label className="ck-field"><span>Origine du repérage</span><input maxLength="160" value={form.detection_source} onChange={e=>setForm(x=>({...x,detection_source:e.target.value}))} placeholder="Ex. revue comptable, échange client…"/></label>
          <label className="ck-field ck-wide"><span>Faits observés et contexte *</span><textarea required rows="3" maxLength="5000" value={form.description} onChange={e=>setForm(x=>({...x,description:e.target.value}))} placeholder="Décrire des faits précis, datés et vérifiables, sans qualification hâtive…"/></label>
          <label className="ck-field ck-wide"><span>Analyse et vérifications réalisées</span><textarea rows="3" maxLength="5000" value={form.analysis} onChange={e=>setForm(x=>({...x,analysis:e.target.value}))} placeholder="Éléments examinés, cohérence avec l’activité connue, explications recueillies et sources consultées…"/></label>
          <label className="ck-field"><span>Conclusion de l’analyse</span><select value={form.conclusion} onChange={e=>setForm(x=>({...x,conclusion:e.target.value}))}>{CONCLUSIONS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="ck-field"><span>Statut</span><select value={form.status} onChange={e=>setForm(x=>({...x,status:e.target.value}))}>{STATUSES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="ck-field"><span>Responsable du suivi</span><input maxLength="160" value={form.assigned_to} onChange={e=>setForm(x=>({...x,assigned_to:e.target.value}))} placeholder="Nom du collaborateur"/></label>
          <label className="ck-field"><span>Prochaine échéance</span><input type="date" value={form.follow_up_date} onChange={e=>setForm(x=>({...x,follow_up_date:e.target.value}))}/></label>
          <label className="ck-field ck-wide"><span>Justificatif associé</span><select value={form.document_id} onChange={e=>setForm(x=>({...x,document_id:e.target.value}))}><option value="">Aucun document lié</option>{docs.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        </div>
        <div className="dl-form-actions"><small>Les créations et modifications sont journalisées. N’inscrivez aucune donnée relative à une déclaration de soupçon.</small><button className="primary-button" type="submit" disabled={saving||!form.description.trim()}><Save size={15}/>{saving?'Enregistrement…':editing?'Enregistrer les modifications':'Enregistrer l’événement'}</button></div>
      </form>}
      <section className="so-list"><div className="dl-list-head"><div><span className="so-eyebrow">REGISTRE DES ÉVÉNEMENTS</span><h4>Événements et analyses</h4><p>Suivi factuel, sans qualification automatique ni score de suspicion.</p></div><span className="dl-count">{rows.length} élément(s)</span></div>
        {!rows.length?<div className="empty-state"><Activity size={24}/><strong>Aucun événement enregistré</strong><span>Les événements atypiques relevés pourront être consignés et analysés ici.</span></div>:rows.map(row=><article className={`so-item ${row.status!=='closed'&&row.follow_up_date&&row.follow_up_date<toLocalDateOnly()?'is-overdue':''}`} key={row.id}>
          <div className="so-item-main"><div className="dl-item-title"><strong>{date(row.event_date)} · {TYPES.find(x=>x[0]===row.operation_type)?.[1]||'Autre'}</strong><span className={`so-status ${row.status}`}>{STATUSES.find(x=>x[0]===row.status)?.[1]||row.status}</span></div>
            {row.description&&<p>{row.description}</p>}{row.reference&&<small>Référence : {row.reference}</small>}{row.detection_source&&<small>Repérage : {row.detection_source}</small>}{row.amount!==null&&row.amount!==undefined&&<small>Montant : {Number(row.amount).toLocaleString('fr-FR',{minimumFractionDigits:2})} {row.currency||'EUR'}</small>}
            {row.analysis&&<div className="so-analysis"><strong>Analyse</strong><p>{row.analysis}</p></div>}
            <small>Conclusion : {CONCLUSIONS.find(x=>x[0]===row.conclusion)?.[1]||row.conclusion}{row.assigned_to?` · Responsable : ${row.assigned_to}`:''}{row.follow_up_date?` · Suivi : ${date(row.follow_up_date)}`:''}</small>
            {row.document_id&&<small>Justificatif : {docs.find(d=>d.id===row.document_id)?.name||'Document lié'}</small>}
          </div><button className="secondary-button" onClick={()=>edit(row)}>Modifier</button>
        </article>)}
      </section>
      <section className="so-history"><div className="dl-list-head"><div><h4><History size={16}/> Historique des analyses</h4><p>Journal des créations et modifications, état complet à chaque étape.</p></div><button className="secondary-button" onClick={()=>setShowHistory(x=>!x)}>{showHistory?'Masquer':'Consulter'}</button></div>
        {showHistory&&(history.length?<div className="ck-history">{history.map(h=><div key={h.id}><History size={14}/><span><strong>{h.action==='created'?'Événement enregistré':'Analyse modifiée'} · {h.snapshot?.reference||h.snapshot?.operation_type||'Événement'}</strong><small>{new Date(h.changed_at).toLocaleString('fr-FR')} · {h.changed_by_user_id===session.user.id?'Vous':'Membre du cabinet'} · {STATUSES.find(x=>x[0]===h.snapshot?.status)?.[1]||h.snapshot?.status}</small></span></div>)}</div>:<p>Aucun événement historisé.</p>)}
      </section>
    </>}
  </div>;
}
