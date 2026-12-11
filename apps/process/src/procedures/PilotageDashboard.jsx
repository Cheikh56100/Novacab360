import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, BarChart3, CalendarClock, CheckCircle2, Clock3, Download, RefreshCw, ShieldCheck, Printer, ClipboardList } from 'lucide-react';
import { supabase } from '../supabase';
import { toLocalDateOnly } from '../strategic/dateOnly';
import { groupCount, isLate, procedureProgress, summarizeProcedures } from './dashboardMetrics';
import './procedures.css';

const STATUS_LABELS = { draft: 'Brouillon', in_progress: 'En cours', blocked: 'Bloquée', completed: 'Terminée', cancelled: 'Annulée', archived: 'Archivée' };
const formatDate = value => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR') : '—';
const escapeCsv = value => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function PilotageDashboard({ session, workspace }) {
  const [rows, setRows] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('all');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [owner, setOwner] = useState('all');
  const today = toLocalDateOnly();

  async function load() {
    if (!supabase) { setLoading(false); setError('Connexion Supabase indisponible.'); return; }
    setLoading(true); setError('');
    try {
      // RLS Supabase reste la seule source d'autorisation : aucune clé privilégiée ni filtre portefeuille côté client.
      const [proceduresResult, teamResult] = await Promise.all([
        supabase.from('pilotage_procedures').select('*,pilotage_procedure_steps(*)').order('created_at', { ascending: false }),
        supabase.rpc('pilotage_list_portfolio_collaborators')
      ]);
      if (proceduresResult.error) throw proceduresResult.error;
      setRows(proceduresResult.data || []);
      setCollaborators(teamResult.error ? [] : (teamResult.data || []));
    } catch (e) {
      setError(/relation .* does not exist|could not find the table/i.test(e.message || '')
        ? 'Le moteur de procédures n’est pas installé dans Supabase. Vérifiez les migrations des phases 2 à 4.'
        : `Chargement du tableau de bord impossible : ${e.message}`);
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [session?.user?.id]);

  const categories = useMemo(() => [...new Set(rows.map(row => row.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr')), [rows]);
  const filtered = useMemo(() => rows.filter(row => {
    if (status !== 'all' && row.status !== status) return false;
    if (category !== 'all' && row.category !== category) return false;
    if (owner !== 'all' && (row.owner_user_id || 'unassigned') !== owner) return false;
    if (period !== 'all') {
      const start = new Date(`${today}T12:00:00`);
      start.setMonth(start.getMonth() - Number(period));
      if (!row.created_at || new Date(row.created_at) < start) return false;
    }
    return true;
  }), [rows, status, category, owner, period, today]);
  const stats = useMemo(() => summarizeProcedures(filtered, today), [filtered, today]);
  const collaboratorName = id => collaborators.find(person => person.user_id === id)?.display_name || (id ? 'Collaborateur' : 'Non attribué');
  const byOwner = useMemo(() => {
    const counts = new Map();
    filtered.forEach(row => { const name = collaboratorName(row.owner_user_id); counts.set(name, (counts.get(name) || 0) + 1); });
    return [...counts.entries()].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
  }, [filtered, collaborators]);
  const byCategory = useMemo(() => groupCount(filtered, 'category', value => value || 'Autre'), [filtered]);
  const byStatus = useMemo(() => groupCount(filtered, 'status', value => STATUS_LABELS[value] || value), [filtered]);
  const attention = useMemo(() => filtered.filter(row => isLate(row, today) || row.status === 'blocked' || row.priority === 'urgent' || row.priority === 'high')
    .sort((a,b) => Number(isLate(b,today)) - Number(isLate(a,today)) || String(a.due_date || '9999').localeCompare(String(b.due_date || '9999'))).slice(0, 12), [filtered, today]);

  function exportCsv() {
    const header = ['Client', 'Procédure', 'Catégorie', 'Statut', 'Responsable', 'Priorité', 'Créée le', 'Échéance', 'Progression (%)'];
    const lines = filtered.map(row => [row.client_name, row.title, row.category, STATUS_LABELS[row.status] || row.status, collaboratorName(row.owner_user_id), row.priority, formatDate(row.created_at), formatDate(row.due_date), procedureProgress(row)]);
    const csv = '\ufeff' + [header, ...lines].map(line => line.map(escapeCsv).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = `novacab-rapport-procedures-${today}.csv`; link.click(); URL.revokeObjectURL(url);
  }

  const maxBar = list => Math.max(1, ...list.map(item => item.count));
  const BarList = ({ title, items, empty }) => <section className="panel pilotage-chart-panel"><div className="panel-heading"><div><h3>{title}</h3></div></div>{items.length ? <div className="pilotage-bars">{items.slice(0, 8).map(item => <div className="pilotage-bar-row" key={item.name}><span title={item.name}>{item.name}</span><div><i style={{ width: `${Math.max(3, item.count / maxBar(items) * 100)}%` }} /></div><b>{item.count}</b></div>)}</div> : <div className="proc-empty">{empty || 'Aucune donnée sur cette sélection.'}</div>}</section>;

  return <div className="procedures-page pilotage-dashboard">
    <div className="page-heading"><div><div className="eyebrow">DIRECTION & ORGANISATION DU CABINET</div><h1>Tableau de pilotage</h1><p>Vision consolidée des procédures accessibles à votre compte, selon les droits Supabase.</p></div><div className="proc-heading-actions"><button className="secondary-button" onClick={exportCsv} disabled={!filtered.length}><Download size={15}/> Export Excel / CSV</button><button className="secondary-button" onClick={()=>window.print()}><Printer size={15}/> Rapport PDF</button><button className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={15}/> Actualiser</button></div></div>
    <section className="panel pilotage-filters"><div><label>Période de création</label><select value={period} onChange={e=>setPeriod(e.target.value)}><option value="all">Depuis le début</option><option value="1">1 mois</option><option value="3">3 mois</option><option value="6">6 mois</option><option value="12">12 mois</option></select></div><div><label>Statut</label><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Tous les statuts</option>{Object.entries(STATUS_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></div><div><label>Type de procédure</label><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Toutes les catégories</option>{categories.map(value=><option key={value} value={value}>{value}</option>)}</select></div><div><label>Collaborateur</label><select value={owner} onChange={e=>setOwner(e.target.value)}><option value="all">Toute l’équipe</option><option value="unassigned">Non attribué</option>{collaborators.map(person=><option key={person.user_id} value={person.user_id}>{person.display_name}</option>)}</select></div></section>
    {error && <div className="proc-error"><AlertCircle size={16}/>{error}</div>}
    <div className="stats-grid proc-stats pilotage-kpis">
      {[['Procédures',stats.total,ClipboardList,'blue'],['En cours',stats.active,Clock3,'violet'],['En retard',stats.late,AlertCircle,'rose'],['Bloquées',stats.blocked,ShieldCheck,'amber'],['Terminées',stats.completed,CheckCircle2,'green'],['Avancement moyen',`${stats.progress}%`,BarChart3,'cyan']].map(([label,value,Icon,color])=><div className="stat-card" key={label}><div className={`stat-icon ${color}`}><Icon size={18}/></div><span className="stat-label">{label}</span><strong className="stat-value">{loading?'…':value}</strong></div>)}
    </div>
    <div className="pilotage-summary-strip"><div><span>Taux de clôture</span><strong>{loading?'…':`${stats.completionRate}%`}</strong></div><div><span>Délai moyen de clôture</span><strong>{loading?'…':stats.averageDuration == null ? '—' : `${stats.averageDuration} j`}</strong><small>{stats.durationSample} dossier(s) terminé(s) mesuré(s)</small></div><div><span>Dossiers analysés</span><strong>{loading?'…':filtered.length}</strong><small>sur {rows.length} procédure(s) chargée(s)</small></div></div>
    <div className="pilotage-chart-grid"><BarList title="Répartition par statut" items={byStatus}/><BarList title="Volume par type de procédure" items={byCategory}/><BarList title="Charge par collaborateur" items={byOwner}/></div>
    <section className="panel pilotage-attention"><div className="panel-heading"><div><h3><CalendarClock size={17}/> Dossiers nécessitant une attention</h3><p>Retards, blocages et priorités haute ou urgente.</p></div></div>{loading?<div className="proc-empty">Chargement des indicateurs…</div>:attention.length?<div className="proc-table-wrap"><table><thead><tr><th>Client / procédure</th><th>Responsable</th><th>Échéance</th><th>Avancement</th><th>Signal</th></tr></thead><tbody>{attention.map(row=><tr key={row.id}><td><strong>{row.client_name}</strong><small>{row.title}</small></td><td>{collaboratorName(row.owner_user_id)}</td><td>{formatDate(row.due_date)}</td><td><div className="proc-table-progress"><div className="proc-progress"><i style={{width:`${procedureProgress(row)}%`}}/></div>{procedureProgress(row)}%</div></td><td><span className={`proc-badge ${isLate(row,today)||row.status==='blocked'?'blocked':''}`}>{isLate(row,today)?'En retard':row.status==='blocked'?'Bloquée':row.priority==='urgent'?'Urgente':'Priorité haute'}</span></td></tr>)}</tbody></table></div>:<div className="proc-empty"><CheckCircle2 size={25}/><strong>Aucun dossier prioritaire détecté</strong><span>Sur le périmètre et les filtres sélectionnés.</span></div>}</section>
    <p className="pilotage-data-note"><ShieldCheck size={14}/> Indicateurs calculés sur les procédures visibles pour votre session. Les règles RLS Supabase restent actives. Le délai moyen ne porte que sur les dossiers terminés disposant des dates de création et de clôture.</p>
  </div>;
}
