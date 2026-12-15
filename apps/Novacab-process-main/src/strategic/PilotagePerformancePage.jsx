import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, CalendarDays, CheckCircle2, ClipboardList, Download, Plus, RefreshCw, Users, Wallet, X } from 'lucide-react';
import { supabase } from '../supabase';
import { calculateClientHealthScore } from '../clients/clientHealthScore';
import { buildClientRiskRows } from '../clients/clientRiskInsights';
import { toLocalDateOnly } from './dateOnly';
import { canManagePilotageActions, canUpdatePilotageAction } from './permissions';
import { inspectClientAssignments } from '../assignments/access';

const euro = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Number(n || 0));
const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR') : '—';
const norm = value => String(value || '').trim();
const CATEGORY = { client_dissatisfaction: 'Insatisfaction client', novacab_initiative: 'À l’initiative du cabinet', other: 'Autres motifs', unknown: 'Motif à renseigner' };
const STATUS = { a_traiter: 'À faire', en_cours: 'En cours', en_attente: 'En attente', termine: 'Terminée', annulee: 'Annulée' };
const PRIORITY = { basse: 'Basse', normale: 'Normale', haute: 'Haute', urgente: 'Urgente' };
const blankAction = { title: '', description: '', source_kpi: 'manual', priority: 'normale', status: 'a_traiter', assigned_to: '', due_at: '', client_id: '' };

