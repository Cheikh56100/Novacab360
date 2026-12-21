import React, { useEffect, useMemo, useState } from 'react';
import './experience.css';
import { supabase } from '../supabase.js';
import { buildDashboardMetrics } from './dashboardMetrics.js';
import './dashboard.css';

const money = value => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(Number(value || 0));
const today = () => new Date().toISOString().slice(0, 10);
const monthLabel = value => { const [year, month] = value.split('-'); return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('fr-FR', { month: 'short' }); };

export default function DashboardPage({ workspace }) {
  const portfolio = workspace?.member?.portefeuilleId;
  const currentYear = String(new Date().getFullYear());
  const [invoices, setInvoices] = useState([]), [receipts, setReceipts] = useState([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [year, setYear] = useState(currentYear);
  const [from, setFrom] = useState(`${currentYear}-01-01`), [to, setTo] = useState(today());
  const [rangeMode, setRangeMode] = useState('year');

  async function load() {
    if (!supabase || !portfolio) return;
    setBusy(true); setError('');
    try {
      const [invoiceResult, receiptResult] = await Promise.all([
        supabase.from('pilotage_invoices').select('*').eq('portefeuille_id', portfolio).order('issue_date', { ascending: false }),
        supabase.from('pilotage_receipts').select('id,client_id,receipt_date,amount,payment_method,payer_label').eq('portefeuille_id', portfolio).order('receipt_date', { ascending: false })
      ]);
      if (invoiceResult.error) throw invoiceResult.error;
      if (receiptResult.error) throw receiptResult.error;
      setInvoices(invoiceResult.data || []); setReceipts(receiptResult.data || []);
    } catch (e) { setError(`${e.message || 'Chargement impossible'} — vérifiez les droits d’accès et les tables de facturation.`); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, [portfolio]);
  const metrics = useMemo(() => buildDashboardMetrics({ invoices, receipts, from, to, today: today() }), [invoices, receipts, from, to]);
  const maxMonthly = Math.max(1, ...metrics.monthly.map(item => Math.abs(item.value)));
  const maxClient = Math.max(1, ...metrics.byClient.map(item => Math.abs(item.value)));
  const maxMission = Math.max(1, ...metrics.byMission.map(item => Math.abs(item.value)));
  const clients = workspace?.clients || [];

  function chooseYear(value) { setYear(value); setRangeMode('year'); setFrom(`${value}-01-01`); setTo(value === currentYear ? today() : `${value}-12-31`); }
  return <div className="page-content dashboard-page">
    <div className="page-heading"><div><div className="eyebrow">PILOTAGE COMMERCIAL</div><h1>Tableau de bord</h1><p>Vue d’ensemble du chiffre d’affaires, des encaissements et des créances clients.</p></div><button className="secondary-button" onClick={load} disabled={busy}>{busy ? 'Actualisation…' : 'Actualiser'}</button></div>
    {error && <div className="bridge-error" role="status">{error}</div>}
    <section className="dashboard-filter panel">
      <label><span>Période</span><select value={rangeMode === 'year' ? year : 'custom'} onChange={e => e.target.value === 'custom' ? setRangeMode('custom') : chooseYear(e.target.value)}><option value={currentYear}>{currentYear}</option><option value={String(Number(currentYear)-1)}>{Number(currentYear)-1}</option><option value={String(Number(currentYear)-2)}>{Number(currentYear)-2}</option><option value="custom">Personnalisée</option></select></label>
      {rangeMode === 'custom' && <><label><span>Du</span><input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label><label><span>Au</span><input type="date" value={to} onChange={e => setTo(e.target.value)}/></label></>}
      <div className="dashboard-period-note">Données du {from ? new Date(`${from}T12:00:00`).toLocaleDateString('fr-FR') : 'début'} au {to ? new Date(`${to}T12:00:00`).toLocaleDateString('fr-FR') : 'jour'}</div>
    </section>
    <section className="dashboard-kpis">
      <article className="dashboard-kpi"><span>Chiffre d’affaires HT</span><strong>{money(metrics.turnoverHT)}</strong><small>{money(metrics.turnoverTTC)} TTC · {metrics.invoiceCount} facture(s) émises</small></article>
      <article className="dashboard-kpi"><span>Encaissements sur la période</span><strong>{money(metrics.collected)}</strong><small>Règlements enregistrés</small></article>
      <article className="dashboard-kpi"><span>Encours clients</span><strong>{money(metrics.outstanding)}</strong><small>Reste à recevoir, après règlements et avoirs</small></article>
      <article className="dashboard-kpi dashboard-kpi-alert"><span>Factures en retard</span><strong>{money(metrics.overdue)}</strong><small>{metrics.overdueCount} facture(s) échue(s) avec un solde</small></article>
    </section>
    <section className="dashboard-panels">
      <article className="panel dashboard-panel dashboard-monthly"><div className="dashboard-panel-heading"><div><h3>Évolution du chiffre d’affaires</h3><p>Montant HT net des avoirs par mois.</p></div></div>
        {metrics.monthly.length ? <div className="dashboard-month-chart">{metrics.monthly.map(item => <div className="dashboard-month-column" key={item.month}><div className="dashboard-month-bar-wrap"><div className={`dashboard-month-bar ${item.value < 0 ? 'negative' : ''}`} style={{ height: `${Math.max(3, Math.abs(item.value) / maxMonthly * 100)}%` }} title={money(item.value)} /></div><b>{money(item.value)}</b><span>{monthLabel(item.month)}</span></div>)}</div> : <p className="dashboard-empty">Aucune facture émise sur cette période.</p>}
      </article>
      <article className="panel dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Répartition par mission</h3><p>Chiffre d’affaires HT net des avoirs.</p></div></div>
        {metrics.byMission.length ? <div className="dashboard-ranking">{metrics.byMission.map(item => <div className="dashboard-rank" key={item.label}><div><span>{item.label}</span><b>{money(item.value)}</b></div><div className="dashboard-track"><i style={{ width: `${Math.max(1, Math.abs(item.value) / maxMission * 100)}%` }}/></div></div>)}</div> : <p className="dashboard-empty">Aucune mission identifiée sur cette période.</p>}
      </article>
    </section>
    <section className="panel dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Chiffre d’affaires par client</h3><p>Les principaux clients sur la période sélectionnée.</p></div></div>
      {metrics.byClient.length ? <div className="dashboard-ranking dashboard-client-ranking">{metrics.byClient.map(item => <div className="dashboard-rank" key={item.label}><div><span>{item.label}</span><b>{money(item.value)}</b></div><div className="dashboard-track"><i style={{ width: `${Math.max(1, Math.abs(item.value) / maxClient * 100)}%` }}/></div></div>)}</div> : <p className="dashboard-empty">Aucune donnée client sur cette période.</p>}
    </section>
    <p className="dashboard-footnote">Le chiffre d’affaires est calculé à partir des factures émises sur la période, hors brouillons et factures annulées, diminué des avoirs. L’encours et les retards sont calculés sur l’ensemble des factures non soldées.</p>
  </div>;
}
