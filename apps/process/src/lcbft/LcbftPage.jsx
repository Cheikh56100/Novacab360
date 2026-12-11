import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, Clock3, FileCheck2,
  FilePlus2, History, RefreshCw, Search, ShieldAlert, ShieldCheck,
  UserRound, XCircle, Bell, Check, Activity, CalendarClock, AlertTriangle,
  CircleCheck, ListTodo, ArrowUpRight, LockKeyhole
} from 'lucide-react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';
import QuestionnairePanel from './QuestionnairePanel';
import RiskAssessmentPanel from './RiskAssessmentPanel';
import ClientKnowledgePanel from './ClientKnowledgePanel';
import DiligencesPanel from './DiligencesPanel';
import SensitiveOperationsPanel from './SensitiveOperationsPanel';
import ConfidentialDeclarationsPanel from './ConfidentialDeclarationsPanel';
import CaseHistoryPanel from './CaseHistoryPanel';
import ExpertReportButton from './ExpertReportButton';
import SignedExpertReportArchive from './SignedExpertReportArchive';
import * as qApi from './questionnaireApi';
import { Q_STATUS } from './questionnaireLogic';
import './lcbft.css';

const STATUS = {
  to_open: 'À ouvrir', in_progress: 'En cours', to_review: 'À revoir',
  validated: 'Validé', update_required: 'Actualisation requise', closed: 'Clôturé'
};
const RISK = { low: 'Faible', moderate: 'Modéré', high: 'Élevé', undetermined: 'Non évalué' };

