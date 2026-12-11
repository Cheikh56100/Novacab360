import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toLocalDateOnly } from '../strategic/dateOnly';
import { CheckCircle2, Circle, MessageSquare, Search, RefreshCw, History, ClipboardCheck, AlertTriangle, Save, ChevronRight, Users, Clock3, ArrowRight, FileArchive } from 'lucide-react';
import { supabase } from '../supabase';
import { PageHeading, Feedback, Empty, formatDateTime, norm, newId, useNames } from '../missionsShared';
import { REVIEW_CATEGORIES, REVIEW_STATUSES, MONTHS, reviewCategoriesForClient, cellStatus, cellFraction, normalizeProgressAction, reviewGate, reopenCompletedReview, allowedStatusMoves, defaultPeriod, monthInPeriod, canValidate } from './revisionLogic';
import { filterVatRowsByCollaborator, buildVatCollaboratorOptions } from '../vatCollaboratorFilter';
import './revision.css';

const today = () => toLocalDateOnly();
const STATUS = {
  non_valide: { label:'Non validé', tone:'tone-red' }, en_cours:{ label:'En cours', tone:'tone-amber' },
  valide:{ label:'Validé', tone:'tone-green' }, hors_periode:{ label:'Hors période', tone:'tone-grey' },
};
const PAGE = 900;
async function fetchAll(table, select, configure = q => q) {
  let rows = [], from = 0;
  while (true) {
    let q = configure(supabase.from(table).select(select)).range(from, from + PAGE - 1);
    const { data, error } = await q;
    if (error) throw error;
    rows = rows.concat(data || []);
    if (!data || data.length < PAGE) break;
    from += PAGE;
  }
  return rows;
}

