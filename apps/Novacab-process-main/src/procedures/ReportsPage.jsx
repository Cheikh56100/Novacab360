import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Building2, CalendarDays, CalendarClock, Download, FileBarChart2, Play, Printer, RefreshCw, ShieldCheck, Trash2, Users } from 'lucide-react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';
import { isLate, procedureProgress, summarizeProcedures, groupCount } from './dashboardMetrics';
import { REPORT_FREQUENCIES, dueSchedules, nextReportDate, reportPeriod } from './reportScheduling';
import { buildComprehensiveReport } from './comprehensiveReport';
import './reports.css';

const STATUS = { draft: 'Brouillon', in_progress: 'En cours', blocked: 'Bloquée', completed: 'Terminée', cancelled: 'Annulée', archived: 'Archivée', suspended: 'Suspendue (dossier non actif)' };
const isoToday = () => toLocalDateOnly();
const firstDayOfMonth = () => `${isoToday().slice(0, 8)}01`;
const fmtDate = value => value ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR') : '—';
const csvCell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
const safeFile = value => String(value || 'rapport').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const HIDDEN_REPORT_KEYS = new Set(['lcbft', 'maintien']);
const isHiddenReportBreakdown = key => /lcbft|questionnaire|diligence|maintenance/i.test(key);

export default function ReportsPage({ session, workspace, workspaceLoading = false, workspaceError = '', onRefreshWorkspace }) {
  const [rows, setRows] = useState([]);
  const [team, setTeam] = useState([]);
  const [moduleData, setModuleData] = useState({});
  const [moduleWarnings, setModuleWarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [kind, setKind] = useState('cabinet');
  const [from, setFrom] = useState(firstDayOfMonth());
  const [to, setTo] = useState(isoToday());
  const [client, setClient] = useState('');
  const [collaborator, setCollaborator] = useState('');
  const [includeDetails, setIncludeDetails] = useState(true);
  const [exportScope, setExportScope] = useState('general');
  const [schedules, setSchedules] = useState([]);
  const [runs, setRuns] = useState([]);
  const [portfolioId, setPortfolioId] = useState('');
  const [scheduleName, setScheduleName] = useState('Bilan mensuel du cabinet');
  const [scheduleKind, setScheduleKind] = useState('cabinet');
  const [frequency, setFrequency] = useState('monthly');
  const [scheduleScope, setScheduleScope] = useState('');
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const today = isoToday();

  async function load() {
    if (!supabase) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    setLoading(true); setError('');
    try {
      // Les données sont lues avec la session de l'utilisateur : les politiques RLS déterminent le périmètre.
      const [procedureResult, teamResult, lettersResult, missionResult, takeoverResult, closureResult, agoResult] = await Promise.all([
        supabase.from('pilotage_procedures').select('*,pilotage_procedure_steps(*)').order('created_at', { ascending: false }),
        supabase.rpc('pilotage_list_portfolio_collaborators_v2'),
        supabase.from('missions').select('id,client_id,status,created_at,updated_at,submitted_at,approved_at,signed_at'),
        supabase.from('novacab_missions').select('id,client_id,title,mission_type,execution_status,priority,start_date,due_date,details,created_at,updated_at').is('archived_at', null),
        supabase.from('pilotage_dossier_reprises').select('id,client_id,client_name,kind,status,details,created_at,updated_at'),
        supabase.from('pilotage_fins_mission').select('id,client_id,client_name,status,details,created_at,updated_at'),
        supabase.from('pilotage_ago_records').select('id,client_id,client_name,exercise_year,record,updated_at')
      ]);
      if (procedureResult.error) throw procedureResult.error;
      setRows(procedureResult.data || []);
      if (teamResult.error) throw new Error(`Correspondance des collaborateurs indisponible. Appliquez la migration 20261220_pilotage_active_client_coverage.sql : ${teamResult.error.message}`);
      setTeam(teamResult.data || []);
      const optionalResults = [
        ['letters', lettersResult], ['missions', missionResult],
        ['takeovers', takeoverResult], ['closures', closureResult], ['agoRecords', agoResult]
      ];
      const optionalData = {};
      const warnings = [];
      for (const [key, result] of optionalResults) {
        if (result.error) warnings.push(`${key} : ${result.error.message}`);
        else optionalData[key] = result.data || [];
      }
      optionalData.missions = (optionalData.missions || []).map(m => ({
        ...m,
        client_name: (workspace?.clients || []).find(c => String(c.id) === String(m.client_id))?.nom || 'Client',
        status: ({ a_demarrer: 'planned', en_cours: 'in_progress', en_attente: 'blocked', realisee: 'completed', controlee: 'completed', annulee: 'cancelled' })[m.execution_status] || m.execution_status,
      }));
      setModuleData(optionalData);
      setModuleWarnings(warnings);
      const [portfolioResult, scheduleResult, runResult] = await Promise.all([
        supabase.rpc('pilotage_current_portfolio_id'),
        supabase.from('pilotage_report_schedules').select('*').order('next_run_date'),
        supabase.from('pilotage_report_runs').select('*').order('generated_at', { ascending: false }).limit(20)
      ]);
      if (!portfolioResult.error) setPortfolioId(portfolioResult.data || '');
      if (!scheduleResult.error) setSchedules(scheduleResult.data || []);
      else setScheduleError(/relation .* does not exist|could not find the table/i.test(scheduleResult.error.message || '') ? 'Appliquez la migration 20261214_pilotage_scheduled_reports.sql pour activer la programmation.' : scheduleResult.error.message);
      if (!runResult.error) setRuns(runResult.data || []);
    } catch (e) {
      setError(/relation .* does not exist|could not find the table/i.test(e.message || '')
        ? 'Le moteur de procédures n’est pas installé. Vérifiez les migrations des phases 2 à 4.'
        : `Impossible de préparer les rapports : ${e.message}`);
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [session?.user?.id]);

  const clients = useMemo(() => [...new Set([...(workspace?.clients || []).map(item => item.nom), ...rows.map(row => row.client_name)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr')), [rows, workspace?.clients]);
  const people = useMemo(() => team.filter(p => p.team_member_id).map(p => ({ id: p.user_id ? String(p.user_id) : `team:${String(p.team_member_id)}`, name: p.display_name || 'Collaborateur' })), [team]);
  const novacabClients = workspace?.clients || [];
  const reportClients = kind === 'client' && client ? novacabClients.filter(item => item.nom === client) : novacabClients;
  const reportTeam = team;
  const comprehensive = useMemo(() => buildComprehensiveReport({ clients: reportClients, procedures: rows, collaborators: reportTeam, modules: moduleData, selectedCollaborator: kind === 'collaborateur' ? collaborator : '', today }), [reportClients, rows, reportTeam, moduleData, kind, collaborator, today]);
  const selectedName = people.find(p => p.id === collaborator)?.name || 'Collaborateur';
  const selectedClientIds = useMemo(() => {
    if (kind !== 'collaborateur' || !collaborator) return null;
    return new Set(comprehensive.dossierRows.map(item => String(item.id)));
  }, [kind, collaborator, comprehensive]);
  const invalidRange = Boolean(from && to && from > to);
  const reportRows = useMemo(() => rows.filter(row => {
    const created = row.created_at ? String(row.created_at).slice(0, 10) : '';
    if (from && (!created || created < from)) return false;
    if (to && (!created || created > to)) return false;
    if (kind === 'client' && client && row.client_name !== client) return false;
    if (kind === 'collaborateur' && collaborator) {
      const belongsByClient = row.client_id && selectedClientIds?.has(String(row.client_id));
      if (!belongsByClient && !( !row.client_id && row.owner_user_id === collaborator)) return false;
    }
    return true;
  }), [rows, from, to, kind, client, collaborator, selectedClientIds]);
  const stats = useMemo(() => summarizeProcedures(reportRows, today), [reportRows, today]);
  const byStatus = useMemo(() => groupCount(reportRows, 'status', v => STATUS[v] || v || 'Non renseigné'), [reportRows]);
  const byType = useMemo(() => groupCount(reportRows, 'category', v => v || 'Autre'), [reportRows]);
  const byClient = useMemo(() => groupCount(reportRows, 'client_name', v => v || 'Client non renseigné'), [reportRows]);
  const ebicsRows = useMemo(() => reportRows.filter(r => r.category === 'ebics' && r.ebics_bank_name), [reportRows]);
  const ebicsStats = useMemo(() => ({ total: ebicsRows.length, active: ebicsRows.filter(r => r.ebics_is_active !== false && r.ebics_bank_status !== 'removed').length, inactive: ebicsRows.filter(r => r.ebics_is_active === false || r.ebics_bank_status === 'removed').length, installed: ebicsRows.filter(r => r.ebics_is_active !== false && r.ebics_bank_status === 'validated').length, inProgress: ebicsRows.filter(r => r.ebics_is_active !== false && r.ebics_bank_status === 'in_progress').length, blocked: ebicsRows.filter(r => r.ebics_is_active !== false && r.ebics_bank_status === 'blocked').length }), [ebicsRows]);
  const byCollaborator = useMemo(() => { const ids = [...new Set(reportRows.map(r => r.owner_user_id || 'unassigned'))]; return ids.map(id => { const subset = reportRows.filter(r => (r.owner_user_id || 'unassigned') === id); const person = people.find(p => p.id === id); return { id, name: id === 'unassigned' ? 'Non attribué' : person?.name || 'Collaborateur non identifié', total: subset.length, completed: subset.filter(r => r.status === 'completed').length, active: subset.filter(r => ['draft','in_progress','blocked'].includes(r.status)).length, late: subset.filter(r => isLate(r, today)).length, ebics: subset.filter(r => r.category === 'ebics').length }; }).sort((a,b) => b.total-a.total); }, [reportRows, people, today]);
  const title = kind === 'client' ? `Rapport client — ${client || 'Tous les clients'}` : kind === 'collaborateur' ? `Rapport collaborateur — ${collaborator ? selectedName : 'Toute l’équipe'}` : 'Rapport de pilotage du cabinet';
  const ownerName = id => people.find(p => p.id === id)?.name || (id ? 'Collaborateur non identifié' : 'Non attribué');

  const due = useMemo(() => dueSchedules(schedules, today), [schedules, today]);

  async function createSchedule(event) {
    event.preventDefault();
    if (!supabase || !portfolioId || !scheduleName.trim()) return;
    setScheduleBusy(true); setScheduleError('');
    try {
      if (['client','collaborateur'].includes(scheduleKind) && !scheduleScope) throw new Error('Sélectionnez le périmètre demandé.');
      const payload = { portefeuille_id: portfolioId, name: scheduleName.trim(), report_kind: scheduleKind, scope_value: scheduleScope || null, frequency, include_details: includeDetails, next_run_date: nextReportDate(today, frequency), created_by: session?.user?.id };
      const { error: insertError } = await supabase.from('pilotage_report_schedules').insert(payload);
      if (insertError) throw insertError;
      setScheduleName('Bilan mensuel du cabinet');
      const { data, error: readError } = await supabase.from('pilotage_report_schedules').select('*').order('next_run_date');
      if (readError) throw readError;
      setSchedules(data || []);
    } catch (e) { setScheduleError(`Enregistrement impossible : ${e.message}`); }
    finally { setScheduleBusy(false); }
  }

  async function toggleSchedule(item) {
    setScheduleBusy(true); setScheduleError('');
    const { error: updateError } = await supabase.from('pilotage_report_schedules').update({ is_active: !item.is_active }).eq('id', item.id);
    if (updateError) setScheduleError(updateError.message);
    else setSchedules(prev => prev.map(x => x.id === item.id ? { ...x, is_active: !x.is_active } : x));
    setScheduleBusy(false);
  }

  async function deleteSchedule(item) {
    if (!window.confirm(`Supprimer la programmation « ${item.name} » ?`)) return;
    setScheduleBusy(true); setScheduleError('');
    const { error: deleteError } = await supabase.from('pilotage_report_schedules').delete().eq('id', item.id);
    if (deleteError) setScheduleError(deleteError.message);
    else setSchedules(prev => prev.filter(x => x.id !== item.id));
    setScheduleBusy(false);
  }

  async function generateScheduled(item) {
    setScheduleBusy(true); setScheduleError('');
    try {
      const period = reportPeriod(item.next_run_date, item.frequency);
      const scheduledClients = item.report_kind === 'client' && item.scope_value ? novacabClients.filter(clientRow => clientRow.nom === item.scope_value) : novacabClients;
      const scheduledTeamIds = new Set(team.filter(person => String(person.user_id) === String(item.scope_value || '')).map(person => String(person.team_member_id || '')));
      const scheduledClientIds = new Set(novacabClients.filter(clientRow => [clientRow.expertId, clientRow.chefMissionId, clientRow.responsableId, clientRow.collaborateurAssistantId].some(id => id && scheduledTeamIds.has(String(id)))).map(clientRow => String(clientRow.id)));
      const selected = rows.filter(r => {
        const created = String(r.created_at || '').slice(0, 10);
        const inPeriod = created >= period.from && created <= period.to;
        const inClientScope = item.report_kind !== 'client' || !item.scope_value || r.client_name === item.scope_value;
        const inCollaboratorScope = item.report_kind !== 'collaborateur' || !item.scope_value || (r.client_id ? scheduledClientIds.has(String(r.client_id)) : r.owner_user_id === item.scope_value);
        return inPeriod && inClientScope && inCollaboratorScope;
      });
      const comprehensiveSnapshot = buildComprehensiveReport({
        clients: scheduledClients, procedures: rows, collaborators: team, modules: moduleData,
        selectedCollaborator: item.report_kind === 'collaborateur' ? item.scope_value || '' : '', today,
      });
      const metrics = { ...summarizeProcedures(selected, period.to), comprehensive: comprehensiveSnapshot };
      const { error: runError } = await supabase.from('pilotage_report_runs').insert({ schedule_id: item.id, portefeuille_id: item.portefeuille_id, schedule_name: item.name, report_kind: item.report_kind, period_start: period.from, period_end: period.to, metrics, generated_by: session?.user?.id });
      if (runError) throw runError;
      const { error: updateError } = await supabase.from('pilotage_report_schedules').update({ next_run_date: nextReportDate(item.next_run_date, item.frequency) }).eq('id', item.id);
      if (updateError) throw updateError;
      const [scheduleResult, runResult] = await Promise.all([supabase.from('pilotage_report_schedules').select('*').order('next_run_date'), supabase.from('pilotage_report_runs').select('*').order('generated_at', { ascending: false }).limit(20)]);
      if (!scheduleResult.error) setSchedules(scheduleResult.data || []);
      if (!runResult.error) setRuns(runResult.data || []);
    } catch (e) { setScheduleError(`Génération impossible : ${e.message}`); }
    finally { setScheduleBusy(false); }
  }

  function exportCsv() {
    if (exportScope !== 'general') {
      const module = comprehensive.moduleStats.find(item => item.key === exportScope);
      const titleForScope = module?.label || 'Procédure';
      const header = ['Dossier', 'SIREN', 'Équipe dossier', 'Élément', 'Statut', 'Date / détail'];
      const lines = [];
      if (exportScope === 'ebics') {
        comprehensive.ebicsBanks.forEach(bank => lines.push([bank.client, bank.siren, bank.collaborator, bank.bank, bank.active ? (bank.status === 'validated' ? 'Installée' : bank.status === 'blocked' ? 'Bloquée' : bank.status === 'in_progress' ? 'En cours' : 'À faire') : 'Inactive / retirée', fmtDate(bank.activatedAt)]));
      } else {
        comprehensive.dossierRows.forEach(row => {
          const moduleRow = row.modules.find(item => item.key === exportScope);
          if (exportScope === 'lettres_mission') lines.push([row.name, row.siren, row.assignmentSummary || row.collaborator, titleForScope, row.letterStatus, '']);
          else if (['missions','reprises','fins_mission','age_ago'].includes(exportScope)) {
            const key = exportScope === 'missions' ? 'missions' : exportScope === 'reprises' ? 'takeovers' : exportScope === 'age_ago' ? 'ageAgo' : 'closures';
            (row[key] || []).forEach(item => lines.push([row.name, row.siren, row.assignmentSummary || row.collaborator, item.title || item.kind || titleForScope, item.status || 'Non renseigné', fmtDate(item.due_date || item.updated_at || item.created_at)]));
          } else if (moduleRow) lines.push([row.name, row.siren, row.assignmentSummary || row.collaborator, titleForScope, moduleRow.done ? 'Réalisé' : 'À traiter', '']);
        });
      }
      const csv = '\ufeff' + [header, ...lines].map(line => line.map(csvCell).join(';')).join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `${safeFile(titleForScope)}-${today}.csv`; a.click(); URL.revokeObjectURL(url);
      return;
    }
    const header = ['Section', 'Indicateur / Dossier', 'SIREN', 'Collaborateur', 'Procédure / Banque', 'Statut / Résultat', 'Réalisés', 'Restants', 'Total', 'Taux', 'Commentaire'];
    const lines = [];
    lines.push(['SYNTHÈSE', 'Dossiers actifs du périmètre', '', '', '', '', comprehensive.scopedDossierCount, '', comprehensive.scopedDossierCount, '', 'Données à la date d’édition']);
    lines.push(['SYNTHÈSE', 'Dossiers inactifs', '', '', '', '', comprehensive.statusCounts.inactive]);
    lines.push(['SYNTHÈSE', 'Dossiers en transfert', '', '', '', '', comprehensive.statusCounts.transfer]);
    comprehensive.moduleStats.filter(item => !HIDDEN_REPORT_KEYS.has(item.key)).forEach(item => lines.push(['PROCÉDURE', item.label, '', '', '', item.kind === 'coverage' ? 'Couverture dossier' : 'Volume activité', item.done, item.remaining, item.total, `${item.rate}%`, item.notConcerned ? `${item.notConcerned} non concernée(s), exclue(s) du calcul` : item.kind === 'activity' ? 'Volume de dossiers de travail, non un taux de couverture' : 'Dénominateur = dossiers actifs du périmètre']));
    Object.entries(comprehensive.moduleBreakdowns).filter(([section]) => !isHiddenReportBreakdown(section)).forEach(([section, values]) => values.forEach(value => lines.push(['RÉPARTITION STATUT', section, '', '', '', value.name, value.count])));
    comprehensive.collaborators.forEach(person => {
      person.modules.filter(module => !HIDDEN_REPORT_KEYS.has(module.key)).forEach(module => lines.push(['COLLABORATEUR', person.name, '', person.name, module.label, 'Couverture', module.done, module.remaining, module.total, `${module.rate}%`, `${person.dossierCount} dossier(s) actif(s)`]));
      lines.push(['COLLABORATEUR', person.name, '', person.name, 'Procédures génériques', 'Synthèse', person.procedures.completed, person.procedures.total-person.procedures.completed, person.procedures.total, '', `${person.procedures.blocked} bloquée(s), ${person.procedures.late} en retard, ${person.procedures.suspended} suspendue(s)`]);
    });
    comprehensive.ebicsBanks.forEach(bank => lines.push(['BANQUE EBICS', bank.client, bank.siren, bank.collaborator, bank.bank, bank.active ? bank.status : 'Inactive / retirée', '', '', '', '', fmtDate(bank.activatedAt)]));
    comprehensive.dossierRows.forEach(row => {
      row.modules.filter(module => !HIDDEN_REPORT_KEYS.has(module.key)).forEach(module => lines.push(['DOSSIER ACTIF', row.name, row.siren, row.assignmentSummary || row.collaborator, module.label, module.done ? 'Réalisé' : 'À traiter', '', '', '', '', '']));
    });
    comprehensive.excludedClients.forEach(row => lines.push(['HORS PÉRIMÈTRE', row.name, row.siren, '', '', row.status]));
    comprehensive.anomalies.forEach(item => lines.push(['ANOMALIE', item.title, '', '', '', item.count, '', '', '', '', item.dossiers.join(' | ')]));
    comprehensive.actionItems.forEach(item => lines.push(['PLAN D’ACTION', item.priority, '', '', '', item.text]));
    lines.push(['', '', '', '', '', '', '', '', '', '', '']);
    lines.push(['DÉTAIL PROCÉDURES', 'Client', '', 'Responsable', 'Type / Procédure', 'Statut', '', '', '', 'Avancement', 'Priorité / Créée / Échéance / Retard']);
    reportRows.forEach(row => lines.push(['DÉTAIL PROCÉDURES', row.client_name, '', ownerName(row.owner_user_id), row.title || row.category, STATUS[row.status] || row.status, '', '', '', `${procedureProgress(row)}%`, `${row.priority || ''} / ${fmtDate(row.created_at)} / ${fmtDate(row.due_date)} / ${isLate(row, today) ? 'Oui' : 'Non'}`]));
    const csv = '\ufeff' + [header, ...lines].map(line => line.map(csvCell).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = `${safeFile(title)}-${today}.csv`; a.click(); URL.revokeObjectURL(url);
  }

  return <div className="procedures-page reports-page">
    <div className="page-heading"><div><div className="eyebrow">ANALYSE & RESTITUTION</div><h1>Rapports personnalisés</h1><p>Préparez des synthèses périodiques du cabinet, des fiches client et des bilans individuels par collaborateur.</p></div><div className="proc-heading-actions"><button className="secondary-button" onClick={exportCsv} disabled={loading || (!reportRows.length && !comprehensive.dossierRows.length) || invalidRange}><Download size={15}/> Export Excel / CSV</button><button className="secondary-button" onClick={()=>window.print()} disabled={loading || invalidRange}><Printer size={15}/> Export PDF</button><button className="secondary-button" onClick={()=>{load();onRefreshWorkspace?.();}} disabled={loading || workspaceLoading}><RefreshCw size={15}/> Actualiser</button></div></div>

    <section className="panel reports-builder">
      <div className="reports-builder-title"><div className="reports-icon"><FileBarChart2 size={19}/></div><div><h3>Paramètres du rapport</h3><p>Choisissez le périmètre et la période à analyser.</p></div></div>
      <div className="reports-fields">
        <label><span>Type de rapport</span><select value={kind} onChange={e=>setKind(e.target.value)}><option value="cabinet">Synthèse du cabinet</option><option value="client">Fiche de pilotage client</option><option value="collaborateur">Bilan collaborateur</option></select></label>
        <label><span>Du</span><input type="date" value={from} max={to || undefined} onChange={e=>setFrom(e.target.value)}/></label>
        <label><span>Au</span><input type="date" value={to} min={from || undefined} onChange={e=>setTo(e.target.value)}/></label>
        {kind === 'client' && <label><span>Client</span><select value={client} onChange={e=>setClient(e.target.value)}><option value="">Tous les clients</option>{clients.map(name=><option key={name} value={name}>{name}</option>)}</select></label>}
        {kind === 'collaborateur' && <label><span>Collaborateur</span><select value={collaborator} onChange={e=>setCollaborator(e.target.value)}><option value="">Toute l’équipe</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      </div>
      <label className="reports-export-scope"><span>Contenu de l’export PDF / CSV</span><select value={exportScope} onChange={e=>setExportScope(e.target.value)}><option value="general">Rapport général — toutes les procédures</option><option value="ebics">Uniquement EBICS</option><option value="age_ago">Uniquement AGE / AGO</option><option value="box">Uniquement Box</option><option value="facturation_electronique">Uniquement facturation électronique</option><option value="lettres_mission">Uniquement lettres de mission</option><option value="missions">Uniquement missions opérationnelles</option><option value="reprises">Uniquement reprises de dossiers</option><option value="fins_mission">Uniquement fins de mission</option></select></label>
      <label className="reports-check"><input type="checkbox" checked={includeDetails} onChange={e=>setIncludeDetails(e.target.checked)}/> Inclure le détail des procédures dans le rapport imprimable</label>
      {invalidRange && <div className="proc-error"><AlertCircle size={15}/> La date de début doit précéder la date de fin.</div>}
    </section>

    <section className="panel scheduled-reports">
      <div className="reports-builder-title"><div className="reports-icon"><CalendarClock size={19}/></div><div><h3>Rapports programmés</h3><p>Planifiez des bilans mensuels, trimestriels ou annuels et conservez leur historique.</p></div></div>
      <form className="schedule-form" onSubmit={createSchedule}>
        <label><span>Nom de la programmation</span><input value={scheduleName} onChange={e=>setScheduleName(e.target.value)} required maxLength={120}/></label>
        <label><span>Rapport</span><select value={scheduleKind} onChange={e=>{setScheduleKind(e.target.value);setScheduleScope('');}}><option value="cabinet">Cabinet</option><option value="portefeuille">Portefeuille</option><option value="client">Client</option><option value="collaborateur">Collaborateur</option></select></label>
        <label><span>Fréquence</span><select value={frequency} onChange={e=>setFrequency(e.target.value)}>{Object.entries(REPORT_FREQUENCIES).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        {scheduleKind === 'client' && <label><span>Client</span><select value={scheduleScope} onChange={e=>setScheduleScope(e.target.value)} required><option value="">Choisir un client</option>{clients.map(name=><option key={name} value={name}>{name}</option>)}</select></label>}
        {scheduleKind === 'collaborateur' && <label><span>Collaborateur</span><select value={scheduleScope} onChange={e=>setScheduleScope(e.target.value)} required><option value="">Choisir un collaborateur</option>{people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>}
        <button className="primary-button" type="submit" disabled={scheduleBusy || !portfolioId}><CalendarClock size={15}/> Programmer</button>
      </form>
      <p className="schedule-note">Les programmations sont enregistrées dans le portefeuille connecté. Une échéance produit un instantané chiffré dans l’historique lorsqu’un utilisateur connecté lance sa génération. L’exécution réellement automatique en arrière-plan, la création de fichiers PDF/Excel sans intervention et leur envoi par e-mail nécessitent une fonction planifiée et un service de distribution côté serveur.</p>
      {scheduleError && <div className="proc-error"><AlertCircle size={15}/>{scheduleError}</div>}
      <div className="schedule-list"><h4>Échéances de génération ({due.length} à traiter)</h4>{schedules.length ? schedules.map(item=><div className="schedule-row" key={item.id}><div className="schedule-main"><strong>{item.name}</strong><span>{REPORT_FREQUENCIES[item.frequency]} · {item.report_kind} · prochaine échéance : {fmtDate(item.next_run_date)}</span></div><span className={`schedule-state ${item.is_active?'active':''}`}>{!item.is_active?'En pause':item.next_run_date<=today?'À générer':'Planifié'}</span><button className="secondary-button" onClick={()=>generateScheduled(item)} disabled={scheduleBusy || !item.is_active || item.next_run_date > today}><Play size={13}/> Générer</button><button className="icon-button" title={item.is_active?'Mettre en pause':'Réactiver'} onClick={()=>toggleSchedule(item)} disabled={scheduleBusy}>{item.is_active?'Ⅱ':'▶'}</button><button className="icon-button danger" title="Supprimer" onClick={()=>deleteSchedule(item)} disabled={scheduleBusy}><Trash2 size={14}/></button></div>) : <p className="schedule-empty">Aucune programmation enregistrée pour ce portefeuille.</p>}</div>
      <div className="schedule-list"><h4>Historique des rapports générés</h4>{runs.length ? <div className="schedule-history">{runs.map(run=><div className="schedule-history-row" key={run.id}><strong>{run.schedule_name}</strong><span>{fmtDate(run.period_start)} – {fmtDate(run.period_end)}</span><span>{run.metrics?.total ?? '—'} procédure(s) · {run.metrics?.completed ?? '—'} terminée(s)</span><small>Généré le {new Date(run.generated_at).toLocaleString('fr-FR')}</small></div>)}</div> : <p className="schedule-empty">Aucun rapport généré pour le moment.</p>}</div>
    </section>

    {error && <div className="proc-error"><AlertCircle size={16}/>{error}</div>}
    <article className="panel report-document">
      <header className="report-document-head"><div><div className="eyebrow">NOVACAB PROCESS · RAPPORT DE GESTION</div><h2>{exportScope === 'general' ? title : `${comprehensive.moduleStats.find(item => item.key === exportScope)?.label || 'Procédure'} — ${kind === 'client' ? client || 'Tous les clients' : kind === 'collaborateur' ? collaborator ? selectedName : 'Toute l’équipe' : 'Cabinet'}`}</h2><p>Période du {fmtDate(from)} au {fmtDate(to)} · Édité le {fmtDate(today)}</p></div><div className="report-document-mark"><ShieldCheck size={22}/><span>Données accessibles<br/>selon les droits Supabase</span></div></header>
      {loading ? <div className="proc-empty">Préparation des données…</div> : <>{exportScope !== 'general' ? <SpecializedReport scope={exportScope} comprehensive={comprehensive} includeDetails={includeDetails} /> : <div className="report-general-content">{workspaceLoading && <div className="report-context"><RefreshCw size={16}/> Synchronisation du référentiel clients Novacab…</div>}{workspaceError && <div className="report-context"><AlertCircle size={16}/> Référentiel Novacab indisponible : {workspaceError}</div>}
        <div className="report-kpis">
          <ReportKpi label="Procédures analysées" value={stats.total}/><ReportKpi label="Terminées" value={stats.completed}/><ReportKpi label="En cours" value={stats.active}/><ReportKpi label="En retard" value={stats.late}/><ReportKpi label="Bloquées" value={stats.blocked}/><ReportKpi label="Avancement moyen" value={`${stats.progress}%`}/>
        </div>
        <div className="report-secondary-kpis"><div><span>Taux de clôture</span><strong>{stats.completionRate}%</strong></div><div><span>Délai moyen de clôture</span><strong>{stats.averageDuration == null ? '—' : `${stats.averageDuration} jours`}</strong><small>{stats.durationSample} clôture(s) mesurée(s)</small></div><div><span>Échéances dépassées</span><strong>{stats.late}</strong><small>À la date du {fmtDate(today)}</small></div></div>
        <section className="report-special-section coverage-report-section">
          <div className="report-section-heading"><h3>Couverture des procédures sur les dossiers actifs — synthèse complète</h3><p>{kind === 'cabinet' ? 'Total du cabinet' : kind === 'client' ? 'Dossier sélectionné' : 'Périmètre du collaborateur'} · Calcul sur les dossiers actifs du référentiel Novacab. Chaque dossier ne compte qu’une fois par procédure ; les banques EBICS sont détaillées séparément.</p></div>
          <div className="report-secondary-kpis"><div><span>Dossiers actifs du périmètre</span><strong>{comprehensive.scopedDossierCount}</strong></div><div><span>Dossiers inactifs</span><strong>{comprehensive.statusCounts.inactive}</strong></div><div><span>Dossiers en transfert</span><strong>{comprehensive.statusCounts.transfer}</strong></div></div>
          <div className="proc-table-wrap"><table><thead><tr><th>Procédure / activité</th><th>Réalisés</th><th>Restants / ouverts</th><th>Non concernées</th><th>Total</th><th>Taux</th></tr></thead><tbody>{comprehensive.moduleStats.filter(item=>!HIDDEN_REPORT_KEYS.has(item.key)).map(item=><tr key={item.key}><td><strong>{item.label}</strong>{item.kind==='activity'&&<small>Volume d’enregistrements, pas couverture de dossiers</small>}</td><td>{item.done}</td><td>{item.remaining}</td><td>{item.notConcerned || 0}</td><td>{item.total}</td><td>{item.rate}%</td></tr>)}</tbody></table></div>
          {moduleWarnings.length > 0 && <div className="report-context"><AlertCircle size={16}/><span>Certains modules n’ont pas pu être lus avec les droits actuels ou ne sont pas installés. Le rapport ne leur attribue donc aucun résultat : {moduleWarnings.join(' · ')}</span></div>}
        </section>
        <section className="report-special-section">
          <div className="report-section-heading"><h3>Analyse détaillée par collaborateur — Charge et résultats par collaborateur</h3><p>Détail par collaborateur : un ratio par procédure, calculé sur les dossiers actifs rattachés au collaborateur.</p></div>
          <div className="report-collaborator-grid">{comprehensive.collaborators.map(person=><article className="report-collaborator-card" key={person.id}><header><strong>{person.name}</strong><span>{person.dossierCount} dossier(s) actif(s)</span></header>{person.roleCounts?.length ? <div className="report-collaborator-roles">{person.roleCounts.map(role=><span key={role.role}>{role.label} : <b>{role.count}</b></span>)}</div> : null}<div className="report-collaborator-modules">{person.modules.filter(module=>!HIDDEN_REPORT_KEYS.has(module.key)).map(module=><div key={module.key}><span>{module.label}</span><strong>{module.done}/{module.total}</strong><small>{module.rate}%</small></div>)}</div><footer><span>Procédures : <b>{person.procedures.total}</b></span><span>Terminées : <b>{person.procedures.completed}</b></span><span>Bloquées : <b>{person.procedures.blocked}</b></span><span>En retard : <b>{person.procedures.late}</b></span></footer></article>)}</div>
          {kind==='collaborateur' && collaborator && comprehensive.selectedCollaborator && <div className="report-context"><Users size={16}/><span>Rapport individuel de <strong>{comprehensive.selectedCollaborator.name}</strong> : {comprehensive.selectedCollaborator.dossierCount} dossier(s) actif(s), {comprehensive.selectedCollaborator.procedures.total} procédure(s), {comprehensive.selectedCollaborator.procedures.completed} terminée(s), {comprehensive.selectedCollaborator.procedures.blocked} bloquée(s) et {comprehensive.selectedCollaborator.procedures.late} en retard.</span></div>}
        </section>
        <div className="report-analysis-grid"><ReportGroup title="Répartition par statut des procédures" rows={byStatus}/><ReportGroup title="Répartition par type" rows={byType}/><ReportGroup title="Lettres de mission" rows={comprehensive.moduleBreakdowns.letterStatus}/><ReportGroup title="Missions opérationnelles" rows={comprehensive.moduleBreakdowns.missionStatus}/><ReportGroup title="Reprises de dossiers" rows={comprehensive.moduleBreakdowns.takeoverStatus}/><ReportGroup title="Fins de mission" rows={comprehensive.moduleBreakdowns.closureStatus}/>{kind === 'cabinet' && <ReportGroup title="Volume par client" rows={byClient.slice(0, 8)}/>}</div>
        <section className="report-special-section">
          <div className="report-section-heading"><h3>Répartition EBICS par banque</h3><p>Analyse bancaire distincte du taux de couverture, qui reste calculé par dossier.</p></div>
          <div className="report-ebics-kpis"><div><span>Banques suivies</span><strong>{comprehensive.ebicsBanks.length}</strong></div><div><span>Actives</span><strong>{comprehensive.ebicsBanks.filter(row=>row.active).length}</strong></div><div><span>Non actives / retirées</span><strong>{comprehensive.ebicsBanks.filter(row=>!row.active).length}</strong></div><div><span>Installées</span><strong>{comprehensive.ebicsBanks.filter(row=>row.active&&row.status==='validated').length}</strong></div><div><span>En cours</span><strong>{comprehensive.ebicsBanks.filter(row=>row.active&&row.status==='in_progress').length}</strong></div><div><span>Bloquées</span><strong>{comprehensive.ebicsBanks.filter(row=>row.active&&row.status==='blocked').length}</strong></div></div>
          {comprehensive.ebicsBanks.length ? <div className="proc-table-wrap"><table><thead><tr><th>Dossier</th><th>SIREN</th><th>Collaborateur</th><th>Banque</th><th>Statut</th><th>Activation</th></tr></thead><tbody>{comprehensive.ebicsBanks.map((bank,index)=><tr key={`${bank.client}-${bank.bank}-${index}`}><td>{bank.client}</td><td>{bank.siren||'—'}</td><td>{bank.collaborator}</td><td>{bank.bank}</td><td>{bank.active ? (bank.status==='validated'?'Installée':bank.status==='blocked'?'Bloquée':bank.status==='in_progress'?'En cours':'À faire') : 'Inactive / retirée'}</td><td>{fmtDate(bank.activatedAt)}</td></tr>)}</tbody></table></div> : <p className="report-no-data">Aucune ligne EBICS dans le périmètre sélectionné.</p>}
        </section>
        <section className="report-special-section">
          <div className="report-section-heading"><h3>Liste nominative des dossiers actifs</h3><p>{comprehensive.dossierRows.length} dossier(s) avec statut de chaque procédure, SIREN et équipe dossier (expert, chef de mission, collaborateur et assistant).</p></div>
          {includeDetails && comprehensive.dossierRows.length ? <div className="report-dossier-grid">{comprehensive.dossierRows.map(row=><article className="report-dossier-card" key={row.id}><header><div><strong>{row.name}</strong><span className="report-siren">SIREN {row.siren||'—'}</span></div><span className="report-dossier-owner">{row.assignmentSummary || row.collaborator}</span></header><div className="report-dossier-modules">{row.modules.filter(module=>!HIDDEN_REPORT_KEYS.has(module.key)).slice(0,3).map(module=><span key={module.key} className={module.done?'is-done':'is-pending'}>{module.label} : {module.done?'Réalisé':'À traiter'}</span>)}<span>Lettre : {row.letterStatus}</span></div><footer><span>Missions <b>{row.missions.length}</b></span><span>Reprises <b>{row.takeovers.length}</b></span><span>Fins de mission <b>{row.closures.length}</b></span><span>Retards <b>{row.lateCount}</b></span></footer></article>)}</div> : <p className="report-no-data">Activez « Inclure le détail » pour afficher les dossiers nominativement.</p>}
        </section>
        <section className="report-special-section">
          <div className="report-section-heading"><h3>Anomalies et points de vigilance</h3><p>Contrôles automatiques sur les dossiers actifs et les données consultables.</p></div>
          {comprehensive.anomalies.length ? comprehensive.anomalies.map(item=><div className="report-context" key={item.title}><AlertCircle size={16}/><span><strong>{item.title} : {item.count}</strong>{includeDetails && item.dossiers.length ? ` — ${item.dossiers.join(', ')}` : ''}</span></div>) : <p className="report-no-data">Aucune anomalie détectée par les contrôles disponibles.</p>}
        </section>
        <section className="report-special-section">
          <div className="report-section-heading"><h3>Plan d’action recommandé</h3><p>Priorisation calculée à partir des écarts de couverture.</p></div>
          {comprehensive.actionItems.length ? <div className="proc-table-wrap"><table><thead><tr><th>Priorité</th><th>Action</th></tr></thead><tbody>{comprehensive.actionItems.map((item,index)=><tr key={`${item.text}-${index}`}><td>{item.priority}</td><td>{item.text}</td></tr>)}</tbody></table></div> : <p className="report-no-data">Aucune action prioritaire détectée.</p>}
        </section>
        {comprehensive.excludedClients.length > 0 && <section className="report-special-section"><div className="report-section-heading"><h3>Dossiers hors périmètre</h3><p>{comprehensive.excludedClients.length} dossier(s) inactif(s), en transfert ou avec un autre statut, exclus des ratios de couverture.</p></div>{includeDetails ? <div className="proc-table-wrap"><table><thead><tr><th>Dossier</th><th>SIREN</th><th>Statut</th></tr></thead><tbody>{comprehensive.excludedClients.map((row,index)=><tr key={`${row.name}-${index}`}><td>{row.name}</td><td>{row.siren||'—'}</td><td>{row.status}</td></tr>)}</tbody></table></div> : <p className="report-no-data">Détail nominatif masqué.</p>}</section>}
                {kind === 'client' && client && <div className="report-context"><Building2 size={17}/><span>Ce rapport porte sur les procédures rattachées au client <strong>{client}</strong> dans le périmètre consultable par votre compte.</span></div>}
        {kind === 'collaborateur' && collaborator && <div className="report-context"><Users size={17}/><span>Ce bilan porte sur les procédures attribuées à <strong>{selectedName}</strong>. Les étapes affectées individuellement ne sont pas comptabilisées comme procédures distinctes.</span></div>}
        {includeDetails && <section className="report-detail"><div className="report-detail-heading"><div><h3>Détail des procédures</h3><p>{reportRows.length} ligne(s) correspondant aux critères sélectionnés</p></div></div>{reportRows.length ? <div className="proc-table-wrap"><table><thead><tr><th>Client / procédure</th><th>Type</th><th>Responsable</th><th>Statut</th><th>Échéance</th><th>Avancement</th></tr></thead><tbody>{reportRows.map(r=><tr key={r.id}><td><strong>{r.client_name || 'Client non renseigné'}</strong><small>{r.title || 'Procédure sans titre'}</small></td><td>{r.category || '—'}</td><td>{ownerName(r.owner_user_id)}</td><td>{STATUS[r.status] || r.status || '—'}</td><td>{fmtDate(r.due_date)}</td><td>{procedureProgress(r)}%</td></tr>)}</tbody></table></div> : <div className="proc-empty">Aucune procédure pour cette sélection.</div>}</section>}
        <footer className="report-footnote">Rapport généré à partir des données accessibles à la session connectée, sous contrôle des règles RLS. Les ratios de couverture sont calculés à la date d’édition sur les dossiers Novacab actifs ; la période sélectionnée filtre les indicateurs de procédures par date de création. Les volumes de reprises, fins de mission et missions opérationnelles sont des activités enregistrées et ne sont pas assimilés à un taux de couverture.</footer>
      </div>}</>}
    </article>
  </div>;
}

function SpecializedReport({ scope, comprehensive, includeDetails }) {
  const module = comprehensive.moduleStats.find(item => item.key === scope);
  const label = module?.label || 'Procédure';
  const dossiers = comprehensive.dossierRows;
  const coverage = module?.kind === 'coverage';
  const activityKey = scope === 'missions' ? 'missions' : scope === 'reprises' ? 'takeovers' : scope === 'fins_mission' ? 'closures' : scope === 'age_ago' ? 'ageAgo' : '';
  const activityRows = activityKey ? dossiers.flatMap(dossier => (dossier[activityKey] || []).map(item => ({ dossier, item }))) : [];
  const banks = scope === 'ebics' ? comprehensive.ebicsBanks : [];
  const statusLabel = status => ({ validated: 'Installée', completed: 'Terminée', in_progress: 'En cours', blocked: 'Bloquée', draft: 'À faire', suspended: 'Suspendue', cancelled: 'Annulée', archived: 'Archivée', not_applicable: 'Non concernée' }[status] || status || 'Non renseigné');
  return <div className="report-specialized-export">
    <div className="report-section-heading"><h3>Rapport dédié — {label}</h3><p>{coverage ? 'Couverture calculée sur les dossiers actifs du périmètre. Chaque dossier est compté une seule fois.' : 'Volume d’activité enregistré pour cette procédure. Les volumes ne sont pas assimilés à un taux de couverture.'}</p></div>
    <div className="report-kpis report-specialized-kpis">
      <ReportKpi label={coverage ? 'Dossiers concernés' : 'Éléments enregistrés'} value={module?.total || 0}/>
      {scope === 'age_ago' && <ReportKpi label="Non concernées (SCI, etc.)" value={module?.notConcerned || 0}/>}
      <ReportKpi label="Réalisés / terminés" value={module?.done || 0}/>
      <ReportKpi label={coverage ? 'À traiter' : 'Restants / ouverts'} value={module?.remaining || 0}/>
      <ReportKpi label="Taux" value={`${module?.rate || 0}%`}/>
      {scope === 'ebics' && <><ReportKpi label="Banques suivies" value={banks.length}/><ReportKpi label="Banques actives" value={banks.filter(item=>item.active).length}/></>}
    </div>
    {scope === 'ebics' ? <>
      <div className="report-section-heading"><h3>Détail des banques EBICS</h3><p>{banks.length} banque(s) recensée(s), avec un suivi distinct par dossier.</p></div>
      {includeDetails && banks.length ? <div className="proc-table-wrap"><table><thead><tr><th>Dossier</th><th>SIREN</th><th>Collaborateur</th><th>Banque</th><th>Statut</th><th>Activation</th></tr></thead><tbody>{banks.map((bank,index)=><tr key={`${bank.client}-${bank.bank}-${index}`}><td>{bank.client}</td><td className="report-siren-cell">{bank.siren || '—'}</td><td>{bank.collaborator}</td><td>{bank.bank}</td><td>{bank.active ? statusLabel(bank.status) : 'Inactive / retirée'}</td><td>{bank.activatedAt ? new Date(`${String(bank.activatedAt).slice(0,10)}T12:00:00`).toLocaleDateString('fr-FR') : '—'}</td></tr>)}</tbody></table></div> : <p className="report-no-data">Aucune banque EBICS dans le périmètre.</p>}
    </> : activityKey ? <>
      <div className="report-section-heading"><h3>Détail des activités</h3><p>{activityRows.length} élément(s) enregistré(s), dont {activityRows.filter(row => row.item.status === 'not_applicable').length} non concerné(s), exclus des volumes à traiter.</p></div>
      {includeDetails && activityRows.length ? <div className="proc-table-wrap"><table><thead><tr><th>Dossier</th><th>SIREN</th><th>Collaborateur</th><th>Élément</th><th>Statut</th><th>Échéance</th></tr></thead><tbody>{activityRows.map(({dossier,item},index)=><tr key={`${dossier.id}-${item.id || index}`}><td>{dossier.name}</td><td className="report-siren-cell">{dossier.siren || '—'}</td><td>{dossier.assignmentSummary || dossier.collaborator}</td><td>{item.title || item.kind || label}</td><td>{statusLabel(item.status)}</td><td>{item.due_date || item.created_at ? new Date(`${String(item.due_date || item.created_at).slice(0,10)}T12:00:00`).toLocaleDateString('fr-FR') : '—'}</td></tr>)}</tbody></table></div> : <p className="report-no-data">Aucune activité dans le périmètre.</p>}
    </> : <>
      <div className="report-section-heading"><h3>État par dossier actif</h3><p>{dossiers.length} dossier(s) dans le périmètre du rapport.</p></div>
      {includeDetails && dossiers.length ? <div className="proc-table-wrap"><table><thead><tr><th>Dossier</th><th>SIREN</th><th>Équipe dossier</th><th>Statut / informations</th><th>Complément</th></tr></thead><tbody>{dossiers.map(row=>{
        const item = row.modules.find(entry=>entry.key===scope);
        let state = item ? (item.done ? 'Réalisé' : 'À traiter') : 'Non renseigné';
        let extra = '';
        if (scope === 'lettres_mission') state = row.letterStatus;
        return <tr key={row.id}><td>{row.name}</td><td className="report-siren-cell">{row.siren || '—'}</td><td>{row.assignmentSummary || row.collaborator}</td><td>{state}</td><td>{extra}</td></tr>;
      })}</tbody></table></div> : <p className="report-no-data">Activez « Inclure le détail » pour afficher les dossiers.</p>}
    </>}
    <footer className="report-footnote">Rapport limité à la procédure {label}. Données accessibles à la session connectée et soumises aux règles RLS. Les ratios de couverture sont calculés sur les dossiers actifs ; les volumes d’activité sont présentés séparément.</footer>
  </div>;
}

function ReportKpi({label,value}) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function ReportGroup({title,rows}) { if (!rows?.length) return null; const max = Math.max(1,...rows.map(r=>r.count)); return <section className="report-group"><h3>{title}</h3>{rows.length ? rows.map(r=><div className="report-group-row" key={r.name}><span title={r.name}>{r.name}</span><div><i style={{width:`${Math.max(2,r.count/max*100)}%`}}/></div><b>{r.count}</b></div>) : <p>Aucune donnée.</p>}</section>; }
