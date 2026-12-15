import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, RefreshCw, TrendingDown } from 'lucide-react';
import { supabase } from '../supabase';

const euro = value => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Number(value || 0));
const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR') : '—';
const CATEGORY = { client_dissatisfaction: 'Insatisfaction client', novacab_initiative: 'À l’initiative du cabinet', other: 'Autres motifs', unknown: 'Motif à qualifier' };
function categoryFromClosure(row) {
  const details = row?.details || {};
  if (Object.prototype.hasOwnProperty.call(CATEGORY, details.departure_category)) return details.departure_category;
  if (details.reason === 'cabinet_decision') return 'novacab_initiative';
  if (['non_renewal', 'cessation', 'other'].includes(details.reason)) return 'other';
  return 'unknown';
}

export default function LostFeesPanel({ workspace, clients = [], budgetRows = [] }) {
  const portfolio = String(workspace?.member?.portefeuilleId || '');
  const [closures, setClosures] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  useEffect(() => {
    if (!portfolio) return;
    let cancelled = false;
    setLoading(true); setError('');
    supabase.from('pilotage_fins_mission').select('id,client_id,client_name,details,status,created_at,updated_at').eq('portefeuille_id', portfolio)
      .then(({ data, error: queryError }) => {
        if (cancelled) return;
        if (queryError) throw queryError;
        setClosures(data || []);
      }).catch(e => { if (!cancelled) setError(e?.message || 'Lecture des départs impossible.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [portfolio]);
  const clientById = useMemo(() => new Map(clients.map(c => [String(c.id), c])), [clients]);
  const departures = useMemo(() => {
    const rows = new Map();
    closures.forEach(row => {
      const details = row.details || {};
      const client = clientById.get(String(row.client_id));
      const date = String(details.effective_date || client?.dateSortie || '').slice(0, 10);
      if (!date || !row.client_id) return;
      rows.set(String(row.client_id), { id: String(row.client_id), name: row.client_name || client?.nom || 'Client sans nom', date, category: categoryFromClosure(row), cdm: client?.chefMissionName || 'Non attribué', source: 'Fin de mission' });
    });
    clients.forEach(client => {
      const date = String(client.dateSortie || '').slice(0, 10);
      if (!date || rows.has(String(client.id))) return;
      rows.set(String(client.id), { id: String(client.id), name: client.nom || 'Client sans nom', date, category: 'unknown', cdm: client.chefMissionName || 'Non attribué', source: 'Historique client' });
    });
    return [...rows.values()].filter(r => Number(r.date.slice(0, 4)) === Number(year)).sort((a, b) => b.date.localeCompare(a.date));
  }, [closures, clients, clientById, year]);
  const rows = departures.map(r => {
    const candidates = budgetRows.filter(b => String(b.client_id) === r.id && Number(b.budget_year) <= Number(year)).sort((a, b) => Number(b.budget_year) - Number(a.budget_year));
    const annualFees = Number(candidates[0]?.annual_total_ht || 0);
    const start = new Date(`${r.date}T00:00:00`);
    const end = new Date(Number(year), 11, 31);
    const yearStart = new Date(Number(year), 0, 1);
    const daysInYear = Math.round((new Date(Number(year) + 1, 0, 1) - yearStart) / 86400000);
    const remainingDays = Math.max(0, Math.round((end - start) / 86400000) + 1);
    const fees = annualFees * Math.min(1, remainingDays / daysInYear);
    return { ...r, annualFees, remainingDays, fees };
  });
  const total = rows.reduce((sum, r) => sum + r.fees, 0);
  const years = [...new Set([new Date().getFullYear(), ...closures.map(r => Number(String(r.details?.effective_date || '').slice(0, 4))).filter(Number.isFinite), ...clients.map(c => Number(String(c.dateSortie || '').slice(0, 4))).filter(Number.isFinite)])].sort((a,b)=>b-a);
  return <section className="budget-indicators-workspace">
    <div className="budget-section-intro"><div><span className="eyebrow">SUIVI COMMERCIAL · PERTE DE PORTEFEUILLE</span><h2>Honoraires perdus</h2><p>Perte d’honoraires HT calculée au prorata de la période comprise entre la date de sortie et la fin de l’exercice.</p></div><span className="budget-indicator-date"><CalendarDays size={15}/> {rows.length} départ(s)</span></div>
    <div className="indicator-filter-bar"><label><span>Année de départ</span><select value={year} onChange={e=>setYear(Number(e.target.value))}>{years.map(y=><option key={y} value={y}>{y}</option>)}</select></label></div>
    <div className="indicator-live-grid"><article className="indicator-live-card"><span>Honoraires annuels perdus HT</span><strong>{euro(total)}</strong><small>Sur {year} · Prorata du budget annuel entre la sortie et le 31 décembre</small></article><article className="indicator-live-card"><span>Dossiers sortis</span><strong>{rows.length}</strong><small>Fin de mission et historique client</small></article></div>
    {error && <div className="indicator-data-warning">{error}</div>}
    <section className="panel budget-comparison-panel"><div className="budget-table-heading"><div><div className="eyebrow">DÉTAIL DES HONORAIRES PERDUS</div><h2>Départs clients · {year}</h2><p>La perte est calculée au prorata temporis : budget annuel HT de référence × jours restants à compter de la date de sortie / jours de l’exercice.</p></div><button type="button" className="secondary-button" onClick={()=>setYear(new Date().getFullYear())} disabled={loading}><RefreshCw size={14}/> Année en cours</button></div>
      <div className="table-wrap budget-table-wrap"><table className="budget-detail-table"><thead><tr><th>Client</th><th>Date de départ</th><th>Motif</th><th>CDM</th><th>Source</th><th className="numeric">Budget annuel HT de référence</th><th className="numeric">Perte HT depuis la sortie</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><strong>{r.name}</strong></td><td>{dateLabel(r.date)}</td><td>{CATEGORY[r.category]}</td><td>{r.cdm}</td><td>{r.source}</td><td className="numeric">{euro(r.annualFees)}</td><td className="numeric"><strong>{euro(r.fees)}</strong></td></tr>)}{!rows.length&&<tr><td colSpan="7">{loading?'Chargement des départs…':'Aucun départ recensé sur cet exercice.'}</td></tr>}</tbody><tfoot><tr><th colSpan="6">Total des honoraires perdus HT depuis la date de sortie</th><th className="numeric">{euro(total)}</th></tr></tfoot></table></div>
    </section>
  </section>;
}
