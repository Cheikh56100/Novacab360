import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, ArrowRight, Bell, Check, CheckCircle2, Clock3, Plus, PlusCircle, RefreshCw, ShieldCheck, Users, ClipboardList, LayoutDashboard, Inbox, X } from 'lucide-react';
import { createAdminRequest, fetchAdminNotifications, fetchAdminRequestsMerged, markAdminNotificationRead, subscribeAdminNotifications, subscribeAdminRequests, updateAdminRequest, respondToAdminRequest, fetchAdminActivity, ADMIN_REQUEST_TYPES, ADMIN_REQUEST_LABELS } from './administrationWorkflow';
import { canManageAdministration } from './administration/permissions';

const STATUS = { validation_collaborateur: ['À valider par le collaborateur', 'amber'], a_traiter: ['À traiter', 'amber'], en_cours: ['En cours', 'blue'], en_attente: ['En attente', 'gray'], termine: ['Terminée', 'green'], termine_avec_reserves: ['Clôturée avec réserves', 'amber'] };
const isManager = canManageAdministration;
const date = (value) => value ? new Date(value).toLocaleDateString('fr-FR') : '—';

export default function AdministrationPage({ workspace, session, onNavigate }) {
  const member = workspace?.member;
  const portefeuilleId = member?.portefeuilleId;
  const userId = session?.user?.id;
  const manager = isManager(member);
  const [requests, setRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [novacabWarning, setNovacabWarning] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState(manager ? 'cockpit' : 'mes-demandes');
  const [form, setForm] = useState({ type: ADMIN_REQUEST_TYPES.EXIT, clientId: '', priority: 'normale', description: '', dueAt: '' });
  const [busy, setBusy] = useState(false);
  const clients = workspace?.clients || [];
  useEffect(() => {
    if (!manager && !form.clientId && clients.length) setForm(current => ({ ...current, clientId: String(clients[0].id) }));
  }, [manager, clients, form.clientId]);
  const selected = requests.find(item => item.id === selectedId) || null;

  const reload = useCallback(async () => {
    if (!portefeuilleId) return;
    setLoading(true); setError('');
    try {
      const { rows, novacabError } = await fetchAdminRequestsMerged(portefeuilleId);
      setRequests(rows);
      setNovacabWarning(novacabError ? `Les demandes déjà créées dans Novacab n’ont pas pu être lues (${novacabError.message}). Seules les demandes Novacab Process sont affichées.` : '');
      if (userId) setNotifications(await fetchAdminNotifications(userId));
    } catch (e) { setError(e?.message || 'Impossible de charger les demandes administratives.'); }
    finally { setLoading(false); }
  }, [portefeuilleId, userId]);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    if (!portefeuilleId) return undefined;
    const stopRequests = subscribeAdminRequests(portefeuilleId, reload);
    const stopNotifications = userId ? subscribeAdminNotifications(userId, reload) : () => {};
    return () => { stopRequests(); stopNotifications(); };
  }, [portefeuilleId, userId, reload]);

  const ownRequests = useMemo(() => requests.filter(r => String(r.created_by) === String(userId)), [requests, userId]);
  const visibleRequests = manager ? requests : ownRequests;
  const open = requests.filter(r => !['termine','termine_avec_reserves'].includes(r.status));
  const awaitingValidation = requests.filter(r => r.status === 'validation_collaborateur');
  const unassigned = open.filter(r => !r.assigned_to);
  const blocked = open.filter(r => r.status === 'en_attente');
  const overdue = open.filter(r => r.due_at && new Date(r.due_at).getTime() < Date.now());

  async function submit(event) {
    event.preventDefault();
    if (!portefeuilleId || !userId || !form.description.trim() || (!manager && (!form.clientId || !clients.some(c => String(c.id) === String(form.clientId))))) {
      if (!manager) setNotice('Sélectionnez obligatoirement un dossier qui vous est affecté.');
      return;
    }
    setBusy(true); setNotice('');
    try {
      await createAdminRequest({ portefeuilleId, createdBy: userId, clientId: form.clientId, type: form.type, priority: form.priority, description: form.description, dueAt: form.dueAt || null });
      setForm({ type: ADMIN_REQUEST_TYPES.EXIT, clientId: '', priority: 'normale', description: '', dueAt: '' });
      setNotice('Demande transmise à l’équipe Administration & Direction.');
      await reload();
      if (manager) setTab('demandes');
    } catch (e) { setNotice(e?.message || 'La demande n’a pas pu être transmise.'); }
    finally { setBusy(false); }
  }

  async function saveRequest(patch) {
    if (!selected) return;
    setBusy(true); setError('');
    try { const updated = await updateAdminRequest(selected, patch); setRequests(old => old.map(r => r.id === updated.id ? updated : r)); setNotice('Dossier administratif mis à jour.'); }
    catch (e) { setError(e?.message || 'Enregistrement impossible.'); }
    finally { setBusy(false); }
  }

  async function readNotification(item) {
    try { await markAdminNotificationRead(item.id); setNotifications(old => old.filter(n => n.id !== item.id)); if (item.request_id) { setSelectedId(item.request_id); setTab('demandes'); } }
    catch (e) { setError(e?.message || 'Notification non mise à jour.'); }
  }

  if (!portefeuilleId) return <div className="admin-empty"><AlertCircle/><h2>Profil Novacab incomplet</h2><p>Le rattachement au cabinet est nécessaire pour accéder au centre administratif.</p></div>;

  return <div className="admin-page admin-workspace">
    <div className="page-heading admin-hero"><div className="admin-hero-copy"><div className="eyebrow">ESPACE ADMINISTRATIF · NOVACAB PROCESS</div><h1>{manager ? 'Administration & Direction' : 'Mes demandes'}</h1><p>{manager ? 'Centralisez les demandes, les validations et les actions administratives du cabinet depuis un espace unique.' : 'Déposez vos demandes, échangez avec l’administration et suivez leur avancement.'}</p><div className="admin-hero-meta"><span><i/> Circuit de demandes centralisé</span><span><ShieldCheck size={13}/> Accès sécurisé par rôle</span></div></div><div className="admin-hero-actions">{manager && <button className="primary-button admin-new-request" onClick={()=>{setTab('nouvelle');setSelectedId('');}}><PlusCircle size={16}/> Nouvelle demande</button>}<button className="secondary-button refresh-action" onClick={reload} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''}/> Actualiser</button></div></div>
    {error && <div className="admin-alert error"><AlertCircle size={16}/>{error}</div>}
    {novacabWarning && <div className="admin-alert error"><AlertCircle size={16}/>{novacabWarning}</div>}
    {notice && <div className="admin-alert success"><CheckCircle2 size={16}/>{notice}<button onClick={()=>setNotice('')} aria-label="Fermer"><X size={14}/></button></div>}
    {manager && <div className="admin-tabs">
      <button className={tab==='cockpit'?'active':''} aria-current={tab==='cockpit'?'page':undefined} onClick={()=>{setTab('cockpit');setSelectedId('');}}><LayoutDashboard size={15}/>Cockpit</button>
      <button className={tab==='demandes'?'active':''} aria-current={tab==='demandes'?'page':undefined} onClick={()=>{setTab('demandes');setSelectedId('');}}><ClipboardList size={15}/>Demandes <b>{open.length}</b></button>
      <button className={tab==='nouvelle'?'active':''} aria-current={tab==='nouvelle'?'page':undefined} onClick={()=>{setTab('nouvelle');setSelectedId('');}}><PlusCircle size={15}/>Nouvelle demande</button>
      <button className={tab==='mes-demandes'?'active':''} aria-current={tab==='mes-demandes'?'page':undefined} onClick={()=>{setTab('mes-demandes');setSelectedId('');}}><Inbox size={15}/>Mes demandes</button>
    </div>}
    {(!manager || tab==='nouvelle') && <RequestForm form={form} setForm={setForm} clients={clients} manager={manager} onSubmit={submit} busy={busy} />}
    {manager && tab==='cockpit' && <>
      <div className="admin-kpis">
        <Kpi icon={Activity} label="Demandes ouvertes" value={open.length} detail="À traiter ou en cours"/>
        <Kpi icon={Clock3} label="En retard" value={overdue.length} detail="Échéances dépassées" tone={overdue.length?'danger':''}/>
        <Kpi icon={ShieldCheck} label="À valider" value={awaitingValidation.length} detail="Retour attendu du collaborateur"/>
        <Kpi icon={AlertCircle} label="Sans responsable" value={unassigned.length} detail="Affectation nécessaire" tone={unassigned.length?'danger':''}/>
        <Kpi icon={Bell} label="Notifications" value={notifications.length} detail="Non lues"/>
        <Kpi icon={CheckCircle2} label="Clôturées" value={requests.filter(r=>['termine','termine_avec_reserves'].includes(r.status)).length} detail="Demandes terminées"/>
      </div>
      <div className="admin-section-grid">
        <section className="panel admin-panel"><div className="panel-heading"><div><h3>À traiter en priorité</h3><p>Les demandes urgentes et les échéances proches.</p></div><button className="text-button" onClick={()=>setTab('demandes')}>Tout voir <ArrowRight size={14}/></button></div>
          {loading ? <p className="muted">Chargement…</p> : open.slice(0,6).map(r=><RequestRow key={r.id} request={r} client={clients.find(c=>String(c.id)===String(r.client_id))} onClick={()=>{setSelectedId(r.id);setTab('demandes');}}/>)}
          {!loading && !open.length && <Empty text="Aucune demande en attente."/>}
        </section>
        <section className="panel admin-panel"><div className="panel-heading"><div><h3>Notifications récentes</h3><p>Événements nécessitant votre attention.</p></div><Bell size={17}/></div>
          {notifications.slice(0,6).map(n=><button className="admin-notification" key={n.id} onClick={()=>readNotification(n)}><span><b>{n.title}</b><small>{n.message} · {date(n.created_at)}</small></span><ArrowRight size={14}/></button>)}
          {!notifications.length && <Empty text="Aucune notification non lue."/>}
        </section>
      </div>
      <section className="admin-quick-actions">
        <button type="button" className="admin-quick-card primary" onClick={()=>{setTab('demandes');setSelectedId('');}}><span className="admin-quick-icon"><ClipboardList size={19}/></span><span><b>Centre de demandes</b><small>Consulter, attribuer et traiter les demandes du cabinet</small></span><strong>{open.length}</strong><ArrowRight size={16}/></button>
        <button type="button" className="admin-quick-card" onClick={()=>{setTab('nouvelle');setSelectedId('');}}><span className="admin-quick-icon"><Plus size={19}/></span><span><b>Créer une demande</b><small>Enregistrer une nouvelle action administrative</small></span><ArrowRight size={16}/></button>
        <button type="button" className="admin-quick-card" onClick={()=>onNavigate?.('clients')}><span className="admin-quick-icon"><Users size={19}/></span><span><b>Clients & dossiers</b><small>{clients.length} dossiers accessibles depuis Novacab</small></span><ArrowRight size={16}/></button>
      </section>
    </>}
    {manager && tab==='demandes' && <div className="admin-list-layout"><section className="panel admin-panel"><div className="panel-heading"><div><h3>Centre de demandes</h3><p>{visibleRequests.length} demande(s) dans le cabinet.</p></div><span className="admin-count">Toutes les demandes</span></div>
      {visibleRequests.map(r=><RequestRow key={r.id} request={r} client={clients.find(c=>String(c.id)===String(r.client_id))} selected={selectedId===r.id} onClick={()=>setSelectedId(r.id)}/>)}
      {!visibleRequests.length && <Empty text="Aucune demande pour le moment."/>}
    </section>{selected && <RequestDetail request={selected} clients={clients} manager={manager} busy={busy} userId={userId} onSave={saveRequest} onRespond={async (accepted,comment)=>{await respondToAdminRequest(selected.id,accepted,comment);await reload();setNotice(accepted?'Demande validée et clôturée.':'Demande renvoyée à l’administration pour complément.');}}/>}</div>}
    {(!manager || tab==='mes-demandes') && <>{!manager && <section className="panel admin-panel"><div className="panel-heading"><div><h3>Notifications</h3><p>Retours et mises à jour de l’administration.</p></div><Bell size={17}/></div>{notifications.map(n=><button className="admin-notification" key={n.id} onClick={()=>readNotification(n)}><span><b>{n.title}</b><small>{n.message} · {date(n.created_at)}</small></span><CheckCircle2 size={14}/></button>)}{!notifications.length && <Empty text="Aucune notification non lue."/>}</section>}<section className="panel admin-panel admin-own-list"><div className="panel-heading"><div><h3>Historique de mes demandes</h3><p>Statut, échéance et compte rendu du traitement.</p></div><span className="admin-count">{ownRequests.length}</span></div>
      {ownRequests.map(r=><button type="button" className={`admin-own-row admin-own-row-button ${selectedId===r.id?'selected':''}`} key={r.id} onClick={()=>setSelectedId(r.id)}><div><b>{r.title}</b><small>{clients.find(c=>String(c.id)===String(r.client_id))?.nom || 'Cabinet'} · {date(r.created_at)}</small><p>{r.description}</p>{r.close_note && <em>Retour administration : {r.close_note}</em>}</div><span className="admin-task-count">{(r.checklist||[]).filter(x=>x.done).length}/{(r.checklist||[]).length} actions</span><Status status={r.status}/></button>)}
      {!ownRequests.length && <Empty text="Vous n’avez pas encore transmis de demande."/>}
    </section>{selected && <RequestDetail request={selected} clients={clients} manager={false} busy={busy} userId={userId} onSave={saveRequest} onRespond={async (accepted,comment)=>{await respondToAdminRequest(selected.id,accepted,comment);await reload();setSelectedId('');setNotice(accepted?'Demande validée et clôturée.':'Demande renvoyée à l’administration pour complément.');}}/>}</>}
    <div className="admin-security-note"><ShieldCheck size={15}/> Les données affichées sont limitées au cabinet connecté. Les droits de lecture et de modification sont également contrôlés côté Supabase.</div>
  </div>;
}