export default function RevisionPage({ clients = [], teamMembers = [], member, session }) {
  const userId = session?.user?.id || null;
  const { clientName, memberName } = useNames(clients, teamMembers);
  const [year,setYear] = useState(new Date().getFullYear());
  const [tab,setTab] = useState('avancement');
  const [clientFilter,setClientFilter] = useState('all');
  const [query,setQuery] = useState('');
  const [collabFilter,setCollabFilter] = useState('all');
  const [stateFilter,setStateFilter] = useState('all');
  const [portfolioStatus,setPortfolioStatus] = useState('actif');
  const [reviews,setReviews] = useState([]);
  const [progress,setProgress] = useState([]);
  const [comments,setComments] = useState([]);
  const [events,setEvents] = useState([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [selected,setSelected] = useState(null);
  const [commentOpen,setCommentOpen] = useState('');
  const [commentDraft,setCommentDraft] = useState('');
  const [journalMonth,setJournalMonth] = useState('all');
  const [journalType,setJournalType] = useState('all');
  const [conclusion,setConclusion] = useState('');
  const [busy,setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [r,p,c,e] = await Promise.all([
        fetchAll('accounting_reviews','*',q=>q.order('updated_at',{ascending:false})),
        fetchAll('accounting_review_progress','*',q=>q.eq('annee',year)),
        fetchAll('accounting_review_progress_comments','*',q=>q.eq('annee',year).order('created_at',{ascending:false})),
        fetchAll('accounting_review_events','*',q=>q.order('created_at',{ascending:false})),
      ]);
      setReviews(r); setProgress(p); setComments(c); setEvents(e);
    } catch (e) { setError(`Chargement de la révision impossible : ${e.message}`); }
    finally { setLoading(false); }
  },[year]);
  useEffect(()=>{load();},[load]);

  const portfolioClients = useMemo(()=>clients.slice().sort((a,b)=>String(a.nom||'').localeCompare(String(b.nom||''),'fr')),[clients]);
  const archivedClients = portfolioClients.filter(c=>c.isArchived);
  const nonArchivedClients = portfolioClients.filter(c=>!c.isArchived);
  const transferClients = nonArchivedClients.filter(c=>['en_transfert','en transfert','transfert','transfer','transferring'].includes(String(c.statut_dossier||'').trim().toLowerCase()));
  const inactiveClients = nonArchivedClients.filter(c=>['inactif','suspendu','inactive','suspended'].includes(String(c.statut_dossier||'').trim().toLowerCase()));
  const activeClientsList = nonArchivedClients.filter(c=>!['en_transfert','en transfert','transfert','transfer','transferring','inactif','suspendu','inactive','suspended'].includes(String(c.statut_dossier||'').trim().toLowerCase()));
  const portfolioCards = [{id:'actif',label:'Dossiers actifs',count:activeClientsList.length,icon:Users,tone:'green'},{id:'inactif',label:'Dossiers inactifs',count:inactiveClients.length,icon:Clock3,tone:'amber'},{id:'transfert',label:'Dossiers en transfert',count:transferClients.length,icon:ArrowRight,tone:'blue'},{id:'archive',label:'Dossiers archivés',count:archivedClients.length,icon:FileArchive,tone:'slate'}];
  const statusClients = portfolioStatus==='archive'?archivedClients:portfolioStatus==='inactif'?inactiveClients:portfolioStatus==='transfert'?transferClients:activeClientsList;
  const active = portfolioClients;
  function getRows(clientId,month){return progress.filter(p=>String(p.client_id)===String(clientId)&&Number(p.annee)===year&&Number(p.mois)===month);}
  function findReview(clientId,month){
    const start=`${year}-${String(month).padStart(2,'0')}-01`; const end=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
    return reviews.find(r=>String(r.client_id)===String(clientId)&&r.date_debut<=end&&r.date_fin>=start)||null;
  }
  function isCellInPeriod(client,month){
    const start=`${year}-${String(month).padStart(2,'0')}-01`; const end=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
    const currentMonthStart=`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}-01`; if(start>currentMonthStart)return false;
    const review=findReview(client.id,month);
    if(review) return monthInPeriod(year,month,review);
    const closure=client.date_cloture;
    if(closure){const mmdd=String(closure).slice(5); const base=Number(mmdd.slice(0,2)); const closeYear=month>=base?year+1:year; const close=`${closeYear}-${mmdd}`; const prior=new Date(`${close}T00:00:00Z`); prior.setUTCFullYear(prior.getUTCFullYear()-1); prior.setUTCDate(prior.getUTCDate()+1); return start<=close&&end>=prior.toISOString().slice(0,10);}
    return year===new Date().getFullYear()&&month<=new Date().getMonth()+1;
  }
  const salaryTrackingEnabled=client=>client?.raw_data?.socialManagementEnabled===true || client?.socialManagementEnabled===true;
  const categoriesForClient=client=>reviewCategoriesForClient(salaryTrackingEnabled(client));
  const cellData=(client,month)=>{const inPeriod=isCellInPeriod(client,month);const rows=getRows(client.id,month);const categories=categoriesForClient(client);const normalized=categories.map(cat=>rows.find(r=>r.categorie===cat.id)||{categorie:cat.id,traite:false,controle:false,na:false});return {inPeriod,rows:normalized,categories,status:cellStatus(normalized,inPeriod),fraction:cellFraction(normalized,inPeriod),hasComments:comments.some(c=>String(c.client_id)===String(client.id)&&c.annee===year&&c.mois===month)};};
  const collaboratorRows = useMemo(()=>statusClients.map(c=>({...c,owner:c.collaborateur_id??c.owner,legacy:{collab:c.collab||c.collaborateurAssistant||c.legacy?.collab}})),[statusClients]);
  const collabOptions = useMemo(()=>buildVatCollaboratorOptions(collaboratorRows,teamMembers),[collaboratorRows,teamMembers]);
  const visibleClients = useMemo(()=>{
    let list=filterVatRowsByCollaborator(collaboratorRows,collabFilter,teamMembers);
    const q=norm(query.trim());
    if(q) list=list.filter(c=>norm(clientName(c.id)).includes(q));
    if(stateFilter!=='all') list=list.filter(c=>Array.from({length:12},(_,i)=>cellData(c,i+1).status===stateFilter).some(Boolean));
    return list;
  },[statusClients,collaboratorRows,collabFilter,teamMembers,query,stateFilter,clientName,progress,reviews,year]);
  const currentMonth=new Date().getMonth()+1;
  const currentCounts=useMemo(()=>statusClients.reduce((a,c)=>{const s=cellData(c,currentMonth).status;if(s==='valide')a.valide++;else if(s==='en_cours')a.en_cours++;else if(s==='non_valide')a.non_valide++;return a;},{valide:0,en_cours:0,non_valide:0}),[statusClients,progress,reviews,comments,year]);
  const selectedClient=active.find(c=>String(c.id)===String(selected?.clientId));
  const selectedReview=selected?findReview(selected.clientId,selected.month):null;
  const authorName=id=>teamMembers.find(t=>String(t.id)===String(id))?.nom||'Utilisateur';

  const ensureReview=async client=>{
    let r=findReview(client.id,selected.month); if(r) return r;
    const period=defaultPeriod(client.date_cloture,today());
    const payload={id:newId(),portefeuille_id:client.portefeuille_id||member?.portefeuille_id,client_id:String(client.id),period_label:period.period_label,date_debut:period.date_debut,date_fin:period.date_fin,responsable_id:String(member?.id||''),statut:'a_preparer',cycles:[],created_by:userId};
    const {data,error:e}=await supabase.from('accounting_reviews').insert(payload).select('*').single();
    if(e){
      if(e.code==='23505'){
        const {data:existing,error:lookupError}=await supabase.from('accounting_reviews').select('*').eq('client_id',String(client.id)).eq('date_debut',period.date_debut).eq('date_fin',period.date_fin).maybeSingle();
        if(!lookupError&&existing){setReviews(prev=>[existing,...prev.filter(x=>x.id!==existing.id)]);return existing;}
      }
      throw e;
    }
    setReviews(prev=>[data,...prev.filter(x=>x.id!==data.id)]); return data;
  };
  const log=async(review,description,type,details)=>{
    const {error:e}=await supabase.from('accounting_review_events').insert({id:newId(),review_id:review.id,event_type:type,description,details,created_by:userId});
    if(e) throw e;
  };
  const changeProgress=async(client,month,category,field,checked)=>{
    if(busy)return; setBusy(true); setError('');
    const old=progress.find(p=>String(p.client_id)===String(client.id)&&p.annee===year&&p.mois===month&&p.categorie===category);
    try{
      const review=await ensureReview(client); const base=old||{id:newId(),portefeuille_id:review.portefeuille_id,review_id:review.id,client_id:String(client.id),annee:year,mois:month,categorie:category,traite:false,controle:false,na:false};
      const decision=normalizeProgressAction(base,field,checked,{userId,canValidate:canValidate(member,review)}); if(decision.error) throw new Error(decision.error);
      const optimistic={...base,...decision.patch}; setProgress(prev=>old?prev.map(x=>x.id===old.id?optimistic:x):[...prev,optimistic]);
      const {data,error:e}=await supabase.from('accounting_review_progress').upsert({...base,...decision.patch},{onConflict:'client_id,annee,mois,categorie'}).select('*').single();
      if(e)throw e;
      setProgress(prev=>prev.map(x=>x.id===data.id|| (x.client_id===data.client_id&&x.annee===data.annee&&x.mois===data.mois&&x.categorie===data.categorie)?data:x));
      const label=REVIEW_CATEGORIES.find(x=>x.id===category)?.label||category;
      const action=field==='na'?(checked?'N/A activé':'N/A retiré'):field==='traite'?(checked?'Fait coché':'Fait décoché'):(checked?'Validé':'Validation retirée');
      await log(review,`${clientName(client.id)} · ${MONTHS[month-1]} ${year} · ${label} : ${action}`,'progress_updated',{client_id:client.id,annee:year,mois:month,categorie:category,field,checked});
      if(review.statut==='a_preparer') await updateReview(review,{statut:'en_cours'});
      else if(review.statut==='termine') await updateReview(review,reopenCompletedReview(review,{}));
    }catch(e){setProgress(prev=>old?prev.map(x=>x.id===old.id?old:x):prev.filter(x=>!(String(x.client_id)===String(client.id)&&x.annee===year&&x.mois===month&&x.categorie===category)));setError(`Enregistrement impossible : ${e.message}`);}
    finally{setBusy(false);}
  };
  const updateReview=async(review,patch)=>{
    const {data,error:e}=await supabase.from('accounting_reviews').update({...patch,updated_at:new Date().toISOString()}).eq('id',review.id).select('*').single();
    if(e)throw e; setReviews(prev=>prev.map(x=>x.id===data.id?data:x)); return data;
  };
  const addComment=async(client,month,category)=>{
    if(!commentDraft.trim())return; setBusy(true);
    try{const review=await ensureReview(client);const payload={id:newId(),portefeuille_id:review.portefeuille_id,review_id:review.id,client_id:String(client.id),annee:year,mois:month,categorie:category,texte:commentDraft.trim(),created_by:userId};
      const {data,error:e}=await supabase.from('accounting_review_progress_comments').insert(payload).select('*').single();if(e)throw e;
      setComments(prev=>[data,...prev]);setCommentDraft('');await log(review,`${clientName(client.id)} · ${MONTHS[month-1]} ${year} · ${category} : commentaire ajouté`,'comment_added',{client_id:client.id,annee:year,mois:month,categorie:category});
    }catch(e){setError(`Ajout du commentaire impossible : ${e.message}`);}finally{setBusy(false);}
  };
  const jump=(clientId,month,target='avancement')=>{setSelected({clientId,month});setTab(target);};
  const saveConclusion=async()=>{if(!selectedReview)return;setBusy(true);try{await updateReview(selectedReview,{commentaire:conclusion});await log(selectedReview,`${clientName(selectedReview.client_id)} · Conclusion générale modifiée`,'conclusion_updated',{client_id:selectedReview.client_id,annee:year});setNotice('Conclusion enregistrée.');}catch(e){setError(e.message);}finally{setBusy(false);}};
  const monthsForReview=review=>Array.from({length:12},(_,i)=>i+1).filter(m=>monthInPeriod(year,m,review)).map(m=>({month:m,status:cellData(active.find(c=>String(c.id)===String(review.client_id))||{id:review.client_id},m).status}));
  const selectedMonths=selectedReview?monthsForReview(selectedReview):[];
  const gate=selectedReview?reviewGate({...selectedReview,commentaire:conclusion||selectedReview.commentaire},selectedMonths):{canValidate:false,blockers:['Aucun dossier de révision']};
  const moves=selectedReview?allowedStatusMoves({...selectedReview,commentaire:conclusion||selectedReview.commentaire},selectedMonths,member):[];
  const changeStatus=async (move, reviewArg=selectedReview)=>{if(move.blockers?.length||!reviewArg)return;setBusy(true);try{const patch=move.to==='termine'?{statut:'termine',validated_at:new Date().toISOString(),validated_by:userId}:{statut:move.to,...(move.to==='en_cours'&&reviewArg.statut==='termine'?{validated_at:null,validated_by:null}:{})};const updated=await updateReview(reviewArg,patch);await log(updated,`Statut de la révision : ${REVIEW_STATUSES[move.to]}`,'status_changed',{client_id:updated.client_id,annee:year,statut:move.to});setNotice('Statut mis à jour.');}catch(e){setError(e.message);}finally{setBusy(false);}};

  return <>
    <PageHeading eyebrow="CONTRÔLE DES COMPTES" title="Révision comptable" description="Suivez l’avancement mensuel des travaux, les validations et l’historique des actions." action={<span className="result-count">{statusClients.length} dossier{statusClients.length>1?'s':''}</span>} />
    <Feedback error={error} notice={notice}/>
    <div className="portfolio-status-grid rev-portfolio-status-grid">{portfolioCards.map(card=><button type="button" key={card.id} className={`portfolio-status-card ${portfolioStatus===card.id?'selected':''}`} onClick={()=>{setPortfolioStatus(card.id);setClientFilter('all');setSelected(null);}} aria-pressed={portfolioStatus===card.id}><span className={`portfolio-status-icon ${card.tone}`}><card.icon size={18}/></span><span className="portfolio-status-copy"><strong>{card.label}</strong><small>{portfolioStatus===card.id?'Liste affichée':'Afficher les dossiers'}</small></span><b>{card.count}</b><ChevronRight size={15}/></button>)}</div>
    <section className="panel rev-workspace">
      <div className="planning-toolbar rev-toolbar">
        <div className="rev-global-filters"><label>Année<select value={year} onChange={e=>{setYear(Number(e.target.value));setSelected(null);}}>{Array.from({length:8},(_,i)=>new Date().getFullYear()-4+i).map(y=><option key={y} value={y}>{y}</option>)}</select></label>
          <label>Client<select value={clientFilter} onChange={e=>setClientFilter(e.target.value)}><option value="all">Tous les clients</option>{portfolioClients.map(c=><option key={c.id} value={c.id}>{clientName(c.id)}</option>)}</select></label>
        </div>
        <div className="mi-tabs rev-tabs">{[['avancement','État d’avancement'],['validation','Validation'],['journal','Journal']].map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</div>
      </div>
      {tab==='avancement'&&<>
        <div className="rev-kpis">{[['valide','Validé',currentCounts.valide],['en_cours','En cours',currentCounts.en_cours],['non_valide','Non validé',currentCounts.non_valide]].map(([s,l,v])=><button key={s} className={`rev-kpi ${stateFilter===s?'active':''}`} onClick={()=>setStateFilter(stateFilter===s?'all':s)}><strong>{v}</strong><span>{l}</span></button>)}</div>
        <div className="planning-toolbar rev-filters"><div className="search-box"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un client"/></div>
          <select value={collabFilter} onChange={e=>setCollabFilter(e.target.value)}><option value="all">Tous les collaborateurs</option>{collabOptions.map(c=><option key={c.id} value={c.id}>{c.nom}</option>)}<option value="unassigned">Non affecté</option></select>
          <select value={stateFilter} onChange={e=>setStateFilter(e.target.value)}><option value="all">Tous les états</option><option value="non_valide">Non validé</option><option value="en_cours">En cours</option><option value="valide">Validé</option></select>
          <button className="icon-button" onClick={load} title="Actualiser"><RefreshCw size={15}/></button></div>
        {loading?<div className="attention-empty">Chargement de l’état d’avancement…</div>:<div className="rev-table-scroll"><table className="rev-progress-table"><thead><tr><th>Client</th>{MONTHS.map((m,i)=><th key={m}>{m}</th>)}</tr></thead><tbody>{visibleClients.filter(c=>clientFilter==='all'||String(c.id)===clientFilter).map(c=><tr key={c.id}><th><button className="rev-client-link" onClick={()=>{setClientFilter(String(c.id));setTab('validation');}}>{clientName(c.id)}</button></th>{MONTHS.map((m,i)=>{const d=cellData(c,i+1);const s=STATUS[d.status];return <td key={m}><button disabled={!d.inPeriod} className={`rev-cell ${s.tone}`} onClick={()=>{setSelected({clientId:c.id,month:i+1});setConclusion(findReview(c.id,i+1)?.commentaire||'');}} title={`${s.label} · ${d.fraction}`}><span>{d.fraction}</span>{d.hasComments&&<MessageSquare size={11}/>}</button></td>;})}</tr>)}</tbody><tfoot><tr><th>Total validé</th>{MONTHS.map((m,i)=>{const list=visibleClients.filter(c=>clientFilter==='all'||String(c.id)===clientFilter).map(c=>cellData(c,i+1)).filter(d=>d.inPeriod);return <td key={m}>{list.filter(d=>d.status==='valide').length}/{list.length}</td>;})}</tr></tfoot></table></div>}
        <div className="rev-legend"><span><i className="tone-red"/> Non validé</span><span><i className="tone-amber"/> En cours</span><span><i className="tone-green"/> Validé</span><span><i className="tone-grey"/> Hors période</span></div>
        {selected&&selectedClient&&<div className="rev-drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><aside className="rev-month-detail panel" role="dialog" aria-modal="true" aria-label={`Détail ${clientName(selected.clientId)} ${MONTHS[selected.month-1]} ${year}`}><div className="rev-detail-heading"><div><h3>{clientName(selected.clientId)} · {MONTHS[selected.month-1]} {year}</h3><span className={`mi-badge ${STATUS[cellData(selectedClient,selected.month).status].tone}`}>{STATUS[cellData(selectedClient,selected.month).status].label}</span></div><button className="secondary-button" onClick={()=>setSelected(null)}>Fermer</button></div>
          {REVIEW_CATEGORIES.map(cat=>{const salaryDisabled=cat.id==='salaires'&&!salaryTrackingEnabled(selectedClient);const row=getRows(selected.clientId,selected.month).find(x=>x.categorie===cat.id)||{};const key=`${selected.clientId}:${selected.month}:${cat.id}`;const thread=comments.filter(c=>String(c.client_id)===String(selected.clientId)&&c.annee===year&&c.mois===selected.month&&c.categorie===cat.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));const review=selectedReview;const allowed=review?canValidate(member,review):canValidate(member,{responsable_id:member?.id});return <article className={`rev-category-row ${salaryDisabled?'rev-category-disabled':''}`} key={cat.id}><strong>{cat.label}</strong>{salaryDisabled?<><span className="rev-salary-disabled-note">Suivi des salaires non activé dans Social</span></>:<><label><input type="checkbox" checked={Boolean(row.traite)} disabled={Boolean(row.na)||busy} onChange={e=>changeProgress(selectedClient,selected.month,cat.id,'traite',e.target.checked)}/> Fait</label><label><input type="checkbox" checked={Boolean(row.controle)} disabled={!row.traite||row.na||!allowed||busy} onChange={e=>changeProgress(selectedClient,selected.month,cat.id,'controle',e.target.checked)}/> Validé</label><label><input type="checkbox" checked={Boolean(row.na)} disabled={busy} onChange={e=>changeProgress(selectedClient,selected.month,cat.id,'na',e.target.checked)}/> N/A</label><button className="secondary-button" onClick={()=>setCommentOpen(commentOpen===key?'':key)}><MessageSquare size={13}/> Commentaires ({thread.length})</button><small>{row.traite?`Fait par ${authorName(row.traite_par)} · ${formatDateTime(row.traite_le)}`:'Non traité'}{row.controle?` · Validé par ${authorName(row.controle_par)} · ${formatDateTime(row.controle_le)}`:''}</small>{commentOpen===key&&<div className="rev-comment-thread">{thread.map(c=><p key={c.id}><b>{authorName(c.created_by)} · {formatDateTime(c.created_at)}</b><br/>{c.texte}</p>)}<textarea value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Ajouter un commentaire" rows="2"/><button className="primary-button" disabled={busy||!commentDraft.trim()} onClick={()=>addComment(selectedClient,selected.month,cat.id)}><Save size={13}/> Ajouter</button></div>}</>}</article>;})}
          <div className="rev-detail-links"><button className="secondary-button" onClick={()=>{setSelected(null);setTab('validation');setClientFilter(String(selected.clientId));}}>Voir la validation</button><button className="secondary-button" onClick={()=>{setSelected(null);setTab('journal');setClientFilter(String(selected.clientId));}}>Voir le journal</button></div>
        </aside></div>}
      </>}
      {tab==='validation'&&<div className="rev-validation-view"><div className="rev-validation-select"><label>Client<select value={clientFilter} onChange={e=>{setClientFilter(e.target.value);const r=reviews.find(x=>String(x.client_id)===e.target.value&&x.date_debut.slice(0,4)<=String(year)&&x.date_fin.slice(0,4)>=String(year));setConclusion(r?.commentaire||'');}}><option value="all">Sélectionner un client</option>{portfolioClients.map(c=><option key={c.id} value={c.id}>{clientName(c.id)}</option>)}</select></label></div>
        {clientFilter==='all'?<Empty icon={ClipboardCheck} title="Sélectionnez un client" text="La validation est présentée par client et par exercice."/>:(()=>{const c=active.find(x=>String(x.id)===clientFilter);const r=reviews.filter(x=>String(x.client_id)===clientFilter&&x.date_debut.slice(0,4)<=String(year)&&x.date_fin.slice(0,4)>=String(year)).sort((a,b)=>b.date_fin.localeCompare(a.date_fin))[0];if(!c)return null;if(!r)return <p>Aucun dossier de révision créé pour ce client. Il sera créé à la première action de suivi.</p>;const ms=monthsForReview(r);const g=reviewGate(r,ms);const status=REVIEW_STATUSES[r.statut]||r.statut;return <><h3>{clientName(c.id)} · {r.period_label}</h3><p className="rev-validation-summary">Mois validés : {ms.filter(x=>x.status==='valide').length}/{ms.length} · {status}</p><ul className="rev-pending-months">{ms.filter(x=>x.status!=='valide').map(x=><li key={x.month}><button onClick={()=>jump(c.id,x.month)}>{MONTHS[x.month-1]} — {STATUS[x.status].label}</button></li>)}</ul><label className="review-general-note">Conclusion générale<textarea rows="4" value={conclusion||r.commentaire||''} onChange={e=>setConclusion(e.target.value)} placeholder="Conclusion générale de la révision"/></label><div className="rev-gate-state">{g.canValidate?'Vous pouvez valider ce dossier':`À compléter : ${g.blockers.join(' · ')}`}</div><div className="vault-editor-actions"><button className="secondary-button" disabled={busy||conclusion===r.commentaire} onClick={saveConclusion}><Save size={14}/> Enregistrer la conclusion</button>{allowedStatusMoves({...r,commentaire:conclusion||r.commentaire},ms,member).map(m=><button key={m.to} className="primary-button" disabled={busy||Boolean(m.blockers?.length)} title={m.blockers?.join(' · ')} onClick={()=>{setConclusion(conclusion||r.commentaire||'');changeStatus(m,r);}}>{m.label}</button>)}</div></>;})()}
      </div>}
      {tab==='journal'&&<div className="rev-journal-view"><div className="rev-journal-filters"><label>Client<select value={clientFilter} onChange={e=>setClientFilter(e.target.value)}><option value="all">Tous les clients</option>{portfolioClients.map(c=><option key={c.id} value={c.id}>{clientName(c.id)}</option>)}</select></label><label>Mois<select value={journalMonth} onChange={e=>setJournalMonth(e.target.value)}><option value="all">Tous les mois</option>{MONTHS.map((m,i)=><option key={m} value={String(i+1)}>{m}</option>)}</select></label><label>Type<select value={journalType} onChange={e=>setJournalType(e.target.value)}><option value="all">Tous les événements</option><option value="progress_updated">Avancement</option><option value="comment_added">Commentaires</option><option value="status_changed">Statut</option><option value="conclusion_updated">Conclusion</option></select></label></div>
        {loading?<p>Chargement du journal…</p>:events.filter(ev=>(clientFilter==='all'||String(ev.details?.client_id||'')===clientFilter)&&(journalMonth==='all'||String(ev.details?.mois||'')===journalMonth)&&(journalType==='all'||ev.event_type===journalType)).map(ev=><article className="rev-event" key={ev.id}><strong>{ev.description}</strong><span>{formatDateTime(ev.created_at)} · {authorName(ev.created_by)}</span>{ev.details?.client_id&&ev.details?.mois&&<button className="text-button" onClick={()=>jump(ev.details.client_id,ev.details.mois)}>Voir la case <ChevronRight size={13}/></button>}</article>)}
      </div>}
    </section>
  </>;
}
