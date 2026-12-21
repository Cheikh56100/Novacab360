import React, {useEffect,useState} from 'react';
import {AlertTriangle,Archive,CalendarDays,CheckCircle2,ChevronRight,History,ListChecks,Pencil,Plus,Search,ShieldCheck,X} from 'lucide-react';
import {supabase} from './supabase';
import {fetchSharedTasks,saveSharedTask,updateSharedTaskStatus,archiveSharedTask} from './sharedTasksRepository';

function PlanningStat({icon:Icon,label,value,detail,color,selected,onClick}){return <button type="button" className={`stat-card stat-card-clickable planning-stat-button ${selected?'is-selected':''}`} aria-pressed={selected} onClick={onClick}><span className={`stat-icon ${color}`}><Icon size={19}/></span><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-delta neutral"><span className="delta-dot"/>{detail}</span><span className="planning-stat-hint">Cliquer pour afficher</span></button>;}
function formatDate(value){if(!value)return '—';const d=new Date(`${String(value).slice(0,10)}T12:00:00`);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('fr-FR').format(d);}

function PlanningPage({clients,member,session}){
 const [teamMembers,setTeamMembers]=useState([]);
 useEffect(()=>{let alive=true;const loadTeam=async()=>{if(!member?.portefeuilleId){setTeamMembers([]);return;}const {data,error}=await supabase.from('team').select('id,nom,statut,portefeuille_id').eq('portefeuille_id',String(member.portefeuilleId)).order('nom');if(alive){if(error)setError(`Annuaire des collaborateurs indisponible : ${error.message}`);else setTeamMembers((data||[]).filter(x=>String(x.statut||'actif').toLowerCase()==='actif'));}};loadTeam();return()=>{alive=false;};},[member?.portefeuilleId]);
 const localDate=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const today=()=>localDate(new Date());
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [historyTaskId,setHistoryTaskId]=useState(''),[taskHistory,setTaskHistory]=useState([]),[historyLoading,setHistoryLoading]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [view,setView]=useState('liste'),[month,setMonth]=useState(()=>new Date());
 const [query,setQuery]=useState(''),[statusFilter,setStatusFilter]=useState('all'),[assigneeFilter,setAssigneeFilter]=useState('all'),[statFilter,setStatFilter]=useState('active');
 const emptyDraft=()=>({id:null,nom:'',categorie:'Production',client_id:'',responsable_id:member?.id||'',statut:'a_faire',priorite:'normale',date_echeance:today(),heure_debut:'',duree_minutes:'',commentaire:'',element_attendu:'',recurrence:'',recurrence_fin:''});
 const [draft,setDraft]=useState(emptyDraft),[showForm,setShowForm]=useState(false);
 const clientName=id=>clients.find(c=>String(c.id)===String(id))?.nom||'Tâche transversale';
 const memberName=id=>teamMembers.find(t=>String(t.id)===String(id))?.nom||'Non affectée';
 const load=async()=>{
  if(!supabase){setError('Connexion Supabase indisponible.');setLoading(false);return;}
  if(!member?.portefeuilleId){setRows([]);setError('Aucun portefeuille Novacab associé à cette session. Vérifiez le rattachement du compte au cabinet.');setLoading(false);return;}
  setLoading(true);setError('');
  try{setRows(await fetchSharedTasks(member.portefeuilleId));}
  catch(e){setError(`Chargement du planning partagé impossible : ${e.message}`);}
  finally{setLoading(false);}
 };
 useEffect(()=>{load();},[member?.portefeuilleId]);
 const activeRows=rows.filter(r=>!r.date_archivage);
 const pending=activeRows.filter(r=>!['termine','annulee'].includes(r.statut));
 const overdue=pending.filter(r=>r.date_echeance&&r.date_echeance<today());
 const dueSoon=pending.filter(r=>r.date_echeance&&r.date_echeance>=today()&&r.date_echeance<=localDate(new Date(new Date().setDate(new Date().getDate()+7))));
 const visible=activeRows.filter(r=>{
  const q=query.trim().toLocaleLowerCase('fr');
  const matches=!q||[r.nom,r.categorie,r.commentaire,clientName(r.client_id),memberName(r.responsable_id||r.assignee_id)].some(v=>String(v||'').toLocaleLowerCase('fr').includes(q));
  const matchesStat=statFilter==='active'?pending.includes(r):statFilter==='overdue'?overdue.includes(r):statFilter==='soon'?dueSoon.includes(r):statFilter==='done'?r.statut==='termine':true;
  return matches&&matchesStat&&(statusFilter==='all'||r.statut===statusFilter)&&(assigneeFilter==='all'||String(r.responsable_id||r.assignee_id||'')===assigneeFilter);
 }).sort((a,b)=>String(a.date_echeance||'9999').localeCompare(String(b.date_echeance||'9999')));
 const monthStart=new Date(month.getFullYear(),month.getMonth(),1);
 const offset=(monthStart.getDay()+6)%7;
 const daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 const calendarCells=[...Array(offset).fill(null),...Array.from({length:daysInMonth},(_,i)=>i+1)];
 while(calendarCells.length%7)calendarCells.push(null);
 const dateKey=day=>`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
 const monthRows=day=>visible.filter(r=>r.date_echeance===dateKey(day));
 const openNew=()=>{setDraft(emptyDraft());setError('');setNotice('');setShowForm(true);};
 const openEdit=row=>{setDraft({id:row.id,nom:row.nom||'',categorie:row.categorie||'Production',client_id:row.client_id||'',responsable_id:row.responsable_id||row.assignee_id||member?.id||'',statut:row.statut||'a_faire',priorite:row.priorite||'normale',date_echeance:row.date_echeance||'',heure_debut:row.heure_debut||'',duree_minutes:row.duree_minutes??'',commentaire:row.commentaire||'',element_attendu:row.element_attendu||'',recurrence:row.recurrence||'',recurrence_fin:row.recurrence_fin||''});setError('');setNotice('');setShowForm(true);};
 const save=async e=>{
  e.preventDefault();if(!supabase)return;
  if(!member?.portefeuilleId){setError('Aucun portefeuille Novacab associé à cette session.');return;}
  if(!draft.client_id&&!draft.responsable_id){setError('Pour une tâche transversale, veuillez désigner un collaborateur responsable.');return;}
  if(!draft.nom.trim()){setError('Indiquez l’intitulé de la tâche.');return;}
  setSaving(true);setError('');setNotice('');
  try{
   const saved=await saveSharedTask({draft,portefeuilleId:member.portefeuilleId,actorId:session?.user?.id||null,sortOrder:rows.length});
   setRows(prev=>draft.id?prev.map(r=>r.id===draft.id?saved:r):[saved,...prev]);
   setShowForm(false);setNotice(draft.id?'Tâche mise à jour et partagée.':'Tâche créée et partagée avec Novacab Compta.');
  }catch(e){
   if(e.taskSaved){await load();setNotice(e.message);}
   else setError(`Enregistrement de la tâche impossible : ${e.message}`);
  }finally{setSaving(false);}
 };
 const setStatus=async(row,status)=>{
  try{const updated=await updateSharedTaskStatus(row,status,session?.user?.id||null);setRows(prev=>prev.map(r=>r.id===row.id?updated:r));}
  catch(e){if(e.taskSaved){await load();setNotice(e.message);}else setError(`Mise à jour impossible : ${e.message}`);}
 };
 const archive=async row=>{
  try{await archiveSharedTask(row,session?.user?.id||null);setRows(prev=>prev.filter(r=>r.id!==row.id));setNotice('Tâche archivée. Son historique est conservé.');}
  catch(e){if(e.taskSaved){await load();setNotice(e.message);}else setError(`Archivage impossible : ${e.message}`);}
 };
 const toggleTaskHistory=async row=>{
  if(historyTaskId===row.id){setHistoryTaskId('');setTaskHistory([]);return;}
  setHistoryTaskId(row.id);setHistoryLoading(true);setTaskHistory([]);
  const {data,error:e}=await supabase.from('novacab_mission_events').select('id,event_type,description,payload,created_at').eq('task_id',row.id).eq('portefeuille_id',String(member?.portefeuilleId)).order('created_at',{ascending:false});
  if(e)setError(`Lecture de l’historique impossible : ${e.message}`);else setTaskHistory(data||[]);
  setHistoryLoading(false);
 };
 const chooseStatFilter=filter=>{setStatFilter(filter);setView('liste');setQuery('');setStatusFilter('all');setAssigneeFilter('all');};
 const clearStatFilter=()=>{setStatFilter('all');setQuery('');setStatusFilter('all');setAssigneeFilter('all');};
 const monthLabel=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric'}).format(month);
 return <div className="planning-page">
  <div className="page-heading planning-hero"><div><div className="eyebrow">PILOTAGE DE LA PRODUCTION</div><h1>Planning &amp; Échéances</h1><p>Planifiez les travaux du cabinet, affectez les collaborateurs et maîtrisez les échéances.</p></div><button className="primary-button" onClick={openNew}><Plus size={15}/> Nouvelle tâche</button></div>
  {error&&<div className="inline-error"><AlertTriangle size={16}/>{error}</div>}{notice&&<div className="success-message"><CheckCircle2 size={15}/>{notice}</div>}
  <div className="stats-grid planning-stats" aria-label="Indicateurs cliquables du planning">
   <PlanningStat icon={ListChecks} label="Tâches actives" value={loading?'…':pending.length} detail="À réaliser ou en cours" color="blue" selected={statFilter==='active'} onClick={()=>chooseStatFilter('active')}/>
   <PlanningStat icon={AlertTriangle} label="En retard" value={loading?'…':overdue.length} detail="Échéance dépassée" color="rose" selected={statFilter==='overdue'} onClick={()=>chooseStatFilter('overdue')}/>
   <PlanningStat icon={CalendarDays} label="À échéance sous 7 jours" value={loading?'…':dueSoon.length} detail="À anticiper" color="violet" selected={statFilter==='soon'} onClick={()=>chooseStatFilter('soon')}/>
   <PlanningStat icon={CheckCircle2} label="Terminées" value={loading?'…':activeRows.filter(r=>r.statut==='termine').length} detail="Sur les tâches actives" color="green" selected={statFilter==='done'} onClick={()=>chooseStatFilter('done')}/>
  </div>
  {showForm&&<form className="panel planning-form" onSubmit={save}>
   <div className="panel-heading"><div><h3>{draft.id?'Modifier la tâche':'Créer une tâche'}</h3><p>Les droits d'accès restent contrôlés par les politiques Supabase du cabinet.</p></div><button type="button" className="icon-button" onClick={()=>setShowForm(false)}><X size={16}/></button></div>
   <div className="planning-form-grid">
    <label className="planning-span-2">Intitulé de la tâche<input required maxLength="180" value={draft.nom} onChange={e=>setDraft({...draft,nom:e.target.value})} placeholder="Ex. Préparer la déclaration de TVA"/></label>
    <label>Client / dossier<select value={draft.client_id} onChange={e=>setDraft({...draft,client_id:e.target.value})}><option value="">Tâche transversale</option>{clients.map(c=><option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
    <label>Catégorie<select value={draft.categorie} onChange={e=>setDraft({...draft,categorie:e.target.value})}>{['Production','Révision','TVA','Fiscalité','Bilan','Social','Juridique','Administratif','Autre'].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Responsable<select value={draft.responsable_id} onChange={e=>setDraft({...draft,responsable_id:e.target.value})}><option value="">Non affecté</option>{teamMembers.map(t=><option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>
    <label>Échéance<input type="date" value={draft.date_echeance} onChange={e=>setDraft({...draft,date_echeance:e.target.value})}/></label>
    <label>Heure de début<input type="time" value={draft.heure_debut} onChange={e=>setDraft({...draft,heure_debut:e.target.value})}/></label>
    <label>Durée estimée (minutes)<input type="number" min="0" step="5" value={draft.duree_minutes} onChange={e=>setDraft({...draft,duree_minutes:e.target.value})} placeholder="Ex. 60"/></label>
    <label>Priorité<select value={draft.priorite} onChange={e=>setDraft({...draft,priorite:e.target.value})}><option value="faible">Faible</option><option value="normale">Normale</option><option value="haute">Haute</option><option value="urgente">Urgente</option></select></label>
    <label>Statut<select value={draft.statut} onChange={e=>setDraft({...draft,statut:e.target.value})}><option value="a_faire">À faire</option><option value="en_cours">En cours</option><option value="termine">Terminé</option><option value="bloque">Bloqué</option><option value="annulee">Annulée</option></select></label>
    <label>Récurrence<select value={draft.recurrence} onChange={e=>setDraft({...draft,recurrence:e.target.value})}><option value="">Aucune</option><option value="hebdomadaire">Hebdomadaire</option><option value="mensuelle">Mensuelle</option><option value="trimestrielle">Trimestrielle</option><option value="annuelle">Annuelle</option></select></label>
    <label>Fin de récurrence<input type="date" value={draft.recurrence_fin} onChange={e=>setDraft({...draft,recurrence_fin:e.target.value})}/></label>
    <label className="planning-span-2">Élément attendu<input value={draft.element_attendu} onChange={e=>setDraft({...draft,element_attendu:e.target.value})} placeholder="Document ou information à recevoir"/></label>
    <label className="planning-span-2">Commentaire / consignes<textarea rows="3" value={draft.commentaire} onChange={e=>setDraft({...draft,commentaire:e.target.value})} placeholder="Précisions utiles pour le collaborateur…"/></label>
   </div>
   <div className="edit-action-buttons"><button type="button" className="secondary-button" onClick={()=>setShowForm(false)}>Annuler</button><button className="primary-button" disabled={saving}>{saving?'Enregistrement…':draft.id?'Enregistrer les modifications':'Créer la tâche'}</button></div>
  </form>}
  <section className="panel planning-board">
   <div className="planning-toolbar"><div className="planning-view-switch"><button className={statFilter==='all'?'on':''} onClick={clearStatFilter}><ListChecks size={14}/> Toutes</button><button className={view==='liste'?'on':''} onClick={()=>setView('liste')}><ListChecks size={14}/> Liste</button><button className={view==='calendrier'?'on':''} onClick={()=>setView('calendrier')}><CalendarDays size={14}/> Calendrier</button></div><div className="planning-filters"><div className="search-box"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher une tâche, un client…"/></div><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">Tous les statuts</option><option value="a_faire">À faire</option><option value="en_cours">En cours</option><option value="bloque">Bloqué</option><option value="termine">Terminé</option><option value="annulee">Annulée</option></select><select value={assigneeFilter} onChange={e=>setAssigneeFilter(e.target.value)}><option value="all">Tous les collaborateurs</option>{teamMembers.map(t=><option key={t.id} value={t.id}>{t.nom}</option>)}</select></div></div>
   {view==='calendrier'?<div className="planning-calendar"><div className="calendar-month-head"><button className="secondary-button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><ChevronRight className="calendar-prev" size={15}/></button><strong>{monthLabel}</strong><button className="secondary-button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><ChevronRight size={15}/></button></div><div className="calendar-grid">{['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(d=><div className="calendar-weekday" key={d}>{d}</div>)}{calendarCells.map((day,i)=><div className={`calendar-day ${day&&dateKey(day)===today()?'is-today':''}`} key={`${day||'blank'}-${i}`}>{day&&<><span className="calendar-day-number">{day}</span><div className="calendar-day-tasks">{monthRows(day).slice(0,3).map(r=><button key={r.id} className={`calendar-task priority-${r.priorite}`} onClick={()=>openEdit(r)} title={r.nom}>{r.nom}</button>)}{monthRows(day).length>3&&<small>+{monthRows(day).length-3} autres</small>}</div></>}</div>)}</div></div>:<div className="planning-task-list">{loading?<div className="planning-empty-state"><div className="empty-icon"><CalendarDays size={19}/></div><strong>Chargement du planning…</strong><span>Récupération des tâches du cabinet.</span></div>:visible.length===0?<div className="planning-empty-state"><div className="empty-icon"><CalendarDays size={19}/></div><strong>{rows.length===0?'Aucune tâche à afficher':'Aucune tâche ne correspond aux filtres'}</strong>{rows.length===0&&<span className="planning-legacy-accessible">Aucune tâche enregistrée</span>}<span>{rows.length===0?'Créez une tâche ou modifiez vos filtres pour commencer.':'Modifiez la recherche, le statut ou le collaborateur sélectionné.'}</span></div>:visible.map(r=><article className={`planning-task-row ${r.statut==='termine'?'is-complete':''}`} key={r.id}><div className={`planning-priority-dot priority-${r.priorite}`}/><div className="planning-task-main"><strong>{r.nom}</strong><div className="planning-task-meta"><span>{clientName(r.client_id)}</span><span>{memberName(r.responsable_id||r.assignee_id)}</span><span>{r.categorie||'Sans catégorie'}</span></div></div><div className="planning-task-date"><strong>{formatDate(r.date_echeance)}</strong>{r.heure_debut&&<small>{String(r.heure_debut).slice(0,5)}</small>}</div><span className={`planning-status status-${r.statut}`}>{({a_faire:'À faire',en_cours:'En cours',termine:'Terminé',bloque:'Bloqué',annulee:'Annulée'})[r.statut]||r.statut}</span><div className="planning-row-actions"><button className="icon-button" title="Historique" aria-label={`Historique ${r.nom}`} onClick={()=>toggleTaskHistory(r)}><History size={14}/></button><button className="icon-button" title="Modifier" onClick={()=>openEdit(r)}><Pencil size={14}/></button>{!['termine','annulee'].includes(r.statut)&&<button className="icon-button" title="Marquer comme terminé" onClick={()=>setStatus(r,'termine')}><CheckCircle2 size={14}/></button>}<button className="icon-button" title="Archiver" onClick={()=>archive(r)}><Archive size={14}/></button></div>{historyTaskId===r.id&&<div style={{gridColumn:"1/-1",borderTop:"1px solid var(--border)",paddingTop:10,marginTop:6}}><strong style={{fontSize:12}}>Historique de la tâche</strong>{historyLoading?<p className="muted">Chargement…</p>:taskHistory.length===0?<p className="muted">Aucun événement enregistré.</p>:taskHistory.map(ev=><div key={ev.id} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"5px 0",fontSize:12}}><span>{ev.description}</span><time>{new Date(ev.created_at).toLocaleString("fr-FR")}</time></div>)}</div>}</article>)}</div>}
   <div className="planning-board-footer"><span>{visible.length} tâche(s) affichée(s){statFilter!=='all'?' · '+({active:'actives',overdue:'en retard',soon:'à échéance sous 7 jours',done:'terminées'}[statFilter]):''}</span><button className="text-button" onClick={load}><History size={13}/> Actualiser</button></div>
  </section>
  <div className="detail-note planning-security-note"><ShieldCheck size={15}/><span>Les tâches sont partagées entre Novacab Process et Novacab Compta. Les données visibles dépendent des autorisations Supabase du cabinet. L’archivage conserve l’historique. La récurrence est enregistrée comme paramètre ; la génération automatique des occurrences sera ajoutée ultérieurement.</span></div>
 </div>;
}

export default PlanningPage;