function Kpi({ icon: Icon, label, value, detail, tone = '' }) {
  return <div className={`admin-kpi ${tone}`}>
    {Icon && <span className="admin-kpi-icon"><Icon size={16} /></span>}
    <small>{label}</small><strong>{value}</strong>{detail && <em>{detail}</em>}
  </div>;
}

function RequestForm({ form, setForm, clients, manager, onSubmit, busy }) {
  return <form className="panel admin-form" onSubmit={onSubmit}>
    <div className="panel-heading"><div><h3>Transmettre une demande</h3><p>Une notification sera envoyée à l’équipe Administration & Direction.</p></div><Plus size={18}/></div>
    {(!manager && !clients.length) && <div className="admin-alert error">Aucun dossier ne vous est actuellement affecté. Vous ne pouvez pas transmettre de demande sans dossier autorisé.</div>}
    <div className="admin-form-grid">
      <label>Type de demande<select value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))}>{Object.entries(ADMIN_REQUEST_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Client concerné<select required={!manager} value={form.clientId} onChange={e=>setForm(f=>({...f,clientId:e.target.value}))}>{manager && <option value="">Cabinet / aucun client précis</option>}{clients.map(c=><option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
      <label>Priorité<select value={form.priority} onChange={e=>setForm(f=>({...f,priority:e.target.value}))}><option value="normale">Normale</option><option value="haute">Haute</option><option value="urgente">Urgente</option></select></label>
      <label>Échéance souhaitée<input type="date" value={form.dueAt} onChange={e=>setForm(f=>({...f,dueAt:e.target.value}))}/></label>
      <label className="full">Description / contexte<textarea required rows={4} value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="Précisez la demande, la date souhaitée et les informations utiles…"/></label>
    </div>
    <div className="admin-form-footer"><span>{!manager ? 'Vous pouvez uniquement déposer une demande pour un dossier qui vous est affecté.' : (form.type===ADMIN_REQUEST_TYPES.EXIT ? 'Une checklist de sortie sera créée automatiquement (EBICS, box, facturation, accès, archivage…).' : 'L’administration pourra compléter la checklist et vous informer du résultat.')}</span>
      <button className="primary-button" disabled={busy || !form.description.trim() || (!manager && (!form.clientId || !clients.some(c=>String(c.id)===String(form.clientId))))}>{busy?'Transmission…':<>Transmettre la demande <ArrowRight size={15}/></>}</button>
    </div>
  </form>;
}

function RequestRow({request,client,selected,onClick}) { return <button className={`admin-request-row ${selected?'selected':''}`} onClick={onClick}><span className="admin-request-main"><b>{request.title}</b><small>{client?.nom || 'Cabinet'} · {date(request.created_at)}{request.source==='novacab' && <span className="admin-source">Novacab</span>}</small><em>{request.priority==='urgente'?'Urgente':request.priority==='haute'?'Priorité haute':'Normale'}{request.due_at?` · Échéance ${date(request.due_at)}`:''}</em></span><Status status={request.status}/><ArrowRight size={15}/></button>; }
function RequestDetail({request,clients,manager,busy,userId,onSave,onRespond}) { const [checklist,setChecklist]=useState(request.checklist||[]); const [status,setStatus]=useState(request.status); const [assigned,setAssigned]=useState(request.assigned_to||''); const [closeNote,setCloseNote]=useState(request.close_note||''); const [saving,setSaving]=useState(false); const [responseNote,setResponseNote]=useState(''); const [activity,setActivity]=useState([]); useEffect(()=>{setChecklist(request.checklist||[]);setStatus(request.status);setAssigned(request.assigned_to||'');setCloseNote(request.close_note||'');setActivity([]);fetchAdminActivity(request.id).then(setActivity).catch(()=>{});},[request.id,request.updated_at]); const done=checklist.filter(x=>x.done).length; const remaining=checklist.length-done;
  async function save(patch) { setSaving(true); try { await onSave(patch); } finally { setSaving(false); } }
  return <aside className="panel admin-detail"><div className="panel-heading"><div><div className="eyebrow">DOSSIER ADMINISTRATIF</div><h3>{request.title}</h3><p>{clients.find(c=>String(c.id)===String(request.client_id))?.nom||'Cabinet'} · Créée le {date(request.created_at)}{request.source==='novacab' && <span className="admin-source">Novacab</span>}</p></div><Status status={request.status}/></div><p className="admin-description">{request.description}</p>
    {manager && <><label>Statut<select value={status} onChange={e=>setStatus(e.target.value)}><option value="a_traiter">À traiter</option><option value="en_cours">En cours</option><option value="en_attente">En attente</option><option value="termine" disabled={request.source==='novacab'}>Demander la validation du collaborateur</option><option value="termine_avec_reserves" disabled={request.source==='novacab'}>Clôturée avec réserves</option></select></label><label>Responsable (identifiant / email)<input value={assigned} onChange={e=>setAssigned(e.target.value)} placeholder="Attribuer à un membre de l’administration"/></label></>}
    {!!checklist.length && <div className="admin-checklist"><div className="admin-checklist-head"><b>{request.source==='novacab'?'Checklist de sortie (Novacab Process)':'Checklist de sortie'}</b><strong>{done}/{checklist.length}</strong></div><div className="admin-progress"><span style={{width:`${done/checklist.length*100}%`}}/></div>{checklist.map((item,index)=><div className="admin-action-item" key={item.id||index}><label className="admin-check-item"><input type="checkbox" checked={!!item.done} disabled={!manager} onChange={e=>setChecklist(old=>old.map((x,i)=>i===index?{...x,done:e.target.checked,completed_at:e.target.checked?new Date().toISOString():null}:x))}/>{manager?<input className="admin-action-label" aria-label="Intitulé de l’action" value={item.label||''} onChange={e=>setChecklist(old=>old.map((x,i)=>i===index?{...x,label:e.target.value}:x))}/>:<span>{item.label}</span>}{item.done&&<Check size={14}/>}</label>{manager&&<div className="admin-action-meta"><input aria-label="Responsable de l’action" placeholder="Responsable de l’action" value={item.assigned_to||''} onChange={e=>setChecklist(old=>old.map((x,i)=>i===index?{...x,assigned_to:e.target.value}:x))}/><input aria-label="Échéance de l’action" type="date" value={item.due_at||''} onChange={e=>setChecklist(old=>old.map((x,i)=>i===index?{...x,due_at:e.target.value||null}:x))}/></div>}</div>)}{manager&&<button type="button" className="secondary-button" onClick={()=>setChecklist(old=>[...old,{id:`action-${Date.now()}`,label:'Nouvelle action',done:false,assigned_to:'',due_at:null,completed_at:null,note:''}])}>+ Ajouter une action</button>}</div>}
    {manager && request.source==='novacab' && <div className="admin-alert error">Cette demande provient de l’ancienne table Novacab. La double validation doit être activée sur cette table avant de permettre sa clôture depuis ce nouveau circuit.</div>}{manager && <><label>Compte rendu / actions restant à faire<textarea rows={3} value={closeNote} onChange={e=>setCloseNote(e.target.value)} placeholder="Précisez les actions réalisées, les justificatifs et ce qui reste à faire…"/></label>{checklist.some(x=>!x.done&&(!x.assigned_to||!x.due_at))&&<div className="admin-alert error"><AlertCircle size={15}/> Chaque action non terminée doit avoir un responsable et une échéance.</div>}{['termine','termine_avec_reserves'].includes(status) && remaining>0 && <div className="admin-alert error"><AlertCircle size={15}/> {remaining} action(s) restent non cochées. Terminez-les ou choisissez « Clôturée avec réserves » et attribuez-les dans le compte rendu.</div>}{status==='termine_avec_reserves' && remaining>0 && !closeNote.trim() && <div className="admin-alert error"><AlertCircle size={15}/> Indiquez obligatoirement les actions restantes et leur responsable dans le compte rendu.</div>}<button className="primary-button admin-save" disabled={busy||saving||(['termine','termine_avec_reserves'].includes(status)&&remaining>0)||(status==='termine_avec_reserves'&&remaining>0&&!closeNote.trim())||checklist.some(x=>!x.done&&(!x.assigned_to||!x.due_at))} onClick={()=>save({status,assigned_to:assigned||null,checklist,close_note:closeNote,completed_at:['termine','termine_avec_reserves'].includes(status)?new Date().toISOString():null})}>{saving?'Enregistrement…':'Enregistrer le traitement'}</button></>}
    <div className="admin-activity"><b>Historique opérationnel</b>{activity.length?activity.map(item=><div className="admin-activity-row" key={item.id}><span>{({ 'request.created':'Demande créée','request.status_changed':'Changement de statut','request.actions_updated':'Actions mises à jour','request.details_updated':'Détails actualisés','request.validated':'Clôture validée par le collaborateur','request.reopened':'Demande renvoyée en traitement' }[item.event_type]||item.event_type)}</span><small>{new Date(item.created_at).toLocaleString('fr-FR')}</small></div>):<small>Les événements apparaîtront ici après application de la migration 0.6.72.</small>}</div>{!manager && request.source!=='novacab' && request.status==='validation_collaborateur' && <div className="admin-validation-box"><b>Validation de la demande</b><p>L’administration indique avoir terminé le traitement. Confirmez-vous que le résultat répond à votre demande ?</p><textarea rows={2} value={responseNote} onChange={e=>setResponseNote(e.target.value)} placeholder="Commentaire facultatif ou motif de refus…"/><div className="admin-validation-actions"><button className="primary-button" onClick={()=>onRespond(true,responseNote)}>Confirmer et clôturer</button><button className="secondary-button" onClick={()=>onRespond(false,responseNote)} disabled={!responseNote.trim()}>Demander un complément</button></div></div>}{!manager && request.close_note && <div className="admin-close-note"><b>Compte rendu de l’administration</b><p>{request.close_note}</p></div>}
  </aside>;
}
function Status({ status }) { const [label, tone] = STATUS[status] || [String(status || 'Statut inconnu').replaceAll('_', ' '), 'gray']; return <span className={`admin-status ${tone}`}>{label}</span>; }

function Empty({text}) { return <div className="admin-empty"><CheckCircle2 size={22}/><span>{text}</span></div>; }