export default function LcbftPage({ workspace, session, initialClientId, dirtyRef }) {
  const clients = workspace?.clients || [];
  const memberRoles = [workspace?.member?.role, ...(workspace?.member?.roles || [])].filter(Boolean).map(r => String(r).toLowerCase());
  const canAccessConfidentialDeclarations = ['expert','associe','admin','super_admin'].some(role => memberRoles.includes(role));
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(initialClientId || '');
  const [selectedCase, setSelectedCase] = useState(null);
  const [observations, setObservations] = useState('');
  const [notice, setNotice] = useState('');
  const [view, setView] = useState('summary');          // 'summary' | 'questionnaire'
  const [qStatus, setQStatus] = useState(null);          // dernier questionnaire du dossier sélectionné
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState({ diligences: [], operations: [], questionnaires: [], knowledge: [] });
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');

  const clientById = useMemo(() => new Map(clients.map(c => [String(c.id), c])), [clients]);
  const filtered = useMemo(() => clients.filter(c =>
    `${c.nom} ${c.siren || ''} ${c.siret || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [clients, search]);

  async function loadCases() {
    if (!supabase || !session?.user?.id) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    setLoading(true); setError('');
    const { data, error: queryError } = await supabase
      .from('lcbft_cases')
      .select('id,portefeuille_id,client_id,status,risk_level,vigilance_level,observations,last_reviewed_at,next_review_at,created_at,updated_at')
      .order('updated_at', { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      setCases(data || []);
      const wanted = (data || []).find(x => String(x.client_id) === String(selectedId));
      setSelectedCase(wanted || null);
      setObservations(wanted?.observations || '');
    }
    setLoading(false);
  }

  useEffect(() => { loadCases(); }, [session?.user?.id]);
  useEffect(() => {
    let cancelled = false;
    const caseIds = cases.map(row => row.id);
    if (!caseIds.length || !session?.user?.id) {
      setDashboardData({ diligences: [], operations: [], questionnaires: [], knowledge: [] });
      setDashboardLoading(false);
      setDashboardError('');
      return undefined;
    }
    setDashboardLoading(true);
    setDashboardError('');
    Promise.all([
      supabase.from('lcbft_diligences').select('id,case_id,title,status,due_date,priority,assigned_to,document_status').in('case_id', caseIds),
      supabase.from('lcbft_sensitive_operations').select('id,case_id,event_date,operation_type,description,status,assigned_to,follow_up_date').in('case_id', caseIds),
      supabase.from('lcbft_questionnaires').select('id,case_id,status,version_number,updated_at').in('case_id', caseIds).order('version_number', { ascending: false }),
      supabase.from('lcbft_client_knowledge').select('case_id,next_review_at').in('case_id', caseIds)
    ]).then(results => {
      if (cancelled) return;
      const [d, o, q, k] = results;
      const missing = results.find(r => r.error && /PGRST205|42P01|does not exist|schema cache/i.test(`${r.error.code || ''} ${r.error.message || ''}`));
      if (missing) setDashboardError('Certaines données du tableau de bord ne sont pas disponibles. Vérifiez que les migrations Diligences, Opérations sensibles et Connaissance client sont appliquées.');
      else if (results.some(r => r.error)) setDashboardError('Une partie des indicateurs n’a pas pu être chargée. Vérifiez les droits d’accès Supabase.');
      const latest = new Map();
      (q.data || []).forEach(row => { if (!latest.has(row.case_id)) latest.set(row.case_id, row); });
      setDashboardData({
        diligences: d.error ? [] : (d.data || []),
        operations: o.error ? [] : (o.data || []),
        questionnaires: q.error ? [] : [...latest.values()],
        knowledge: k.error ? [] : (k.data || [])
      });
    }).catch(() => { if (!cancelled) setDashboardError('Le tableau de bord n’a pas pu charger les indicateurs.'); })
      .finally(() => { if (!cancelled) setDashboardLoading(false); });
    return () => { cancelled = true; };
  }, [cases, session?.user?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!session?.user?.id) return undefined;
    setNotificationsLoading(true);
    qApi.listNotifications().then(rows => {
      if (!cancelled) { setNotifications(rows); setNotificationError(''); }
    }).catch(e => {
      if (!cancelled) {
        setNotifications([]);
        setNotificationError(qApi.isMissingSchema(e)
          ? 'Les notifications LCB-FT ne sont pas encore activées dans cette installation.'
          : `Notifications indisponibles : ${e.message || 'erreur de chargement'}`);
      }
    }).finally(() => { if (!cancelled) setNotificationsLoading(false); });
    return () => { cancelled = true; };
  }, [session?.user?.id]);

  async function refreshNotifications() {
    if (!session?.user?.id) return;
    setNotificationsLoading(true);
    try { setNotifications(await qApi.listNotifications()); setNotificationError(''); }
    catch (e) { setNotificationError(qApi.isMissingSchema(e)
      ? 'Les notifications LCB-FT ne sont pas encore activées dans cette installation.'
      : `Notifications indisponibles : ${e.message || 'erreur de chargement'}`); }
    finally { setNotificationsLoading(false); }
  }

  async function markNotificationRead(id) {
    try { await qApi.markNotificationRead(id); setNotifications(rows => rows.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n)); }
    catch (e) { setError(e.message || 'Impossible de marquer la notification comme lue.'); }
  }
  useEffect(() => {
    const found = cases.find(x => String(x.client_id) === String(selectedId));
    setSelectedCase(found || null);
    setObservations(found?.observations || '');
  }, [selectedId, cases]);

  useEffect(() => {
    let cancelled = false;
    setQStatus(null);
    if (!selectedCase?.id) return undefined;
    qApi.latestStatus(selectedCase.id).then(r => { if (!cancelled) setQStatus(r ? { status: r.status, versionNumber: r.version_number } : null); }).catch(() => {});
    return () => { cancelled = true; };
  }, [selectedCase?.id, view]);

  function selectClient(id) {
    if (String(id) === String(selectedId)) return;
    if (dirtyRef?.current && !window.confirm('Des réponses du questionnaire ne sont pas enregistrées. Les abandonner ?')) return;
    if (dirtyRef) dirtyRef.current = false;
    setView('summary'); setSelectedId(String(id));
  }

  async function createCase(client) {
    if (!client) return;
    setSaving(true); setNotice(''); setError('');
    const { data, error: insertError } = await supabase.from('lcbft_cases').insert({
      client_id: String(client.id),
      status: 'in_progress',
      risk_level: 'undetermined',
      vigilance_level: 'undetermined',
      created_by_user_id: session.user.id
    }).select().single();
    if (insertError) setError(insertError.message);
    else {
      setNotice('Dossier LCB-FT créé.');
      setSelectedId(String(client.id));
      setSelectedCase(data);
      setObservations('');
      await loadCases();
    }
    setSaving(false);
  }

  async function saveObservations() {
    if (!selectedCase) return;
    setSaving(true); setError(''); setNotice('');
    const { error: updateError } = await supabase.from('lcbft_cases')
      .update({ observations, updated_by_user_id: session.user.id })
      .eq('id', selectedCase.id);
    if (updateError) setError(updateError.message);
    else { setNotice('Observations enregistrées.'); await loadCases(); }
    setSaving(false);
  }

  const currentClient = clientById.get(String(selectedId));
  const validated = cases.filter(x => x.status === 'validated').length;
  const pending = cases.filter(x => ['in_progress','to_review','update_required'].includes(x.status)).length;
  const high = cases.filter(x => x.risk_level === 'high').length;
  const today = toLocalDateOnly();
  const caseById = new Map(cases.map(row => [row.id, row]));
  const dashboardTasks = [
    ...dashboardData.diligences.filter(row => !['completed','not_applicable'].includes(row.status) || ['expected','rejected'].includes(row.document_status)).map(row => ({
      id: `d-${row.id}`, caseRow: caseById.get(row.case_id), title: ['expected','rejected'].includes(row.document_status) ? `${row.title} — pièce ${row.document_status === 'expected' ? 'attendue' : 'à régulariser'}` : row.title, type: ['expected','rejected'].includes(row.document_status) ? 'Pièce justificative' : 'Diligence', kind: 'diligences',
      due: row.due_date, owner: row.assigned_to, late: !!row.due_date && row.due_date < today, priority: row.priority === 'high' ? 'Haute' : ''
    })),
    ...dashboardData.operations.filter(row => row.status !== 'closed').map(row => ({
      id: `o-${row.id}`, caseRow: caseById.get(row.case_id), title: row.description, type: 'Opération sensible', kind: 'operations',
      due: row.follow_up_date, owner: row.assigned_to, late: !!row.follow_up_date && row.follow_up_date < today, priority: ''
    })),
    ...cases.filter(row => ['to_review','update_required'].includes(row.status) || (row.next_review_at && row.next_review_at.slice(0,10) <= today)).map(row => ({
      id: `c-${row.id}`, caseRow: row, title: row.status === 'update_required' ? 'Actualisation du dossier requise' : row.status === 'to_review' ? 'Dossier à revoir' : 'Révision périodique à effectuer',
      type: 'Dossier', kind: 'summary', due: row.next_review_at?.slice(0,10) || null, late: !!row.next_review_at && row.next_review_at.slice(0,10) < today, owner: '', priority: ''
    })),
    ...dashboardData.questionnaires.filter(row => row.status === 'pending_validation').map(row => ({
      id: `q-${row.id}`, caseRow: caseById.get(row.case_id), title: `Questionnaire v${row.version_number} en attente de validation`,
      type: 'Questionnaire', kind: 'questionnaire', due: null, late: false, owner: '', priority: ''
    }))
  ].filter(item => item.caseRow).sort((a,b) => Number(b.late)-Number(a.late) || (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31')).slice(0,8);
  const lateDiligences = dashboardData.diligences.filter(row => !['completed','not_applicable'].includes(row.status) && row.due_date && row.due_date < today).length;
  const openDiligences = dashboardData.diligences.filter(row => !['completed','not_applicable'].includes(row.status)).length;
  const pendingDiligenceDocuments = dashboardData.diligences.filter(row => ['expected','rejected'].includes(row.document_status)).length;
  const openOperations = dashboardData.operations.filter(row => row.status !== 'closed').length;
  const overdueOperations = dashboardData.operations.filter(row => row.status !== 'closed' && row.follow_up_date && row.follow_up_date < today).length;
  const reviewsDue = cases.filter(row => ['to_review','update_required'].includes(row.status) || (row.next_review_at && row.next_review_at.slice(0,10) <= today)).length;
  const pendingQuestionnaires = dashboardData.questionnaires.filter(row => row.status === 'pending_validation').length;

  return <div className="lcbft-page">
    <div className="page-heading">
      <div><div className="eyebrow">CONFORMITÉ · CABINET D'EXPERTISE COMPTABLE</div><h1>LCB-FT</h1>
        <p>Connaissance client, évaluation des risques et suivi des diligences.</p></div>
      <button className="secondary-button" onClick={loadCases} disabled={loading}><RefreshCw size={15} className={loading?'spin':''}/> Actualiser</button>
    </div>

    <div className="lcbft-notice"><ShieldCheck size={18}/><div><strong>Dossiers de conformité indépendants</strong><span>Les fiches clients restent en lecture seule dans Novacab. Les dossiers LCB-FT sont enregistrés dans Pilotage et protégés par les règles d'accès Supabase.</span></div></div>

    {view === 'summary' && <section className="lcbft-dashboard">
      <div className="lcbft-dashboard-heading"><div><span className="lcbft-dashboard-kicker">VUE D’ENSEMBLE</span><h2>Tableau de bord LCB-FT</h2><p>Les points de suivi prioritaires de votre portefeuille.</p></div><span className="lcbft-dashboard-date"><CalendarClock size={14}/> Mis à jour à l’ouverture</span></div>
      <div className="lcbft-dashboard-metrics">
        <article className="lcbft-metric"><span className="lcbft-metric-icon slate"><ShieldCheck size={17}/></span><div><small>Dossiers suivis</small><strong>{cases.length}</strong><em>{validated} validé(s)</em></div></article>
        <article className="lcbft-metric"><span className="lcbft-metric-icon blue"><ListTodo size={17}/></span><div><small>Diligences ouvertes</small><strong>{openDiligences}</strong><em>{lateDiligences} en retard · {pendingDiligenceDocuments} pièce(s) à suivre</em></div></article>
        <article className="lcbft-metric"><span className="lcbft-metric-icon amber"><Activity size={17}/></span><div><small>Opérations à suivre</small><strong>{openOperations}</strong><em>{overdueOperations} suivi(s) échu(s)</em></div></article>
        <article className="lcbft-metric"><span className="lcbft-metric-icon rose"><CalendarClock size={17}/></span><div><small>Révisions à effectuer</small><strong>{reviewsDue}</strong><em>{pendingQuestionnaires} questionnaire(s) à valider</em></div></article>
      </div>
      <div className="lcbft-dashboard-bottom">
        <section className="lcbft-dashboard-work panel"><div className="lcbft-dashboard-panel-head"><div><h3><AlertTriangle size={16}/> Points à traiter</h3><p>Échéances et validations qui appellent une action.</p></div><span>{dashboardTasks.length}</span></div>
          {dashboardLoading ? <div className="lcbft-dashboard-empty">Actualisation des indicateurs…</div> : dashboardTasks.length ? <div className="lcbft-dashboard-task-list">{dashboardTasks.map(task => { const client = clientById.get(String(task.caseRow.client_id)); return <button className="lcbft-dashboard-task" key={task.id} onClick={()=>{const target=String(task.caseRow.client_id);if(target!==String(selectedId)&&dirtyRef?.current&&!window.confirm('Des réponses du questionnaire ne sont pas enregistrées. Les abandonner ?'))return;if(dirtyRef)dirtyRef.current=false;setSelectedId(target);setView(task.kind);}}><span className={`lcbft-task-mark ${task.late?'late':''}`}><ArrowUpRight size={14}/></span><span className="lcbft-task-copy"><strong>{task.title}</strong><small>{client?.nom || 'Client'} · {task.type}{task.owner?` · ${task.owner}`:''}</small></span><span className="lcbft-task-meta">{task.late?<b className="is-late">En retard</b>:task.priority&&<b>{task.priority}</b>}{task.due&&<small>{new Date(`${task.due}T12:00:00`).toLocaleDateString('fr-FR')}</small>}</span></button>; })}</div> : <div className="lcbft-dashboard-empty"><CircleCheck size={22}/><strong>Aucun point prioritaire</strong><span>Les diligences, analyses et révisions sont à jour selon les informations disponibles.</span></div>}
          {dashboardError&&<p className="lcbft-dashboard-error">{dashboardError}</p>}
        </section>
        <section className="lcbft-dashboard-side panel"><div className="lcbft-dashboard-panel-head"><div><h3>Portefeuille</h3><p>Répartition des dossiers enregistrés.</p></div></div><div className="lcbft-portfolio-row"><span>En cours / à revoir</span><strong>{pending}</strong></div><div className="lcbft-portfolio-track"><i style={{width:`${cases.length?Math.min(100,pending/cases.length*100):0}%`}}/></div><div className="lcbft-portfolio-row"><span>Risque élevé</span><strong>{high}</strong></div><div className="lcbft-portfolio-track risk"><i style={{width:`${cases.length?Math.min(100,high/cases.length*100):0}%`}}/></div><div className="lcbft-portfolio-row"><span>Questionnaires à valider</span><strong>{pendingQuestionnaires}</strong></div><button className="lcbft-dashboard-link" onClick={()=>{setSearch('');setSelectedId('');setView('summary');}}>Accéder au référentiel clients <ArrowRight size={14}/></button></section>
      </div>
    </section>}

    {(notifications.length > 0 || notificationError) && <section className="panel lcbft-notifications">
      <div className="panel-heading"><div><h3><Bell size={16}/> Notifications LCB-FT</h3><p>{notifications.filter(n => !n.read_at).length} notification(s) non lue(s)</p></div><button className="secondary-button" onClick={refreshNotifications} disabled={notificationsLoading}><RefreshCw size={13} className={notificationsLoading?'spin':''}/> Actualiser</button></div>
      {notificationError && <p className="lcbft-notification-error">{notificationError}</p>}
      <div className="lcbft-notification-list">{notifications.map(n => <div className={`lcbft-notification ${n.read_at ? 'is-read' : ''}`} key={n.id}>
        <div><strong>{n.title}</strong><p>{n.message}</p><small>{new Date(n.created_at).toLocaleString('fr-FR')}</small></div>
        {!n.read_at && <button className="secondary-button" onClick={() => markNotificationRead(n.id)}><Check size={14}/> Marquer comme lue</button>}
      </div>)}</div>
    </section>}

    {error && <div className="lcbft-error"><AlertCircle size={16}/>{error}</div>}
    {notice && <div className="lcbft-success"><CheckCircle2 size={16}/>{notice}</div>}

    <div className="lcbft-layout">
      <section className="panel lcbft-directory">
        <div className="panel-heading"><div><h3>Référentiel clients</h3><p>Sélectionnez un client pour consulter ou ouvrir son dossier.</p></div><span className="lcbft-count">{clients.length}</span></div>
        <div className="lcbft-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un client ou SIREN…"/></div>
        <div className="lcbft-client-list">
          {filtered.map(client => {
            const dossier = cases.find(x=>String(x.client_id)===String(client.id));
            return <button key={client.id} className={`lcbft-client ${String(selectedId)===String(client.id)?'active':''}`} onClick={()=>selectClient(client.id)}>
              <span className="lcbft-avatar">{(client.nom||'?').slice(0,1).toUpperCase()}</span>
              <span className="lcbft-client-name"><strong>{client.nom}</strong><small>{client.siren?`SIREN ${client.siren}`:`Réf. ${client.id}`}</small></span>
              {dossier?<span className={`lcbft-mini-status ${dossier.status}`}>{STATUS[dossier.status]||dossier.status}</span>:<span className="lcbft-no-case">Sans dossier</span>}
            </button>;
          })}
          {!filtered.length && <div className="empty-state"><UserRound size={22}/><strong>Aucun client trouvé</strong></div>}
        </div>
      </section>

      <section className="panel lcbft-detail">
        {!currentClient ? <div className="empty-state"><ShieldCheck size={28}/><strong>Sélectionnez un client</strong><span>Le dossier de conformité apparaîtra ici.</span></div> :
          <>
            <div className="lcbft-client-header"><div><div className="eyebrow">DOSSIER CLIENT</div><h2>{currentClient.nom}</h2><p>{currentClient.siren?`SIREN ${currentClient.siren}`:`Référence Novacab ${currentClient.id}`}</p></div>
              {selectedCase?<span className={`lcbft-status ${selectedCase.status}`}>{STATUS[selectedCase.status]||selectedCase.status}</span>:<span className="lcbft-status empty">Non ouvert</span>}
            </div>
            {!selectedCase ? <div className="lcbft-open-card"><div className="lcbft-open-icon"><FilePlus2 size={22}/></div><div><strong>Aucun dossier LCB-FT pour ce client</strong><p>Ouvrez un dossier pour commencer le questionnaire LCB-FT, la connaissance client et l’évaluation des risques.</p><button className="primary-button" onClick={()=>createCase(currentClient)} disabled={saving}><FilePlus2 size={15}/> {saving?'Création…':'Ouvrir le dossier LCB-FT'}</button></div></div> :
            view==='questionnaire' ? <QuestionnairePanel key={selectedCase.id} caseRow={selectedCase} client={currentClient} session={session} member={workspace?.member} dirtyRef={dirtyRef}
                onBack={()=>setView('summary')} onStatusChange={r=>{setQStatus(r?{status:r.status,versionNumber:r.versionNumber}:null); refreshNotifications();}}/> :
            view==='knowledge' ? <ClientKnowledgePanel key={selectedCase.id} caseRow={selectedCase} client={currentClient} session={session} onBack={()=>setView('summary')}/> :
            view==='risk' ? <RiskAssessmentPanel key={selectedCase.id} caseRow={selectedCase} client={currentClient} session={session} onBack={()=>setView('summary')} onSaved={loadCases}/> :
            view==='diligences' ? <DiligencesPanel key={selectedCase.id} caseRow={selectedCase} client={currentClient} session={session} onBack={()=>setView('summary')}/> :
            view==='operations' ? <SensitiveOperationsPanel key={selectedCase.id} caseRow={selectedCase} client={currentClient} session={session} onBack={()=>setView('summary')}/> :
            view==='confidential' && canAccessConfidentialDeclarations ? <ConfidentialDeclarationsPanel key={selectedCase.id} caseRow={selectedCase} client={currentClient} session={session} onBack={()=>setView('summary')}/> :
            view==='history' ? <CaseHistoryPanel key={selectedCase.id} caseRow={selectedCase} client={currentClient} session={session} onBack={()=>setView('summary')}/> :
            <>
              <div className="lcbft-summary-grid">
                <div className="lcbft-summary-card"><span><ShieldAlert size={15}/> Niveau de risque</span><strong>{RISK[selectedCase.risk_level]||'Non évalué'}</strong><small>À déterminer sur la base de l'analyse documentée</small></div>
                <div className="lcbft-summary-card"><span><Clock3 size={15}/> Dernière actualisation</span><strong>{selectedCase.last_reviewed_at?new Date(selectedCase.last_reviewed_at).toLocaleDateString('fr-FR'):'Non renseignée'}</strong><small>Mis à jour le {new Date(selectedCase.updated_at).toLocaleDateString('fr-FR')}</small></div>
              </div>
              <ExpertReportButton caseRow={selectedCase} client={currentClient}/>
              <SignedExpertReportArchive caseRow={selectedCase} client={currentClient}/>
              <div className="lcbft-section-title"><div><h3>Parcours de conformité</h3><p>Les rubriques sont activées progressivement.</p></div></div>
              <div className="lcbft-workstreams">
                <button className="lcbft-workstream is-link" onClick={()=>setView('questionnaire')}>
                  <span className="lcbft-work-icon"><ClipboardList size={17}/></span>
                  <span><strong>Questionnaire LCB-FT</strong><small>Réponses Oui / Non / N/A, commentaires, validation et révisions</small></span>
                  <em className={qStatus?`st-${qStatus.status}`:''}>{qStatus?`v${qStatus.versionNumber} · ${Q_STATUS[qStatus.status]?.label||qStatus.status}`:'À commencer'}</em>
                  <ArrowRight size={14}/>
                </button>
                <button className="lcbft-workstream is-link" onClick={()=>setView('risk')}>
                  <span className="lcbft-work-icon"><ShieldAlert size={17}/></span>
                  <span><strong>Évaluation des risques</strong><small>Facteurs documentés, décision professionnelle et historique</small></span>
                  <em>{selectedCase.risk_level && selectedCase.risk_level !== 'undetermined' ? RISK[selectedCase.risk_level] : 'À évaluer'}</em><ArrowRight size={14}/>
                </button>
                <button className="lcbft-workstream is-link" onClick={()=>setView('knowledge')}>
                  <span className="lcbft-work-icon"><UserRound size={17}/></span>
                  <span><strong>Connaissance client</strong><small>Identification, bénéficiaires effectifs, activité, justificatifs et vérifications</small></span>
                  <em>Ouvrir</em><ArrowRight size={14}/>
                </button>
                <button className="lcbft-workstream is-link" onClick={()=>setView('diligences')}><span className="lcbft-work-icon"><FileCheck2 size={17}/></span><span><strong>Diligences</strong><small>Contrôles, responsables, échéances et justificatifs</small></span><em>Ouvrir</em><ArrowRight size={14}/></button>
                <button className="lcbft-workstream is-link" onClick={()=>setView('operations')}><span className="lcbft-work-icon"><FileCheck2 size={17}/></span><span><strong>Opérations sensibles</strong><small>Analyse factuelle et suivi des événements atypiques</small></span><em>Ouvrir</em><ArrowRight size={14}/></button>{canAccessConfidentialDeclarations&&<button className="lcbft-workstream is-link cd-workstream" onClick={()=>setView('confidential')}><span className="lcbft-work-icon"><LockKeyhole size={17}/></span><span><strong>Espace confidentiel — déclarations de soupçon</strong><small>Accès restreint experts, associés et administrateurs habilités</small></span><em>Restreint</em><ArrowRight size={14}/></button>}<button className="lcbft-workstream is-link" onClick={()=>setView('history')}><span className="lcbft-work-icon"><History size={17}/></span><span><strong>Historique du dossier</strong><small>Journal chronologique des validations et modifications</small></span><em>Consulter</em><ArrowRight size={14}/></button>
              </div>
              <div className="lcbft-observations"><label htmlFor="lcbft-observations">Observations générales du dossier</label><textarea id="lcbft-observations" rows="4" value={observations} onChange={e=>setObservations(e.target.value)} placeholder="Saisissez les éléments factuels utiles à la connaissance du client…"/><div><small>Ne saisissez pas ici d'informations relatives à une éventuelle déclaration de soupçon.</small><button className="primary-button" onClick={saveObservations} disabled={saving}>{saving?'Enregistrement…':'Enregistrer les observations'}</button></div></div>
            </>}
          </>
        }
      </section>
    </div>
    <p className="lcbft-footnote">Outil d'aide à la conformité : le niveau de risque et les suites de vigilance sont déterminés et validés par les personnes compétentes du cabinet à partir du dossier documenté. Aucune cotation automatique n'est réalisée.</p>
  </div>;
}