function categoryFromClosure(row) {
  const d = row?.details || {};
  if (Object.keys(CATEGORY).includes(d.departure_category)) return d.departure_category;
  // Ne pas assimiler une simple demande client à une insatisfaction.
  if (d.reason === 'cabinet_decision') return 'novacab_initiative';
  if (['non_renewal', 'cessation', 'other'].includes(d.reason)) return 'other';
  return 'unknown';
}
function downloadExcel(title, headers, rows, filename) {
  const esc = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Rapport"><Table><Row><Cell><Data ss:Type="String">${esc(title)}</Data></Cell></Row><Row>${headers.map(h=>`<Cell><Data ss:Type="String">${esc(h)}</Data></Cell>`).join('')}</Row>${rows.map(row=>`<Row>${row.map(v=>`<Cell><Data ss:Type="${typeof v==='number'?'Number':'String'}">${esc(v)}</Data></Cell>`).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`;
  const url = URL.createObjectURL(new Blob([xml], {type:'application/vnd.ms-excel;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=filename.endsWith('.xls')?filename:`${filename}.xls`;a.click();URL.revokeObjectURL(url);
}
function printPdf(title, headers, rows) {
  const esc = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const win=window.open('','_blank','width=1100,height=800');
  if(!win) { alert('Autorisez les fenêtres contextuelles pour générer le PDF.'); return; }
  win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:12px Arial;color:#243447;padding:32px}h1{font-size:22px}p{color:#65758b}table{width:100%;border-collapse:collapse;margin-top:22px}th{background:#eaf0f6;text-align:left}td,th{border:1px solid #dce3eb;padding:8px}tr{break-inside:avoid}@page{size:A4 landscape;margin:14mm}</style></head><body><h1>${esc(title)}</h1><p>Novacab Process · Généré le ${new Date().toLocaleString('fr-FR')}</p><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`);
  win.document.close();
}

export default function PilotagePerformancePage({ workspace, session }) {
  const portfolio = String(workspace?.member?.portefeuilleId || '');
  const [closures, setClosures] = useState([]);
  const [actions, setActions] = useState([]);
  const [team, setTeam] = useState([]);
  const [budgetRows, setBudgetRows] = useState([]);
  const [clientProfiles, setClientProfiles] = useState([]);
  const [clientHealthHistory, setClientHealthHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const [period, setPeriod] = useState('year');
  const [from, setFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [to, setTo] = useState(toLocalDateOnly());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [overviewDrilldown, setOverviewDrilldown] = useState('');
  const [actionsDrillFilter, setActionsDrillFilter] = useState('all');
  const [synthesisFilter, setSynthesisFilter] = useState('all');
  const [synthesisSearch, setSynthesisSearch] = useState('');
  const [exportScope, setExportScope] = useState('global');
  const [exportPerson, setExportPerson] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankAction);

  const clients = workspace?.clients || [];
  const canManageActions = canManagePilotageActions(workspace?.member);
  const canUpdateAction = action => canUpdatePilotageAction(workspace?.member, action, session?.user?.id);
  const assignmentIssues = useMemo(() => inspectClientAssignments(clients, team), [clients, team]);
  const clientById = useMemo(() => new Map(clients.map(c => [String(c.id), c])), [clients]);
  const clientRiskRows = useMemo(() => buildClientRiskRows(clients, clientProfiles, clientHealthHistory), [clients, clientProfiles, clientHealthHistory]);
  const riskByClientId = useMemo(() => new Map(clientRiskRows.map(row => [String(row.id), row])), [clientRiskRows]);
  const criticalRiskRows = clientRiskRows.filter(row => row.risk === 'critical');
  const highRiskRows = clientRiskRows.filter(row => row.risk === 'high');
  const watchRiskRows = clientRiskRows.filter(row => row.risk === 'watch');
  const incompleteRiskRows = clientRiskRows.filter(row => row.risk === 'incomplete');
  const goodRiskRows = clientRiskRows.filter(row => row.risk === 'good');
  const deterioratingRiskRows = clientRiskRows.filter(row => row.trend === 'deteriorating');
  const evaluatedRiskRows = clientRiskRows.filter(row => row.score.score !== null);
  const averageClientScore = evaluatedRiskRows.length ? evaluatedRiskRows.reduce((sum,row) => sum + row.score.score, 0) / evaluatedRiskRows.length : null;

  async function load() {
    if (!portfolio) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [c, a, t, b, p, h] = await Promise.all([
        supabase.from('pilotage_fins_mission').select('id,client_id,client_name,details,status,created_at,updated_at').eq('portefeuille_id', portfolio),
        supabase.from('pilotage_action_plans').select('*').eq('portefeuille_id', portfolio).order('created_at', { ascending: false }),
        supabase.from('team').select('id,nom,role,statut').eq('portefeuille_id', portfolio).order('nom'),
        supabase.from('process_client_budgets').select('client_id,budget_year,annual_total_ht').eq('portefeuille_id', portfolio).order('budget_year', { ascending: false }),
        supabase.from('pilotage_client_profiles').select('client_id,relationship').eq('portefeuille_id', portfolio),
        supabase.from('pilotage_client_health_history').select('client_id,health_profile,created_at').eq('portefeuille_id', portfolio).order('created_at', { ascending: true })
      ]);
      if (c.error) throw c.error;
      if (a.error) throw a.error;
      if (t.error) throw t.error;
      if (b.error) throw b.error;
      if (p.error) throw p.error;
      setClosures(c.data || []); setActions(a.data || []);
      setBudgetRows(b.data || []); setClientProfiles(p.data || []);
      setClientHealthHistory(h.error ? [] : (h.data || []));
      setHistoryError(h.error ? 'Historique des évaluations indisponible : appliquez la migration 20261201_pilotage_client_health_history.sql.' : '');
      setTeam((t.data || []).filter(x => String(x.statut || 'actif').toLowerCase() === 'actif'));
    } catch (e) {
      setError(`Chargement incomplet : ${e.message || 'erreur inconnue'}. Vérifiez que la migration Pilotage & Performance a été appliquée.`);
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [portfolio]);

  const departureRows = useMemo(() => {
    const rows = new Map();
    // Source prioritaire : dossier de fin de mission documenté.
    closures.forEach(row => {
      const d = row.details || {};
      const client = clientById.get(String(row.client_id));
      const date = norm(d.effective_date || client?.dateSortie);
      if (!date || !row.client_id) return;
      rows.set(String(row.client_id), {
        id: String(row.client_id), name: row.client_name || client?.nom || 'Client sans nom', date,
        category: categoryFromClosure(row), cdm: client?.chefMissionName || 'Non attribué',
        fees: 0, source: 'closure'
      });
    });
    // Reprise des sorties historiques visibles dans le référentiel. Les motifs inconnus restent inconnus.
    clients.forEach(client => {
      const date = norm(client.dateSortie);
      if (!date || rows.has(String(client.id))) return;
      rows.set(String(client.id), {
        id: String(client.id), name: client.nom || 'Client sans nom', date, category: 'unknown',
        cdm: client.chefMissionName || 'Non attribué',
        fees: 0, source: 'client_history'
      });
    });
    return [...rows.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [closures, clients, clientById]);

  const filtered = useMemo(() => departureRows.filter(r => r.date >= from && r.date <= to), [departureRows, from, to]);
  const previousRows = useMemo(() => {
    const start = new Date(`${from}T12:00:00`), end = new Date(`${to}T12:00:00`);
    const days = Math.max(1, Math.round((end - start) / 86400000) + 1);
    const prevEnd = new Date(start); prevEnd.setDate(prevEnd.getDate() - 1);
    const prevStart = new Date(prevEnd); prevStart.setDate(prevStart.getDate() - days + 1);
    const a = toLocalDateOnly(prevStart), b = toLocalDateOnly(prevEnd);
    return departureRows.filter(r => r.date >= a && r.date <= b);
  }, [departureRows, from, to]);
  const budgetByClient = useMemo(() => {
    const map = new Map();
    filtered.forEach(row => {
      const year = Number(row.date.slice(0, 4));
      const candidates = budgetRows.filter(b => String(b.client_id) === row.id && Number(b.budget_year) <= year)
        .sort((a, b) => Number(b.budget_year) - Number(a.budget_year));
      map.set(row.id, candidates.length ? Number(candidates[0].annual_total_ht || 0) : 0);
    });
    return map;
  }, [filtered, budgetRows]);
  const countCategory = key => filtered.filter(r => r.category === key).length;
  const feesLost = filtered.reduce((sum, r) => sum + (budgetByClient.get(r.id) || 0), 0);
  const rate = clients.length ? filtered.length / clients.length * 100 : 0;
  const delta = filtered.length - previousRows.length;

  function setQuickPeriod(value) {
    setPeriod(value);
    const now = new Date();
    if (value === 'year') setFrom(`${now.getFullYear()}-01-01`);
    if (value === 'quarter') { const q = Math.floor(now.getMonth() / 3) * 3; setFrom(toLocalDateOnly(new Date(now.getFullYear(), q, 1))); }
    if (value === 'month') setFrom(toLocalDateOnly(new Date(now.getFullYear(), now.getMonth(), 1)));
    setTo(toLocalDateOnly(now));
  }
  function openNew(source = 'manual', title = '', clientId = '') {
    if (!canManageActions) { setError('La création des plans d’action est réservée aux experts, directeurs et chefs de mission.'); return; }
    setEditing(null); setForm({ ...blankAction, source_kpi: source, title, client_id: clientId }); setShowForm(true); setNotice('');
  }
  function openEdit(action) { if (!canManageActions) { setError('La modification des plans d’action est réservée aux profils de pilotage.'); return; } setEditing(action); setForm({ ...blankAction, ...action }); setShowForm(true); setNotice(''); }
  async function saveAction(e) {
    e.preventDefault();
    if (!canManageActions) { setError('Vous ne disposez pas des droits nécessaires pour gérer les plans d’action.'); return; } setNotice(''); setError('');
    const payload = { ...form, portefeuille_id: portfolio, updated_by: session?.user?.id };
    if (!norm(payload.title)) { setError('Le titre de l’action est obligatoire.'); return; }
    try {
      let result;
      if (editing) {
        const { data, error: e1 } = await supabase.from('pilotage_action_plans').update(payload).eq('id', editing.id).eq('portefeuille_id', portfolio).select('*').single();
        if (e1) throw e1; result = data;
        await supabase.from('pilotage_action_events').insert({ portefeuille_id: portfolio, action_id: result.id, event_type: 'updated', description: 'Action modifiée', created_by: session?.user?.id });
      } else {
        const { data, error: e1 } = await supabase.from('pilotage_action_plans').insert({ ...payload, created_by: session?.user?.id }).select('*').single();
        if (e1) throw e1; result = data;
        await supabase.from('pilotage_action_events').insert({ portefeuille_id: portfolio, action_id: result.id, event_type: 'created', description: 'Action créée', created_by: session?.user?.id });
      }
      setActions(old => editing ? old.map(x => x.id === result.id ? result : x) : [result, ...old]);
      setShowForm(false); setNotice('Action enregistrée.');
    } catch (e1) { setError(e1.message || 'Enregistrement impossible.'); }
  }
  async function updateStatus(action, status) {
    if (!canUpdateAction(action)) { setError('Vous ne pouvez modifier que les actions qui vous sont affectées ou que vous avez créées.'); return; }
    setError(''); setNotice('');
    const { data, error: e } = await supabase.from('pilotage_action_plans').update({ status, updated_by: session?.user?.id }).eq('id', action.id).eq('portefeuille_id', portfolio).select('*').single();
    if (e) { setError(e.message); return; }
    setActions(old => old.map(x => x.id === action.id ? data : x));
    await supabase.from('pilotage_action_events').insert({ portefeuille_id: portfolio, action_id: action.id, event_type: 'status_changed', description: `Statut modifié : ${STATUS[status] || status}`, created_by: session?.user?.id });
  }
  const pending = actions.filter(a => !['termine', 'annulee'].includes(a.status));
  const overdue = pending.filter(a => a.due_at && a.due_at < toLocalDateOnly());
  const completedActions = actions.filter(a => a.status === 'termine');
  const visibleActions = actions.filter(a => actionsDrillFilter === 'open' ? !['termine','annulee'].includes(a.status) : actionsDrillFilter === 'overdue' ? !['termine','annulee'].includes(a.status) && a.due_at && a.due_at < toLocalDateOnly() : actionsDrillFilter === 'done' ? a.status === 'termine' : true);
  const departureDrillRows = filtered.filter(r => overviewDrilldown === 'dissatisfaction' ? r.category === 'client_dissatisfaction' : overviewDrilldown === 'cabinet' ? r.category === 'novacab_initiative' : overviewDrilldown === 'to_qualify' ? ['unknown','other'].includes(r.category) : true);
  const openDepartureDrill = filter => { setOverviewDrilldown(filter); setActiveTab('overview'); };
  const openActionsDrill = filter => { setActionsDrillFilter(filter); setActiveTab('actions'); };
  const cdmNames = [...new Set([...departureRows.map(r=>r.cdm), ...actions.map(a=>team.find(t=>String(t.id)===String(a.assigned_to))?.nom).filter(Boolean)])].sort();
  const selectedPersonName = team.find(t=>String(t.id)===String(exportPerson))?.nom || exportPerson;
  const reportDepartures = exportScope==='cdm' ? filtered.filter(r=>r.cdm===exportPerson) : filtered;
  const reportActions = exportScope==='collaborateur' ? actions.filter(a=>String(a.assigned_to)===String(exportPerson)) : actions;
  const reportTitle = exportScope==='cdm' ? `Pilotage CDM - ${exportPerson}` : exportScope==='collaborateur' ? `Activité collaborateur - ${selectedPersonName}` : 'Synthèse Pilotage & Performance';
  function reportData() {
    if (exportScope==='collaborateur') return {
      headers:['Action','Description','Priorité','Statut','Échéance','Client'],
      rows:reportActions.map(a=>[a.title,a.description,PRIORITY[a.priority]||a.priority,STATUS[a.status]||a.status,dateLabel(a.due_at),clientById.get(String(a.client_id))?.nom||''])
    };
    return {
      headers:['Client','Date de départ','Motif','CDM','Honoraires annuels estimés'],
      rows:reportDepartures.map(r=>[r.name,dateLabel(r.date),CATEGORY[r.category],r.cdm,euro(budgetByClient.get(r.id)||0)])
    };
  }
  function exportReport(format) {
    const {headers,rows}=reportData();
    if(format==='excel') downloadExcel(reportTitle,headers,rows,`Novacab-${exportScope}-${toLocalDateOnly()}.xls`);
    else printPdf(reportTitle,headers,rows);
  }

  const filteredSynthesisClients = clients.filter(c => {
    const r = riskByClientId.get(String(c.id));
    const q = synthesisSearch.trim().toLocaleLowerCase('fr');
    const matchesSearch = !q || [c.nom, c.raison_sociale, c.chefMissionName, c.collaborateurName, c.code].some(v => String(v || '').toLocaleLowerCase('fr').includes(q));
    const matchesFilter = synthesisFilter === 'all'
      || (synthesisFilter === 'critical' && r?.risk === 'critical')
      || (synthesisFilter === 'watch' && ['high', 'watch'].includes(r?.risk))
      || (synthesisFilter === 'deteriorating' && r?.trend === 'deteriorating')
      || (synthesisFilter === 'incomplete' && r?.risk === 'incomplete')
      || (synthesisFilter === 'good' && r?.risk === 'good')
      || (synthesisFilter === 'evaluated' && r?.score?.score !== null);
    return matchesSearch && matchesFilter;
  });

  return <div className="pp-page">
    <style>{`.pp-page{max-width:1480px;margin:0 auto;padding:10px 0 44px;color:#203449}.pp-hero{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:24px 28px;border-radius:18px;background:linear-gradient(115deg,#153653 0%,#1d5872 58%,#247b83 100%);color:#fff;margin-bottom:18px;box-shadow:0 12px 28px #173b5d20}.pp-hero h1{font-size:27px;margin:5px 0;letter-spacing:-.03em}.pp-hero p{margin:0;color:#d9edf0;font-size:12px}.pp-hero .pp-muted{color:#c6e0e5}.pp-panel{background:#fff;border:1px solid #e3eaf0;border-radius:16px;padding:20px;margin:14px 0;box-shadow:0 5px 18px #183b5d0a}.pp-muted{color:#738397;font-size:12px;line-height:1.55}.pp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px}.pp-kpi{border:1px solid #e2eaf0;border-radius:13px;padding:16px;background:linear-gradient(145deg,#fff,#f8fbfc)}.pp-kpi-button{display:block;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer;transition:border-color .16s,background .16s,transform .16s}.pp-kpi-button:hover{border-color:#9fc8c9;background:#f2f9f8;transform:translateY(-1px)}.pp-kpi-button:focus-visible{outline:3px solid #67aeb3;outline-offset:2px}.pp-kpi-button[aria-pressed=true],.pp-kpi-button.is-active{border-color:#237a80;background:#eaf5f4;box-shadow:inset 0 0 0 1px #237a80}.pp-kpi-button small{display:block}.pp-kpi span{display:block;color:#718297;font-size:11px}.pp-kpi strong{display:block;font-size:28px;margin:6px 0;color:#1c4058}.pp-kpi small{font-size:10px;color:#8291a2}.pp-toolbar{display:flex;gap:9px;align-items:center;flex-wrap:wrap}.pp-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #d8e2e9;background:#fff;color:#29445a;border-radius:9px;padding:9px 12px;font-weight:700;font-size:11px;cursor:pointer;transition:.18s}.pp-btn:hover{border-color:#6b9da7;background:#f3f9f9}.pp-btn.primary{background:#176b73;color:#fff;border-color:#176b73}.pp-input{border:1px solid #d8e2e9;border-radius:8px;padding:9px;background:#fff;color:#203449;font:inherit;font-size:12px}.pp-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid #e2eaf0;padding:0 2px 12px;margin:12px 0 18px}.pp-tab{border:0;background:transparent;color:#718397;padding:10px 14px;border-radius:9px;font-weight:700;font-size:12px;cursor:pointer}.pp-tab:hover{background:#f1f7f8;color:#1c5964}.pp-tab.active{background:#e2f1f0;color:#155d66;box-shadow:inset 0 0 0 1px #c9e5e2}.pp-table{width:100%;border-collapse:collapse;font-size:12px}.pp-table th,.pp-table td{text-align:left;padding:11px 9px;border-bottom:1px solid #e9eef2;vertical-align:top}.pp-table th{font-size:10px;color:#718397;text-transform:uppercase;letter-spacing:.05em}.pp-chip{display:inline-block;border-radius:20px;padding:5px 9px;background:#edf3f5;color:#466174;font-size:10px;font-weight:700}.pp-formgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pp-field{display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700}.pp-field input,.pp-field select,.pp-field textarea{width:100%;box-sizing:border-box}.pp-field textarea{min-height:75px}.pp-error{background:#fff1ef;color:#9d3d32;padding:10px;border-radius:8px;font-size:12px;margin:10px 0}.pp-ok{background:#edf8f1;color:#276b48;padding:10px;border-radius:8px;font-size:12px;margin:10px 0}.pp-export{display:grid;grid-template-columns:1.2fr 1fr 1fr auto auto;gap:10px;align-items:end}.pp-export label{display:flex;flex-direction:column;gap:5px;font-size:10px;color:#718397;font-weight:700}.pp-synthesis-panel{padding:22px}.pp-section-heading{display:flex;justify-content:space-between;align-items:center;gap:18px;margin-bottom:18px}.pp-section-heading h2{font-size:20px;letter-spacing:-.025em;color:#1c3e55;margin:5px 0}.pp-section-heading p{margin:0;max-width:850px}.pp-eyebrow{font-size:9px;letter-spacing:.14em;font-weight:800;color:#26818a}.pp-synthesis-count{min-width:76px;height:68px;border:0;border-radius:13px;background:#eaf4f4;color:#17636c;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;font:inherit}.pp-synthesis-count:hover{background:#d9eceb}.pp-synthesis-count:focus-visible{outline:3px solid #67aeb3;outline-offset:2px}.pp-synthesis-count strong{font-size:23px;line-height:1.1}.pp-synthesis-count span{font-size:10px;font-weight:700}.pp-synthesis-legend{display:flex;gap:18px;flex-wrap:wrap;padding:11px 14px;margin-bottom:14px;background:#f7fafb;border:1px solid #e8eef1;border-radius:10px;color:#607488;font-size:10px;font-weight:650}.pp-synthesis-legend span{display:flex;align-items:center;gap:7px}.pp-dot{width:8px;height:8px;border-radius:50%;display:inline-block}.pp-dot.good{background:#23956f}.pp-dot.watch{background:#d99a32}.pp-dot.danger{background:#d65b50}.pp-dot.neutral{background:#94a3b2}.pp-client-list{display:grid;gap:10px}.pp-client-card{border:1px solid #e2eaf0;border-radius:13px;background:#fff;overflow:hidden;transition:border-color .18s,box-shadow .18s}.pp-client-card:hover{border-color:#b8d2d6;box-shadow:0 5px 16px #1a58640c}.pp-client-card[open]{border-color:#9fc8c9;box-shadow:0 7px 20px #1a586410}.pp-client-summary{list-style:none;display:grid;grid-template-columns:minmax(230px,1.5fr) minmax(150px,.8fr) minmax(130px,.7fr) 78px;align-items:center;gap:18px;padding:14px 17px;cursor:pointer}.pp-client-summary::-webkit-details-marker{display:none}.pp-client-identity{display:flex;align-items:center;gap:12px;min-width:0}.pp-client-avatar{width:36px;height:36px;flex:0 0 36px;border-radius:11px;background:linear-gradient(145deg,#e1f0ef,#edf4f7);color:#216a70;display:grid;place-items:center;font-size:14px;font-weight:800}.pp-client-identity strong{display:block;color:#203d52;font-size:12px;line-height:1.4}.pp-client-identity span:not(.pp-client-avatar){display:block;color:#8291a0;font-size:10px;margin-top:3px}.pp-client-meta{display:flex;align-items:center;gap:10px}.pp-status{display:inline-flex;align-items:center;border-radius:20px;padding:5px 9px;font-size:9px;font-weight:800;white-space:nowrap}.pp-status.good{background:#e7f5ef;color:#18734f}.pp-status.watch{background:#fff4df;color:#98630c}.pp-status.danger{background:#ffebe8;color:#b33d32}.pp-status.neutral{background:#edf1f4;color:#687b8b}.pp-score{display:flex;align-items:baseline;gap:3px;color:#1d465b;white-space:nowrap}.pp-score strong{font-size:18px;letter-spacing:-.04em}.pp-score span{font-size:9px;color:#8493a1}.pp-completion>div:first-child{display:flex;justify-content:space-between;gap:8px;color:#7a8a99;font-size:9px;margin-bottom:6px}.pp-completion strong{color:#38576a;font-size:10px}.pp-progress{height:5px;background:#edf1f3;border-radius:8px;overflow:hidden}.pp-progress i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#3b9b91,#6dbb9e)}.pp-expand-label{color:#718797;font-size:10px;font-weight:700;text-align:right;white-space:nowrap}.pp-chevron{display:inline-block;margin-left:4px;color:#287a80;font-size:15px;transition:transform .18s}.pp-client-card[open] .pp-chevron{transform:rotate(180deg)}.pp-client-details{border-top:1px solid #e8eef1;background:linear-gradient(180deg,#fbfdfd,#fff);padding:17px}.pp-detail-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.pp-detail-block{border:1px solid #e8eef1;border-radius:10px;padding:12px 13px;background:#fff;min-width:0}.pp-detail-block h4{display:flex;align-items:center;gap:8px;margin:0 0 10px;color:#24475b;font-size:11px}.pp-detail-block h4 span{display:grid;place-items:center;width:22px;height:22px;border-radius:7px;background:#eaf3f3;color:#23737a;font-size:9px}.pp-detail-block dl{display:grid;grid-template-columns:minmax(90px,.9fr) minmax(0,1.1fr);gap:7px 10px;margin:0}.pp-detail-block dt{color:#8593a0;font-size:10px}.pp-detail-block dd{margin:0;color:#3b5365;font-size:10px;font-weight:700;overflow-wrap:anywhere}.pp-detail-block p{margin:0;color:#536b7b;font-size:10px;line-height:1.7}.pp-cdm-score{font-size:18px;font-weight:800;color:#1c6971}.pp-cdm-comment{margin-top:7px!important;padding:8px;background:#f4f8f8;border-radius:7px}.pp-client-footnote{margin-top:12px;padding:10px 12px;border-radius:9px;background:#f4f8f9;color:#748694;font-size:10px;line-height:1.6}.pp-client-footnote strong{color:#496477}.pp-empty{padding:28px;text-align:center;color:#8392a0;font-size:12px}@media(max-width:900px){.pp-grid{grid-template-columns:repeat(2,1fr)}.pp-export{grid-template-columns:1fr 1fr}.pp-hero{display:block}.pp-formgrid{grid-template-columns:1fr}.pp-table-wrap{overflow:auto}.pp-client-summary{grid-template-columns:minmax(0,1fr) auto;gap:10px}.pp-client-meta{justify-content:flex-end}.pp-completion{grid-column:1/2;max-width:240px}.pp-expand-label{grid-column:2;grid-row:2}.pp-detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.pp-page{padding:4px 0 28px}.pp-panel{padding:14px;border-radius:13px}.pp-section-heading{align-items:flex-start}.pp-synthesis-count{min-width:58px;height:58px}.pp-synthesis-legend{gap:9px}.pp-client-summary{padding:12px;grid-template-columns:1fr auto}.pp-client-meta{grid-column:1/2;justify-content:flex-start}.pp-completion{grid-column:1/2;width:100%}.pp-expand-label{grid-column:2;grid-row:3;align-self:end}.pp-detail-grid{grid-template-columns:1fr}.pp-hero h1{font-size:23px}}`}</style>
    <header className="pp-hero"><div><div className="pp-muted">NOVACAB PROCESS · COCKPIT DE DIRECTION</div><h1>Pilotage & Performance</h1><p>Mesurer, comprendre, décider et suivre les actions.</p></div><button className="pp-btn" onClick={load} disabled={loading}><RefreshCw size={14}/> Actualiser les données</button></header>
    {error && <div className="pp-error">{error}</div>}{notice && <div className="pp-ok">{notice}</div>}
    <nav className="pp-tabs">
      {[['overview','Vue générale'],['clients_synthesis','Synthèse clients'],['cdm','Analyse CDM'],['collaborators','Collaborateurs'],['actions','Plans d’action']].map(([id,label])=><button key={id} className={`pp-tab ${activeTab===id?'active':''}`} onClick={()=>setActiveTab(id)}>{label}</button>)}
    </nav>
    <section className="pp-panel">
      <div className="pp-toolbar" style={{justifyContent:'space-between',marginBottom:14}}><div><strong>Filtres d’analyse</strong><div className="pp-muted">Les périodes s'appliquent aux indicateurs et aux départs clients.</div></div><div className="pp-toolbar"><button className="pp-btn" onClick={()=>setQuickPeriod('month')}>Mois</button><button className="pp-btn" onClick={()=>setQuickPeriod('quarter')}>Trimestre</button><button className="pp-btn" onClick={()=>setQuickPeriod('year')}>Année</button></div></div>
      <div className="pp-toolbar"><label className="pp-muted">Du <input className="pp-input" type="date" value={from} onChange={e=>{setPeriod('custom');setFrom(e.target.value);}}/></label><label className="pp-muted">Au <input className="pp-input" type="date" value={to} onChange={e=>{setPeriod('custom');setTo(e.target.value);}}/></label></div>
    </section>
    {activeTab==='overview' && <>
      <div className="pp-grid">
        <button type="button" className={`pp-kpi pp-kpi-button ${overviewDrilldown==='all'?'is-active':''}`} aria-pressed={overviewDrilldown==='all'} onClick={()=>openDepartureDrill('all')}><span>Départs sur la période</span><strong>{filtered.length}</strong><small>{delta>0?'+':''}{delta} vs période précédente · voir les dossiers</small></button>
        <button type="button" className={`pp-kpi pp-kpi-button ${overviewDrilldown==='dissatisfaction'?'is-active':''}`} aria-pressed={overviewDrilldown==='dissatisfaction'} onClick={()=>openDepartureDrill('dissatisfaction')}><span>Insatisfaction client</span><strong>{countCategory('client_dissatisfaction')}</strong><small>Motifs qualifiés · voir les dossiers</small></button>
        <button type="button" className={`pp-kpi pp-kpi-button ${overviewDrilldown==='cabinet'?'is-active':''}`} aria-pressed={overviewDrilldown==='cabinet'} onClick={()=>openDepartureDrill('cabinet')}><span>Initiative cabinet</span><strong>{countCategory('novacab_initiative')}</strong><small>Motifs qualifiés · voir les dossiers</small></button>
        <button type="button" className={`pp-kpi pp-kpi-button ${overviewDrilldown==='to_qualify'?'is-active':''}`} aria-pressed={overviewDrilldown==='to_qualify'} onClick={()=>openDepartureDrill('to_qualify')}><span>Motifs à qualifier</span><strong>{countCategory('unknown')+countCategory('other')}</strong><small>{countCategory('unknown')} sans motif renseigné · voir les dossiers</small></button>
        <button type="button" className={`pp-kpi pp-kpi-button ${overviewDrilldown==='fees'?'is-active':''}`} aria-pressed={overviewDrilldown==='fees'} onClick={()=>openDepartureDrill('fees')}><span>Honoraires annuels estimés perdus</span><strong>{euro(feesLost)}</strong><small>Dernier budget annuel disponible · détail</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={activeTab==='actions'&&actionsDrillFilter==='open'} onClick={()=>openActionsDrill('open')}><span>Actions ouvertes</span><strong>{pending.length}</strong><small>À faire, en cours ou en attente · voir les actions</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={activeTab==='actions'&&actionsDrillFilter==='overdue'} onClick={()=>openActionsDrill('overdue')}><span>Actions en retard</span><strong>{overdue.length}</strong><small>Échéance dépassée · voir les actions</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={activeTab==='actions'&&actionsDrillFilter==='done'} onClick={()=>openActionsDrill('done')}><span>Actions terminées</span><strong>{completedActions.length}</strong><small>Depuis la création du registre · voir les actions</small></button>
      </div>
      {overviewDrilldown && <section className="pp-panel pp-drilldown-panel"><div className="pp-toolbar" style={{justifyContent:'space-between',marginBottom:12}}><div><strong>{overviewDrilldown==='dissatisfaction'?'Départs pour insatisfaction client':overviewDrilldown==='cabinet'?'Départs à l’initiative du cabinet':overviewDrilldown==='to_qualify'?'Départs à qualifier':'Détail des départs sur la période'}</strong><p className="pp-muted">{departureDrillRows.length} dossier(s) · période {dateLabel(from)} au {dateLabel(to)}</p></div><button type="button" className="pp-btn" onClick={()=>setOverviewDrilldown('')}>Fermer le détail</button></div><div className="pp-table-wrap"><table className="pp-table"><thead><tr><th>Client</th><th>Date de départ</th><th>Motif</th><th>CDM</th><th>Honoraires estimés</th></tr></thead><tbody>{departureDrillRows.map(row=><tr key={row.id}><td><strong>{row.name}</strong></td><td>{dateLabel(row.date)}</td><td>{CATEGORY[row.category]||CATEGORY.unknown}</td><td>{row.cdm}</td><td>{euro(budgetByClient.get(row.id)||0)}</td></tr>)}{!departureDrillRows.length&&<tr><td colSpan="5">Aucun départ ne correspond à cet indicateur sur la période sélectionnée.</td></tr>}</tbody></table></div></section>}
      
      <section className="pp-panel"><div className="pp-toolbar" style={{justifyContent:'space-between'}}><div><strong>Qualité des affectations clients</strong><p className="pp-muted">Contrôle des identifiants de collaborateurs et des anciennes affectations par nom.</p></div><strong className="pp-chip">{assignmentIssues.length} anomalie(s)</strong></div>{assignmentIssues.length>0?<div className="pp-table-wrap"><table className="pp-table"><thead><tr><th>Client</th><th>Rôle</th><th>Affectation relevée</th><th>Anomalie</th></tr></thead><tbody>{assignmentIssues.slice(0,30).map((issue,index)=><tr key={`${issue.clientId}-${issue.role}-${index}`}><td>{issue.clientName}</td><td>{issue.role}</td><td>{issue.assignedName||issue.assignedId||'—'}</td><td>{issue.issue==='id_unknown'?'Identifiant absent de l’annuaire':issue.issue==='member_inactive'?'Collaborateur inactif':issue.issue==='name_mismatch'?`Nom différent de l’annuaire (${issue.directoryName||'nom non renseigné'})`:issue.issue==='ambiguous_name'?'Nom correspondant à plusieurs membres':'Ancienne affectation par nom à rapprocher'}</td></tr>)}</tbody></table></div>:<p className="pp-muted">Aucune anomalie détectée sur les affectations visibles.</p>}</section><section className="pp-panel"><strong>Points d’attention</strong><div className="pp-grid" style={{marginTop:12}}><div><span className="pp-chip">{countCategory('unknown')} motifs à compléter</span><p className="pp-muted">Fiabiliser les raisons des départs historiques.</p></div><div><span className="pp-chip">{overdue.length} actions en retard</span><p className="pp-muted">Relancer les responsables et ajuster les échéances.</p></div><div><span className="pp-chip">{team.filter(t=>!actions.some(a=>String(a.assigned_to)===String(t.id))).length} collaborateurs sans action</span><p className="pp-muted">Vue indicative du registre d'actions.</p></div></div></section>
    </>}
    {activeTab==='clients_synthesis' && <section className="pp-panel pp-synthesis-panel">
      <div className="pp-section-heading"><div><span className="pp-eyebrow">PORTEFEUILLE CLIENTS</span><h2>Synthèse de la situation des clients</h2><p className="pp-muted">Une lecture claire de l’organisation, du comportement du dirigeant, des obligations, de la relation avec le cabinet et de la fiabilité de chaque dossier.</p></div><button type="button" className="pp-synthesis-count" onClick={()=>{setSynthesisFilter('all');setSynthesisSearch('');}} title="Afficher tous les dossiers"><strong>{clients.length}</strong><span>dossiers · tout voir</span></button></div>
      <div className="pp-grid pp-synthesis-risk-overview">
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={synthesisFilter==='critical'} onClick={()=>setSynthesisFilter('critical')}><span>Risque élevé</span><strong>{criticalRiskRows.length}</strong><small>Criticité forte · ouvrir les dossiers</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={synthesisFilter==='watch'} onClick={()=>setSynthesisFilter('watch')}><span>Vigilance</span><strong>{highRiskRows.length + watchRiskRows.length}</strong><small>Vigilance renforcée ou à surveiller</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={synthesisFilter==='deteriorating'} onClick={()=>setSynthesisFilter('deteriorating')}><span>Dégradation</span><strong>{deterioratingRiskRows.length}</strong><small>Baisse d’au moins 0,50 point</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={synthesisFilter==='incomplete'} onClick={()=>setSynthesisFilter('incomplete')}><span>À compléter</span><strong>{incompleteRiskRows.length}</strong><small>Évaluation insuffisante ou absente</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={synthesisFilter==='good'} onClick={()=>setSynthesisFilter('good')}><span>Situation satisfaisante</span><strong>{goodRiskRows.length}</strong><small>Dossiers sans risque identifié</small></button>
        <button type="button" className="pp-kpi pp-kpi-button" aria-pressed={synthesisFilter==='evaluated'} onClick={()=>setSynthesisFilter('evaluated')}><span>Fiabilité moyenne</span><strong>{averageClientScore===null?'—':averageClientScore.toFixed(2).replace('.',',')}</strong><small>{evaluatedRiskRows.length} évalué(s) sur {clients.length} · cliquer pour voir</small></button>
      </div>
      <div className="pp-toolbar pp-synthesis-toolbar" style={{justifyContent:'space-between',margin:'14px 0'}}><label className="pp-field" style={{minWidth:240,flex:'1 1 260px'}}><span>Rechercher un client ou un CDM</span><input className="pp-input" type="search" value={synthesisSearch} onChange={e=>setSynthesisSearch(e.target.value)} placeholder="Nom du client, code ou CDM…"/></label><div className="pp-toolbar"><span className="pp-chip">{filteredSynthesisClients.length} dossier(s) affiché(s) · {synthesisFilter==='all'?'Tous les dossiers':({critical:'Risque élevé',watch:'Vigilance',deteriorating:'En dégradation',incomplete:'À compléter',good:'Situation satisfaisante',evaluated:'Évaluations renseignées'}[synthesisFilter])}</span><button type="button" className="pp-btn" onClick={()=>{setSynthesisFilter('all');setSynthesisSearch('');}}>Réinitialiser</button></div></div>
      {historyError && <div className="pp-error">{historyError} La situation actuelle et l’indice restent disponibles ; l’évolution historique sera affichée lorsque la migration sera installée.</div>}
      <div className="pp-synthesis-legend"><span><i className="pp-dot good"/> Très fiable / fiable</span><span><i className="pp-dot watch"/> Vigilance</span><span><i className="pp-dot danger"/> Risque élevé</span><span><i className="pp-dot neutral"/> À compléter</span></div>
      <div className="pp-client-list">{filteredSynthesisClients.map(c=>{
        const risk=riskByClientId.get(String(c.id));
        const h=clientProfiles.find(x=>String(x.client_id)===String(c.id))?.relationship?.healthProfile||{};
        const d=h.director||{},o=h.organization||{},a=h.accounting||{},f=h.financial||{},co=h.compliance||{};
        const score=calculateClientHealthScore(h);
        const labels={tres_implique:'Très impliqué',implique:'Impliqué',peu_implique:'Peu impliqué',delegue:'Délègue',tres_rapide:'Très rapide',correcte:'Correcte',lente:'Lente',tres_lente:'Très lente',respecte:'Respectés',parfois:'Parfois',rarement:'Rarement',non_respecte:'Non respectés',equipe_dediee:'Équipe dédiée',personne_identifiee:'Personne identifiée',dirigeant_seul:'Dirigeant seul',aucune:'Aucun relais',autonome:'Autonome',partielle:'Partielle',dependante:'Dépendante',bien_organisee:'Bien organisée',moyenne:'Moyenne',peu_organisee:'Peu organisée',desorganisee:'Désorganisée',toujours_temps:'Toujours à temps',souvent_temps:'Souvent à temps',irreguliere:'Irrégulière',tres_tardive:'Très tardive',complete:'Complètes',quelques_manquants:'Quelques manquants',souvent_incomplete:'Incomplètes',rapide:'Rapide',a_jour:'À jour',retards_occasionnels:'Retards ponctuels',retards_frequents:'Retards fréquents',impayes:'Impayés',non_concerne:'Non concerné',non_verifie:'Non vérifié',retards:'En retard',non_declare:'Manquantes',saine:'Saine',vigilance:'Vigilance',fragile:'Fragile',critique:'Critique',tres_bonne:'Très bonne',bonne:'Bonne',difficile:'Difficile'};
        const val=v=>labels[v]||'Non renseigné';
        const pay=items=>items.map(([key,label])=>co[key]?`${label} : ${val(co[key])}`:null).filter(Boolean).join(' · ')||'Non renseigné';
        const scoreTone=score.score===null?'neutral':score.score>=3.7?'good':score.score>=2.8?'watch':'danger';
        const situation=score.score===null?'À compléter':score.score>=4.5?'Très fiable':score.score>=3.7?'Fiable':score.score>=2.8?'Vigilance':'Risque élevé';
        const manager=[d.name,d.function].filter(Boolean).join(' · ')||'Dirigeant non renseigné';
        const meter=Math.max(0,Math.min(100,score.completion||0));
        return <details className="pp-client-card" key={c.id}>
          <summary className="pp-client-summary">
            <div className="pp-client-identity"><span className="pp-client-avatar">{(c.nom||c.raison_sociale||'C').trim().slice(0,1).toUpperCase()}</span><div><strong>{c.nom||c.raison_sociale||'Client'}</strong><span>{manager}</span></div></div>
            <div className="pp-client-meta"><span className={`pp-status ${scoreTone}`}>{situation}</span><div className="pp-score" aria-label="Indice / 5"><strong>{score.score===null?'—':score.score.toFixed(2).replace('.',',')}</strong><span>/ 5</span></div></div>
            <div className="pp-completion"><div><span>Fiche renseignée</span><strong>{meter}%</strong></div><div className="pp-progress"><i style={{width:`${meter}%`}}/></div></div>
            <span className="pp-expand-label">Détails <span className="pp-chevron">⌄</span></span>
          </summary>
          <div className="pp-client-details">
            <section className="pp-panel pp-client-risk-summary">
              <div className="pp-toolbar" style={{justifyContent:'space-between',alignItems:'flex-start'}}>
                <div><strong>Situation et points de vigilance</strong><p className="pp-muted">Synthèse des facteurs déclarés et de leur évolution historique.</p></div>
                <span className="pp-chip">{risk ? ({critical:'Risque élevé',high:'Vigilance renforcée',watch:'À surveiller',incomplete:'À compléter',good:'Satisfaisant'}[risk.risk]||'À évaluer') : 'À évaluer'}</span>
              </div>
              {risk && <div className="pp-risk-detail-grid" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginTop:12}}>
                <div><span className="pp-muted">Évolution</span><strong>{risk.trend==='deteriorating'?`En baisse (${risk.delta.toFixed(2).replace('.',',')})`:risk.trend==='improving'?`En amélioration (+${risk.delta.toFixed(2).replace('.',',')})`:risk.trend==='stable'?'Stable':'Historique en constitution'}</strong></div>
                <div><span className="pp-muted">Renseignement</span><strong>{risk.score.completion}%</strong></div>
                <div><span className="pp-muted">Facteurs à vérifier</span><strong>{risk.factors.length?risk.factors.slice(0,4).map(f=>f.label).join(' · '):risk.risk==='incomplete'?'Évaluation à compléter':'Aucun facteur signalé'}</strong></div>
              </div>}
              {canManageActions && risk && (risk.risk!=='good'||risk.trend==='deteriorating'||risk.factors.length>0) && <div style={{marginTop:10}}><button className="pp-btn" onClick={()=>openNew('client_risk',`Plan d’action — ${risk.name}`,risk.id)}>Créer un plan d’action</button></div>}
            </section>
            <div className="pp-detail-grid">
              <div className="pp-detail-block"><h4><span>01</span> Dirigeant</h4><dl><dt>Implication</dt><dd>{val(d.involvement)}</dd><dt>Réactivité</dt><dd>{val(d.reactivity)}</dd><dt>Respect des engagements</dt><dd>{val(d.commitment)}</dd><dt>Organisation</dt><dd>{val(d.organization)}</dd><dt>Relation avec le cabinet</dt><dd>{val(d.relationship)}</dd></dl></div>
              <div className="pp-detail-block"><h4><span>02</span> Organisation administrative</h4><dl><dt>Relais administratif</dt><dd>{val(o.admin_support)}</dd><dt>Autonomie</dt><dd>{val(o.autonomy)}</dd></dl></div>
              <div className="pp-detail-block"><h4><span>03</span> Gestion comptable</h4><dl><dt>Transmission des pièces</dt><dd>{val(a.transmission)}</dd><dt>Complétude</dt><dd>{val(a.completeness)}</dd><dt>Réponse au cabinet</dt><dd>{val(a.response)}</dd></dl></div>
              <div className="pp-detail-block"><h4><span>04</span> Honoraires & santé financière</h4><dl><dt>Paiement des honoraires</dt><dd>{val(f.fees_payment)}</dd><dt>Santé financière</dt><dd>{val(f.health)}</dd></dl></div>
              <div className="pp-detail-block"><h4><span>05</span> Obligations sociales</h4><p>{pay([['urssaf_payment','URSSAF'],['retraite_payment','Retraite complémentaire'],['mutuelle_payment','Mutuelle'],['other_social_payment','Autres caisses'],['payroll_payment','Salaires']])}</p></div>
              <div className="pp-detail-block"><h4><span>06</span> Obligations fiscales & déclaratives</h4><p>{pay([['vat_payment','TVA'],['is_payment','IS'],['cfe_payment','CFE'],['other_tax_payment','Autres taxes']])}</p><dl><dt>Déclarations</dt><dd>{val(co.declarations)}</dd></dl></div>
              <div className="pp-detail-block pp-cdm-block"><h4><span>07</span> Appréciation du CDM</h4><div className="pp-cdm-score">{h.cdm?.score?`${h.cdm.score} / 5`:'Non évalué'}</div>{h.cdm?.reviewer&&<p>Évaluateur : {h.cdm.reviewer}</p>}{h.cdm?.comment&&<p className="pp-cdm-comment">{h.cdm.comment}</p>}</div>
            </div>
            <div className="pp-client-footnote"><strong>Barème : 85 % de critères factuels et 15 % d’appréciation du CDM.</strong> Lecture de l’indice : Les critères non renseignés ne sont pas assimilés à des résultats positifs ; « Non concerné » est neutre et « Non vérifié » reste incomplet. Les informations déclaratives ne constituent pas une preuve de règlement.</div>
          </div>
        </details>;
      })}{!clients.length&&<div className="pp-empty">Aucun dossier accessible.</div>}{clients.length>0&&!filteredSynthesisClients.length&&<div className="pp-empty">Aucun client ne correspond à ces critères. <button className="pp-btn" onClick={()=>{setSynthesisFilter('all');setSynthesisSearch('');}}>Afficher tous les dossiers</button></div>}</div>
    </section>}

    {activeTab==='cdm' && <section className="pp-panel"><strong>Performance par chef de mission</strong><p className="pp-muted">Départs, typologie des motifs et honoraires estimés.</p><div className="pp-table-wrap"><table className="pp-table"><thead><tr><th>CDM</th><th>Départs</th><th>Insatisfaction</th><th>Initiative cabinet</th><th>Autres / inconnus</th><th>Honoraires estimés</th></tr></thead><tbody>{cdmNames.map(cdm=>{const rows=filtered.filter(r=>r.cdm===cdm);return <tr key={cdm}><td>{cdm}</td><td>{rows.length}</td><td>{rows.filter(r=>r.category==='client_dissatisfaction').length}</td><td>{rows.filter(r=>r.category==='novacab_initiative').length}</td><td>{rows.filter(r=>['other','unknown'].includes(r.category)).length}</td><td>{euro(rows.reduce((s,r)=>s+(budgetByClient.get(r.id)||0),0))}</td></tr>})}</tbody></table></div></section>}
    {activeTab==='collaborators' && <section className="pp-panel"><strong>Suivi par collaborateur</strong><p className="pp-muted">Charge issue des plans d'action affectés.</p><div className="pp-table-wrap"><table className="pp-table"><thead><tr><th>Collaborateur</th><th>Actions affectées</th><th>À faire</th><th>En cours</th><th>En retard</th><th>Terminées</th></tr></thead><tbody>{team.map(t=>{const rows=actions.filter(a=>String(a.assigned_to)===String(t.id));return <tr key={t.id}><td>{t.nom}<div className="pp-muted">{t.role}</div></td><td>{rows.length}</td><td>{rows.filter(a=>a.status==='a_traiter').length}</td><td>{rows.filter(a=>a.status==='en_cours').length}</td><td>{rows.filter(a=>!['termine','annulee'].includes(a.status)&&a.due_at&&a.due_at<toLocalDateOnly()).length}</td><td>{rows.filter(a=>a.status==='termine').length}</td></tr>})}</tbody></table></div></section>}
    {activeTab==='actions' && <section className="pp-panel"><div className="pp-toolbar" style={{justifyContent:'space-between'}}><div><strong>Plans d’action</strong><p className="pp-muted">Actions modifiables, affectables et suivies.</p></div><div className="pp-toolbar"><select className="pp-input" value={actionsDrillFilter} onChange={e=>setActionsDrillFilter(e.target.value)}><option value="all">Toutes les actions</option><option value="open">Actions ouvertes</option><option value="overdue">Actions en retard</option><option value="done">Actions terminées</option></select>{canManageActions&&<button className="pp-btn primary" onClick={()=>openNew()}><Plus size={13}/> Nouvelle action</button>}</div></div><div className="pp-table-wrap"><table className="pp-table"><thead><tr><th>Action</th><th>Origine</th><th>Priorité</th><th>Responsable</th><th>Échéance</th><th>Statut</th><th></th></tr></thead><tbody>{visibleActions.map(a=><tr key={a.id}><td><strong>{a.title}</strong><div className="pp-muted">{a.description}</div></td><td>{a.source_kpi==='manual'?'Manuelle':a.source_kpi}</td><td><span className="pp-chip">{PRIORITY[a.priority]||a.priority}</span></td><td>{team.find(t=>String(t.id)===String(a.assigned_to))?.nom||'Non affectée'}</td><td>{dateLabel(a.due_at)}</td><td><select className="pp-input" value={a.status} disabled={!canUpdateAction(a)} onChange={e=>updateStatus(a,e.target.value)}>{Object.entries(STATUS).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></td><td>{canManageActions&&<button className="pp-btn" onClick={()=>openEdit(a)}>Modifier</button>}</td></tr>)}{!visibleActions.length&&<tr><td colSpan="7">Aucune action dans ce filtre.</td></tr>}</tbody></table></div></section>}
    <section className="pp-panel"><div style={{marginBottom:12}}><strong>Exports & rapports</strong><p className="pp-muted">Générez un rapport Excel ou PDF, global ou filtré par responsable.</p></div><div className="pp-export"><label>Type de rapport<select className="pp-input" value={exportScope} onChange={e=>{setExportScope(e.target.value);setExportPerson('');}}><option value="global">Direction — global</option><option value="cdm">Par CDM</option><option value="collaborateur">Par collaborateur</option></select></label><label>{exportScope==='cdm'?'Chef de mission':exportScope==='collaborateur'?'Collaborateur':'Période'}{exportScope==='cdm'?<select className="pp-input" value={exportPerson} onChange={e=>setExportPerson(e.target.value)}><option value="">Tous les CDM</option>{cdmNames.map(n=><option key={n}>{n}</option>)}</select>:exportScope==='collaborateur'?<select className="pp-input" value={exportPerson} onChange={e=>setExportPerson(e.target.value)}><option value="">Choisir un collaborateur</option>{team.map(t=><option key={t.id} value={t.id}>{t.nom}</option>)}</select>:<span className="pp-muted">{dateLabel(from)} au {dateLabel(to)}</span>}</label><label>Format de rapport<span className="pp-muted">Tableaux détaillés et date d'édition</span></label><button className="pp-btn primary" disabled={(exportScope!=='global'&&!exportPerson)} onClick={()=>exportReport('excel')}><Download size={14}/> Excel</button><button className="pp-btn" disabled={(exportScope!=='global'&&!exportPerson)} onClick={()=>exportReport('pdf')}><Download size={14}/> PDF</button></div></section>
    {loading&&<div className="pp-muted">Chargement des indicateurs…</div>}
    {showForm && <div role="dialog" aria-modal="true" className="pp-modal" style={{position:'fixed',inset:0,background:'rgba(12,20,32,.48)',zIndex:1000,display:'grid',placeItems:'center',padding:16}}><form onSubmit={saveAction} className="pp-panel" style={{width:'min(680px,100%)',maxHeight:'90vh',overflow:'auto',boxShadow:'0 20px 70px #0003'}}><div className="pp-toolbar" style={{justifyContent:'space-between'}}><strong>{editing?'Modifier l’action':'Nouvelle action'}</strong><button type="button" className="pp-btn" onClick={()=>setShowForm(false)}><X size={14}/></button></div><div className="pp-formgrid" style={{marginTop:14}}><label className="pp-field">Intitulé *<input className="pp-input" required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label className="pp-field">Origine<select className="pp-input" value={form.source_kpi} onChange={e=>setForm({...form,source_kpi:e.target.value})}><option value="manual">Manuelle</option><option value="departures">Départs clients</option><option value="client_dissatisfaction">Insatisfaction clients</option><option value="fees_lost">Honoraires perdus</option><option value="client_risk">Risque client</option></select></label><label className="pp-field">Priorité<select className="pp-input" value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}>{Object.entries(PRIORITY).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><label className="pp-field">Responsable<select className="pp-input" value={form.assigned_to||''} onChange={e=>setForm({...form,assigned_to:e.target.value})}><option value="">— Non affectée —</option>{team.map(t=><option value={t.id} key={t.id}>{t.nom} · {t.role}</option>)}</select></label><label className="pp-field">Échéance<input className="pp-input" type="date" value={form.due_at||''} onChange={e=>setForm({...form,due_at:e.target.value})}/></label><label className="pp-field">Client concerné<select className="pp-input" value={form.client_id||''} onChange={e=>setForm({...form,client_id:e.target.value})}><option value="">— Aucun client —</option>{clients.map(c=><option value={c.id} key={c.id}>{c.nom}</option>)}</select></label><label className="pp-field" style={{gridColumn:'1/-1'}}>Description<textarea className="pp-input" value={form.description||''} onChange={e=>setForm({...form,description:e.target.value})}/></label></div><div className="pp-toolbar" style={{justifyContent:'flex-end',marginTop:14}}><button type="button" className="pp-btn" onClick={()=>setShowForm(false)}>Annuler</button><button type="submit" className="pp-btn primary">Enregistrer</button></div></form></div>}
    {loading && <div className="pp-muted">Chargement des indicateurs…</div>}
  </div>;
}
