import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { deleteExpense, fetchExpenses, fetchFinanceInvoices, saveExpense } from './financeApi';
import {
  EXPENSE_CATEGORIES, RECURRENCE_LABELS, buildAlerts, clientProfitability, collectionsForecast, expensesByMonth, fmtEuro,
  invoiceHt, invoiceOutstanding, isInvoiceOverdue, monthLabel, monthlyEquivalent, receivables, summarize,
} from './financeCalculations';
import { isActiveNovacabClient, isExcludedFromCabinetBudget } from './clientStatus';
import { supabase } from './supabase';
import { toLocalDateOnly } from './strategic/dateOnly';
import { isMonthlyBillingMode } from './strategic/annualBillingDisplay';

const TABS = [['synthese', 'Synthèse'], ['facturation', 'Facturation & encaissements'], ['depenses', 'Dépenses & charges'], ['rentabilite', 'Rentabilité clients'], ['honoraires', 'Honoraires comptables'], ['abonnements', 'Outils & abonnements']];
const EXPENSE_STATUS = { actif: 'Actif', a_resilier: 'À résilier', resilie: 'Résilié' };
const today0 = () => toLocalDateOnly();
const blank = (kind = 'charge') => ({ id: '', kind, category: kind === 'abonnement' ? 'logiciels' : 'autre', label: '', supplier: '', amount_ht: '', recurrence: 'mensuelle', start_date: today0(), end_date: '', renewal_date: '', client_id: '', status: 'actif', cancellation_date: '', notes: '' });
const dateFr = (v) => v ? new Date(`${String(v).slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR') : '—';

export default function FinanceCockpit({ portefeuilleId, userId, clients, requests }) {
  const [tab, setTab] = useState('synthese');
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [feeProfiles, setFeeProfiles] = useState([]);
  const [feeHistory, setFeeHistory] = useState([]);
  const [feePlans, setFeePlans] = useState([]);
  const [budgetRows, setBudgetRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!portefeuilleId) return;
    setLoading(true); setError('');
    const [inv, exp, fees, history, plans, budgets] = await Promise.allSettled([fetchFinanceInvoices(portefeuilleId), fetchExpenses(portefeuilleId), supabase.from('pilotage_client_profiles').select('client_id,honoraires').eq('portefeuille_id', portefeuilleId), supabase.from('pilotage_client_fee_history').select('id,client_id,honoraires,effective_date,recorded_at,change_type').eq('portefeuille_id', portefeuilleId).order('effective_date', { ascending: false }).limit(5000), supabase.from('process_fee_revaluation_plans').select('*').eq('portefeuille_id', portefeuilleId).order('created_at', { ascending: false }).limit(1000), supabase.from('process_client_budgets').select('id,budget_year,client_id,client_name,billing_mode,accounting_ht,total_accounting_monthly_ht,box_ht,annual_payroll_ht,bilan_ag_ht,annual_total_ht,annual_total_ttc').eq('portefeuille_id', portefeuilleId).order('budget_year', { ascending: false }).limit(5000)]);
    const problems = [];
    if (inv.status === 'fulfilled') setInvoices(inv.value); else problems.push(`Factures : ${inv.reason?.message || 'lecture impossible'}`);
    if (exp.status === 'fulfilled') setExpenses(exp.value); else problems.push(`Charges : ${exp.reason?.message || 'lecture impossible'}${/relation|does not exist|schema cache/i.test(exp.reason?.message || '') ? ' — la migration 20261224_process_finance_cockpit.sql doit être appliquée.' : ''}`);
    if (fees.status === 'fulfilled' && !fees.value.error) setFeeProfiles(fees.value.data || []); else if (fees.status === 'rejected' || fees.value?.error) problems.push(`Honoraires : ${fees.reason?.message || fees.value?.error?.message || 'lecture impossible'}`);
    if (history.status === 'fulfilled' && !history.value.error) setFeeHistory(history.value.data || []); else if (history.status === 'rejected' || history.value?.error) problems.push(`Historique des honoraires : ${history.reason?.message || history.value?.error?.message || 'lecture impossible'} — appliquez la migration 20261231_pilotage_client_fee_history.sql.`);
    if (plans.status === 'fulfilled' && !plans.value.error) setFeePlans(plans.value.data || []); else if (plans.status === 'rejected' || plans.value?.error) problems.push(`Plan de revalorisation : ${plans.reason?.message || plans.value?.error?.message || 'lecture impossible'} — appliquez la migration 20270101_process_fee_revaluation_plan.sql.`);
    if (budgets.status === 'fulfilled' && !budgets.value.error) setBudgetRows(budgets.value.data || []); else if (budgets.status === 'rejected' || budgets.value?.error) problems.push(`Budgets Novacab : ${budgets.reason?.message || budgets.value?.error?.message || 'lecture impossible'}`);
    setError(problems.join(' · '));
    setLoading(false);
  }, [portefeuilleId]);
  useEffect(() => { load(); }, [load]);

  const now = useMemo(() => new Date(), []);
  const summary = useMemo(() => summarize({ invoices, expenses, today: now }), [invoices, expenses, now]);
  const activeBudgets = useMemo(() => {
    const activeIds = new Set(clients.filter(c => !isExcludedFromCabinetBudget(c)).map(c => String(c.id)));
    const rows = budgetRows.filter(row => row.client_id && activeIds.has(String(row.client_id)));
    const sourceRows = rows.filter(row => Number(row.budget_year) <= now.getFullYear())
      .sort((a,b) => Number(b.budget_year) - Number(a.budget_year));
    const byClient = new Map();
    sourceRows.forEach(row => { if (!byClient.has(String(row.client_id))) byClient.set(String(row.client_id), row); });
    return [...byClient.values()];
  }, [budgetRows, clients, now]);
  const budgetAnnualHT = activeBudgets.reduce((sum, row) => sum + (Number(row.annual_total_ht) || 0), 0);
  const budgetMonthlyHT = activeBudgets.reduce((sum,row)=>sum+(isMonthlyBillingMode(row.billing_mode)?(Number(row.annual_total_ht)||0)/12:0),0);
  const alerts = useMemo(() => buildAlerts({ invoices, expenses, requests, clients, today: now, isActiveClient: isActiveNovacabClient }), [invoices, expenses, requests, clients, now]);
  const profit = useMemo(() => clientProfitability(invoices, expenses, clients, now), [invoices, expenses, clients, now]);
  const forecast = useMemo(() => collectionsForecast(invoices, now), [invoices, now]);
  const clientName = (id) => clients.find(c => String(c.id) === String(id))?.nom || '';

  async function submit(event) {
    event.preventDefault(); setBusy(true); setNotice(''); setError('');
    try {
      const saved = await saveExpense({ id: form.id || null, portefeuilleId, createdBy: userId, values: form });
      setExpenses(old => form.id ? old.map(e => e.id === saved.id ? saved : e) : [saved, ...old]);
      setForm(null); setNotice('Enregistré.');
    } catch (e) { setError(e?.message || 'Enregistrement impossible.'); }
    finally { setBusy(false); }
  }
  async function remove(item) {
    if (!window.confirm(`Supprimer « ${item.label} » ? Pour garder l'historique, préférez le statut « Résilié ».`)) return;
    try { await deleteExpense(item.id, portefeuilleId); setExpenses(old => old.filter(e => e.id !== item.id)); }
    catch (e) { setError(e?.message || 'Suppression impossible.'); }
  }
  const edit = (item) => setForm({ ...blank(item.kind), ...item, amount_ht: String(item.amount_ht), end_date: item.end_date || '', renewal_date: item.renewal_date || '', cancellation_date: item.cancellation_date || '', client_id: item.client_id || '', notes: item.notes || '' });

  const charges = expenses.filter(e => e.kind === 'charge');
  const subscriptions = expenses.filter(e => e.kind === 'abonnement');
  const noCosts = !loading && !expenses.length;

  return <div className="fin-cockpit">
    {error && <div className="admin-alert error"><AlertCircle size={16}/>{error}</div>}
    {notice && <div className="admin-alert success"><CheckCircle2 size={16}/>{notice}<button onClick={() => setNotice('')} aria-label="Fermer"><X size={14}/></button></div>}
    <div className="admin-tabs fin-tabs">{TABS.map(([id, label]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => { setTab(id); setForm(null); }}>{label}{id === 'synthese' && alerts.length ? <b>{alerts.length}</b> : null}</button>)}</div>
    {loading && <p className="muted">Chargement des données financières…</p>}

    {!loading && tab === 'synthese' && <>
      <div className="admin-kpis">
        <FinKpi label="Chiffre d'affaires du mois" value={fmtEuro(summary.monthRevenue)} detail={`Année en cours : ${fmtEuro(summary.yearRevenue)} HT`}/>
        <FinKpi label="Charges du mois" value={noCosts ? '—' : fmtEuro(summary.monthCosts)} detail={noCosts ? 'Aucune charge saisie' : `Année en cours : ${fmtEuro(summary.yearCosts)} HT`}/>
        <FinKpi label="Factures en attente" value={fmtEuro(summary.receivables.openTotal)} detail={`dont ${fmtEuro(summary.receivables.overdueTotal)} en retard · TTC`} tone={summary.receivables.overdueTotal ? 'danger' : ''}/>
        <FinKpi label="Marge avant autres charges" value={noCosts ? '—' : fmtEuro(summary.monthMargin)} detail="CA HT – charges saisies du mois" tone={!noCosts && summary.monthMargin < 0 ? 'danger' : ''}/>
        <FinKpi label="Budget annuel HT (Novacab)" value={fmtEuro(budgetAnnualHT)} detail={`${activeBudgets.length} dossier(s) actif(s) budgété(s)`}/>
        <FinKpi label="Budget annuel TTC (Novacab)" value={fmtEuro(activeBudgets.reduce((sum,row)=>sum+(Number(row.annual_total_ttc)||0),0))} detail="Budgets contractuels TTC"/>
        <FinKpi label="Budget mensuel HT" value={fmtEuro(budgetMonthlyHT)} detail="Dossiers facturés mensuellement uniquement"/>
      </div>
      <section className="panel admin-panel"><div className="panel-heading"><div><h3>Chiffre d'affaires et charges — 12 mois</h3><p>Factures émises (HT) et charges saisies, mensualisées.</p></div></div>
        <BarChart series={[{ name: 'Chiffre d\'affaires', color: '#5b6fa6', rows: summary.revenue }, { name: 'Charges', color: '#d49a5a', rows: summary.costs }]}/>
      </section>
      <section className="panel admin-panel"><div className="panel-heading"><div><h3>Alertes</h3><p>Calculées à partir des factures, des charges et des sorties de clients.</p></div></div>
        {alerts.map(a => <div key={a.id} className={`fin-alert ${a.level}`}><AlertTriangle size={15}/><span><b>{a.title}</b><small>{a.detail}</small></span></div>)}
        {!alerts.length && <div className="admin-empty"><CheckCircle2 size={22}/><span>Aucune alerte en cours.</span></div>}
      </section>
    </>}

    {!loading && tab === 'facturation' && <FacturationTab invoices={invoices} forecast={forecast} now={now} clientName={clientName}/>}

    {!loading && tab === 'depenses' && <>
      <Toolbar title="Dépenses et charges du cabinet" detail="Saisie manuelle : aucune donnée comptable n'est modifiée." onAdd={() => setForm(blank('charge'))} label="Ajouter une charge"/>
      {form && form.kind === 'charge' && <ExpenseForm form={form} setForm={setForm} clients={clients} onSubmit={submit} busy={busy}/>}
      <ByCategory expenses={charges.concat(subscriptions)} months={summary.months}/>
      <ExpenseTable rows={charges} clientName={clientName} onEdit={edit} onDelete={remove}/>
    </>}

    {!loading && tab === 'honoraires' && <HonorairesOverview profiles={feeProfiles} history={feeHistory} plans={feePlans} clients={clients} budgetRows={activeBudgets} portefeuilleId={portefeuilleId} userId={userId} onRefresh={load}/> }

    {!loading && tab === 'rentabilite' && <section className="panel admin-panel"><div className="panel-heading"><div><h3>Rentabilité par client</h3><p>Honoraires facturés HT sur 12 mois glissants, moyennés par mois d'activité, moins les coûts directs rattachés au client. Le temps passé n'est pas pris en compte.</p></div></div>
      {profit.length ? <div className="table-wrap"><table><thead><tr><th>Client</th><th>Honoraires / mois</th><th>Coûts directs / mois</th><th>Marge / mois</th></tr></thead><tbody>
        {profit.map(r => <tr key={r.clientId}><td>{r.nom}</td><td>{fmtEuro(r.monthlyFees)}</td><td>{fmtEuro(r.monthlyDirect)}</td><td className={r.margin < 0 ? 'fin-neg' : ''}><b>{fmtEuro(r.margin)}</b></td></tr>)}
      </tbody></table></div> : <div className="admin-empty"><span>Aucune facture émise sur la période.</span></div>}
      <p className="muted fin-hint">Pour suivre le coût direct d'un client, rattachez-lui une charge ou un abonnement (champ « Client concerné »).</p>
    </section>}

    {!loading && tab === 'abonnements' && <>
      <Toolbar title="Outils et abonnements" detail="Inventaire : fournisseur, client concerné, renouvellement et résiliation." onAdd={() => setForm(blank('abonnement'))} label="Ajouter un abonnement"/>
      {form && form.kind === 'abonnement' && <ExpenseForm form={form} setForm={setForm} clients={clients} onSubmit={submit} busy={busy}/>}
      <ExpenseTable rows={subscriptions} clientName={clientName} onEdit={edit} onDelete={remove} subscriptions/>
    </>}
  </div>;
}

function BudgetSourcePanel({budgetRows,clients}) {
  const sum = field => budgetRows.reduce((total,row)=>total+(Number(row[field])||0),0);
  const annualHT = sum('annual_total_ht');
  const annualTTC = sum('annual_total_ttc');
  const annualPayroll = sum('annual_payroll_ht');
  const monthlyBilledHt = budgetRows.reduce((total,row)=>total+(isMonthlyBillingMode(row.billing_mode)?(Number(row.annual_total_ht)||0)/12:0),0);
  return <section className="panel admin-panel fin-budget-source-panel">
    <div className="panel-heading"><div><div className="eyebrow">SOURCE DE RÉFÉRENCE · BUDGET NOVACAB</div><h3>Budgets contractuels du portefeuille</h3><p>Montants alimentés automatiquement depuis le module Budget. Les dossiers inactifs, transférés et archivés sont exclus.</p></div></div>
    <div className="admin-kpis"><FinKpi label="Budget annuel HT" value={fmtEuro(annualHT)} detail={`${budgetRows.length} dossier(s) actif(s) avec budget`}/><FinKpi label="Budget annuel TTC" value={fmtEuro(annualTTC)} detail="Total des budgets actifs"/><FinKpi label="Budget mensuel HT" value={fmtEuro(monthlyBilledHt)} detail="Dossiers facturés mensuellement uniquement"/><FinKpi label="Paie annuelle HT" value={fmtEuro(annualPayroll)} detail="Composante paie des budgets"/></div>
    {budgetRows.length ? <div className="table-wrap"><table><thead><tr><th>Client</th><th>Facturation</th><th>Comptabilité HT/mois</th><th>BOX HT/mois</th><th>Paie HT/an</th><th>Bilan + AG HT/an</th><th>Total HT/an</th><th>Total TTC/an</th></tr></thead><tbody>{budgetRows.slice().sort((a,b)=>String(a.client_name||'').localeCompare(String(b.client_name||''),'fr')).map(row=><tr key={row.id}><td><b>{clients.find(c=>String(c.id)===String(row.client_id))?.nom||row.client_name||'Client'}</b></td><td>{row.billing_mode||'—'}</td><td>{isMonthlyBillingMode(row.billing_mode)?fmtEuro(row.total_accounting_monthly_ht ?? row.accounting_ht):'—'}</td><td>{isMonthlyBillingMode(row.billing_mode)?fmtEuro(row.box_ht):'—'}</td><td>{fmtEuro(row.annual_payroll_ht)}</td><td>{fmtEuro(row.bilan_ag_ht)}</td><td><b>{fmtEuro(row.annual_total_ht)}</b></td><td>{fmtEuro(row.annual_total_ttc)}</td></tr>)}</tbody></table></div> : <div className="admin-empty">Aucun budget actif enregistré. Renseignez les dossiers dans le module Budget pour alimenter automatiquement ce tableau.</div>}
  </section>;
}

function HonorairesOverview({profiles,history,plans,clients,budgetRows=[],portefeuilleId,userId,onRefresh}) {
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('tous');
  const [sort,setSort]=useState('ht');
  const rows=profiles.map(p=>{
    const h=p.honoraires||{};
    const comptaHt=Number(h.compta_ht_annuel)||0;
    const comptaTtc=Number(h.compta_ttc_annuel)||0;
    const paieHt=h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0;
    const paieTtc=h.paie_active?(Number(h.paie_ttc_mensuel)||0)*12:0;
    const client=clients.find(c=>String(c.id)===String(p.client_id));
    return {id:p.client_id,nom:client?.nom||`Client ${p.client_id}`,h,comptaHt,comptaTtc,paieHt,paieTtc,ht:comptaHt+paieHt,ttc:comptaTtc+paieTtc,monthly:(comptaHt+paieHt)/12};
  }).filter(r=>r.ht||r.ttc||r.h.mensualises||r.h.paie_active);
  const sum=k=>rows.reduce((n,r)=>n+r[k],0);
  const euro=v=>fmtEuro(v);
  const active=rows.filter(r=>r.h.statut!=='suspendu');
  const monthlyRecurring=active.filter(r=>r.h.mensualises).reduce((n,r)=>n+r.monthly,0);
  const payroll=sum('paieHt');
  const countPayroll=rows.filter(r=>r.h.paie_active).length;
  const toReview=rows.filter(r=>r.h.statut==='a_revoir').length;
  const nonMonthly=rows.filter(r=>!r.h.mensualises&&r.h.statut!=='suspendu').length;
  const average=rows.length?sum('ht')/rows.length:0;
  const filtered=rows.filter(r=>{
    const match=r.nom.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr'));
    const status=filter==='tous'||(filter==='mensualises'&&r.h.mensualises)||(filter==='non_mensualises'&&!r.h.mensualises)||(filter==='paie'&&r.h.paie_active)||(filter==='a_revoir'&&r.h.statut==='a_revoir')||(filter==='suspendus'&&r.h.statut==='suspendu');
    return match&&status;
  }).sort((a,b)=>sort==='nom'?a.nom.localeCompare(b.nom,'fr'):sort==='mensuel'?b.monthly-a.monthly:sort==='paie'?b.paieHt-a.paieHt:b.ht-a.ht);
  const top=rows.slice().sort((a,b)=>b.ht-a.ht).slice(0,5);
  const maxTop=Math.max(1,...top.map(r=>r.ht));
  const totalHt=sum('ht');
  const comptaShare=totalHt?sum('ht')-payroll:0;
  return <>
    <BudgetSourcePanel budgetRows={budgetRows} clients={clients}/>
    <div className="admin-kpis">
      <FinKpi label="Honoraires contractuels annuels HT" value={euro(totalHt)} detail="Comptabilité + paie annualisée"/>
      <FinKpi label="Revenu récurrent mensualisé HT" value={euro(monthlyRecurring)} detail="Uniquement les dossiers mensualisés actifs"/>
      <FinKpi label="Honoraires annuels de paie HT" value={euro(payroll)} detail={`${countPayroll} dossier(s) avec paie`}/>
      <FinKpi label="Honoraires à revoir" value={String(toReview)} detail={`${nonMonthly} dossier(s) non mensualisé(s)`} tone={toReview?'danger':''}/>
    </div>
    <div className="fin-fees-grid">
      <section className="panel admin-panel"><div className="panel-heading"><div><h3>Composition des honoraires</h3><p>Répartition des montants contractuels annuels HT.</p></div></div>
        <div className="fin-fee-split"><div><span>Comptabilité</span><b>{euro(comptaShare)}</b></div><div><span>Paie</span><b>{euro(payroll)}</b></div></div>
        <div className="fin-fee-bar" role="img" aria-label={`Comptabilité ${euro(comptaShare)}, paie ${euro(payroll)}`}><span style={{width:`${totalHt?comptaShare/totalHt*100:0}%`}}/><i style={{width:`${totalHt?payroll/totalHt*100:0}%`}}/></div>
        <p className="muted fin-hint">Les honoraires de paie sont annualisés sur 12 mois. Les montants affichés sont contractuels, pas nécessairement facturés ni encaissés.</p>
      </section>
      <section className="panel admin-panel"><div className="panel-heading"><div><h3>Principaux clients par honoraires</h3><p>Comparaison des honoraires annuels HT.</p></div></div>
        {top.length?top.map(r=><div className="fin-top-client" key={r.id}><div><b>{r.nom}</b><strong>{euro(r.ht)}</strong></div><div className="fin-top-track"><span style={{width:`${r.ht/maxTop*100}%`}}/></div></div>):<div className="admin-empty">Aucun montant renseigné.</div>}
      </section>
    </div>
    <section className="panel admin-panel"><div className="panel-heading"><div><h3>Portefeuille clients et honoraires</h3><p>{rows.length} dossier(s) renseigné(s) · Honoraires moyens : {euro(average)} HT/an par dossier.</p></div></div>
      <div className="fin-fee-filters"><input className="admin-filter" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un client…" aria-label="Rechercher un client"/><select className="admin-filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="tous">Tous les dossiers</option><option value="mensualises">Mensualisés</option><option value="non_mensualises">Non mensualisés</option><option value="paie">Avec paie</option><option value="a_revoir">À revoir</option><option value="suspendus">Suspendus</option></select><select className="admin-filter" value={sort} onChange={e=>setSort(e.target.value)}><option value="ht">Tri : honoraires annuels</option><option value="mensuel">Tri : équivalent mensuel</option><option value="paie">Tri : honoraires de paie</option><option value="nom">Tri : nom du client</option></select></div>
      {filtered.length?<div className="table-wrap"><table><thead><tr><th>Client</th><th>Mensualisés</th><th>Paie</th><th>Comptabilité HT/an</th><th>Paie HT/mois</th><th>Total HT/an</th><th>Total TTC/an</th><th>Équiv. HT/mois</th><th>Statut</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><b>{r.nom}</b></td><td>{r.h.mensualises?'Oui':'Non'}</td><td>{r.h.paie_active?'Oui':'Non'}</td><td>{euro(r.comptaHt)}</td><td>{r.h.paie_active?euro(Number(r.h.paie_ht_mensuel)||0):'—'}</td><td><b>{euro(r.ht)}</b></td><td>{euro(r.ttc)}</td><td>{euro(r.monthly)}</td><td><span className={`admin-status ${r.h.statut==='a_revoir'?'amber':r.h.statut==='suspendu'?'gray':'green'}`}>{r.h.statut==='a_revoir'?'À revoir':r.h.statut==='suspendu'?'Suspendus':'Actifs'}</span></td></tr>)}</tbody></table></div>:<div className="admin-empty"><span>{rows.length?'Aucun client ne correspond aux filtres.':'Aucun honoraire renseigné dans les fiches clients pour le moment.'}</span></div>}
    </section>
    <FeeStagnationMonitor profiles={profiles} history={history} clients={clients}/>
    <FeeIncreaseSimulator profiles={profiles} clients={clients}/>
    <AnnualFeeRevaluationPlan profiles={profiles} plans={plans} clients={clients} portefeuilleId={portefeuilleId} userId={userId} onRefresh={onRefresh}/>
    <FeeHistoryComparison history={history} clients={clients}/>
    <div className="fin-fee-note"><AlertCircle size={15}/><span><b>Lecture des comparaisons :</b> les évolutions annuelles sont calculées à partir des tarifs historisés et de leurs dates d'effet. Les données antérieures à la mise en place de l'historique ne sont pas reconstituées : le premier état enregistré constitue le point de départ fiable.</span></div>
  </>;
}


function FeeStagnationMonitor({profiles,history,clients}) {
  const [threshold,setThreshold]=useState('2');
  const today=new Date(); today.setHours(0,0,0,0);
  const euro=fmtEuro;
  const rows=profiles.map(profile=>{
    const h=profile.honoraires||{};
    const current=(Number(h.compta_ht_annuel)||0)+(h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0);
    if(!current || h.statut==='suspendu') return null;
    const events=(history||[]).filter(x=>String(x.client_id)===String(profile.client_id))
      .sort((a,b)=>String(a.effective_date).localeCompare(String(b.effective_date))||String(a.recorded_at).localeCompare(String(b.recorded_at)));
    let previous=null, lastIncrease=null;
    events.forEach(event=>{
      const value=event.honoraires||{};
      const amount=(Number(value.compta_ht_annuel)||0)+(value.paie_active?(Number(value.paie_ht_mensuel)||0)*12:0);
      if(previous!==null && amount>previous) lastIncrease=event.effective_date;
      previous=amount;
    });
    const baseline=events[0]?.effective_date||h.date_effet||null;
    const reference=lastIncrease||baseline;
    if(!reference) return {id:profile.client_id,nom:clients.find(c=>String(c.id)===String(profile.client_id))?.nom||`Client ${profile.client_id}`,current,reference:null,years:null};
    const start=new Date(`${String(reference).slice(0,10)}T00:00:00`);
    const years=Math.max(0,(today-start)/ (365.2425*24*60*60*1000));
    return {id:profile.client_id,nom:clients.find(c=>String(c.id)===String(profile.client_id))?.nom||`Client ${profile.client_id}`,current,reference,years,lastIncrease};
  }).filter(Boolean);
  const aged=rows.filter(r=>r.years!==null&&r.years>=Number(threshold)).sort((a,b)=>b.years-a.years);
  const counts=[2,3,5].map(n=>({n,count:rows.filter(r=>r.years!==null&&r.years>=n).length}));
  const labelDate=d=>d?new Date(`${String(d).slice(0,10)}T00:00:00`).toLocaleDateString('fr-FR'):'Non disponible';
  return <section className="panel admin-panel">
    <div className="panel-heading"><div><h3>Surveillance des augmentations d’honoraires</h3><p>Repérage des dossiers sans augmentation tarifaire depuis 2, 3 ou 5 ans, sur la base de l’historique disponible.</p></div></div>
    <div className="admin-kpis">
      {counts.map(x=><FinKpi key={x.n} label={`Sans hausse depuis ${x.n} ans`} value={x.count} detail="Dossiers actifs concernés" tone={x.count?'danger':''}/>)}
      <FinKpi label="Dossiers analysables" value={rows.filter(r=>r.years!==null).length} detail={`${rows.filter(r=>r.years===null).length} sans date de référence`}/>
    </div>
    <div className="fin-fee-filters"><label className="muted">Afficher les dossiers sans hausse depuis</label><select className="admin-filter" value={threshold} onChange={e=>setThreshold(e.target.value)}><option value="2">2 ans</option><option value="3">3 ans</option><option value="5">5 ans</option></select></div>
    {aged.length?<div className="table-wrap"><table><thead><tr><th>Client</th><th>Honoraires actuels HT/an</th><th>Dernière hausse / référence</th><th>Ancienneté</th><th>Priorité</th></tr></thead><tbody>{aged.map(r=><tr key={r.id}><td><b>{r.nom}</b></td><td>{euro(r.current)}</td><td>{labelDate(r.lastIncrease||r.reference)}</td><td>{r.years.toLocaleString('fr-FR',{maximumFractionDigits:1})} ans</td><td><span className={`admin-status ${r.years>=5?'red':r.years>=3?'amber':'gray'}`}>{r.years>=5?'Prioritaire':r.years>=3?'À programmer':'À surveiller'}</span></td></tr>)}</tbody></table></div>:<div className="admin-empty">Aucun dossier ne dépasse ce seuil avec les dates actuellement disponibles.</div>}
    <p className="muted fin-hint">La date retenue est celle de la dernière hausse réellement enregistrée. En l’absence de hausse antérieure, le premier état historisé sert de référence ; l’historique ne reconstitue pas les augmentations antérieures à son activation.</p>
  </section>;
}


function FeeIncreaseSimulator({profiles,clients}) {
  const [rate,setRate]=useState('5');
  const [selected,setSelected]=useState([]);
  const percent=Number(rate)||0;
  const rows=(profiles||[]).map(profile=>{
    const h=profile.honoraires||{};
    const current=(Number(h.compta_ht_annuel)||0)+(h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0);
    if(!current || h.statut==='suspendu') return null;
    const client=(clients||[]).find(c=>String(c.id)===String(profile.client_id));
    return {id:String(profile.client_id),name:client?.nom||`Client ${profile.client_id}`,current};
  }).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  const selectedRows=rows.filter(row=>selected.includes(row.id));
  const currentTotal=selectedRows.reduce((sum,row)=>sum+row.current,0);
  const gain=currentTotal*percent/100;
  const euro=fmtEuro;
  const toggle=id=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const allSelected=rows.length>0&&selected.length===rows.length;
  return <section className="panel admin-panel fee-increase-simulator">
    <div className="panel-heading"><div><h3>Simulateur de revalorisation des honoraires</h3><p>Estimez le revenu supplémentaire annuel en appliquant une hausse uniforme aux clients sélectionnés. Simulation indicative, sans modification des contrats ni des fiches clients.</p></div></div>
    <div className="fin-fee-filters fee-sim-controls">
      <label className="fee-sim-rate">Taux de revalorisation
        <select className="admin-filter" value={rate} onChange={e=>setRate(e.target.value)}>
          <option value="5">+5 %</option><option value="10">+10 %</option><option value="15">+15 %</option>
        </select>
      </label>
      <div className="fee-sim-actions">
        <button type="button" className="admin-filter" onClick={()=>setSelected(allSelected?[]:rows.map(row=>row.id))}>{allSelected?'Tout désélectionner':'Sélectionner tous les clients'}</button>
      </div>
    </div>
    <div className="admin-kpis">
      <FinKpi label="Clients sélectionnés" value={selectedRows.length} detail={`${rows.length} dossier(s) actifs avec honoraires`}/>
      <FinKpi label="Honoraires actuels HT/an" value={euro(currentTotal)} detail="Périmètre sélectionné"/>
      <FinKpi label={`Gain supplémentaire HT/an (+${percent} %)`} value={euro(gain)} detail={`Soit ${euro(gain/12)} HT/mois`} tone={gain?'success':''}/>
      <FinKpi label="Nouveau total HT/an" value={euro(currentTotal+gain)} detail="Après revalorisation simulée"/>
    </div>
    {rows.length?<div className="table-wrap"><table><thead><tr><th>Sélection</th><th>Client</th><th>Honoraires actuels HT/an</th><th>Honoraires après hausse</th><th>Gain annuel HT</th></tr></thead><tbody>
      {rows.map(row=>{const checked=selected.includes(row.id);const uplift=row.current*percent/100;return <tr key={row.id} className={checked?'fee-sim-selected':''}>
        <td><input type="checkbox" checked={checked} onChange={()=>toggle(row.id)} aria-label={`Inclure ${row.name} dans la simulation`}/></td>
        <td><b>{row.name}</b></td><td>{euro(row.current)}</td><td>{checked?euro(row.current+uplift):'—'}</td><td>{checked?`+${euro(uplift)}`:'—'}</td>
      </tr>;})}
    </tbody></table></div>:<div className="admin-empty">Aucun dossier actif avec des honoraires annuels renseignés.</div>}
    <p className="muted fin-hint">Le calcul porte sur les honoraires contractuels annuels HT (comptabilité + paie annualisée). Les montants sont théoriques, avant éventuels effets de TVA, remises, négociations ou départs de clients. Aucune donnée n'est enregistrée.</p>
  </section>;
}

function AnnualFeeRevaluationPlan({profiles,plans,clients,portefeuilleId,userId,onRefresh}) {
  const [rate,setRate]=useState('5');
  const [effectiveDate,setEffectiveDate]=useState(()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+1);return toLocalDateOnly(d);});
  const [campaignYear,setCampaignYear]=useState(String(new Date().getFullYear()));
  const [selected,setSelected]=useState([]);
  const [notes,setNotes]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [localError,setLocalError]=useState('');
  const euro=fmtEuro;
  const rows=(profiles||[]).map(profile=>{
    const h=profile.honoraires||{};
    const current=(Number(h.compta_ht_annuel)||0)+(h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0);
    if(!current||h.statut==='suspendu') return null;
    const client=(clients||[]).find(c=>String(c.id)===String(profile.client_id));
    return {id:String(profile.client_id),name:client?.nom||`Client ${profile.client_id}`,current,honoraires:h};
  }).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  const selectedRows=rows.filter(r=>selected.includes(r.id));
  const pct=Number(rate)||0;
  const projected=selectedRows.reduce((n,r)=>n+r.current*(1+pct/100),0);
  const gain=selectedRows.reduce((n,r)=>n+r.current*pct/100,0);
  const allSelected=rows.length>0&&selectedRows.length===rows.length;
  const toggle=id=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const duplicateIds=new Set((plans||[]).filter(p=>Number(p.campaign_year)===Number(campaignYear)&&!['refusee'].includes(p.status)).map(p=>String(p.client_id)));
  const available=selectedRows.filter(r=>!duplicateIds.has(r.id));
  function scaledHonoraires(h) {
    const next={...h};
    ['compta_ht_annuel','compta_ttc_annuel','paie_ht_mensuel','paie_ttc_mensuel'].forEach(key=>{
      if(h[key]!==undefined&&h[key]!==null&&h[key]!=='') next[key]=Math.round((Number(h[key])||0)*(1+pct/100)*100)/100;
    });
    next.date_effet=effectiveDate;
    return next;
  }
  async function createPlan(){
    if(!selectedRows.length||!effectiveDate||!campaignYear) return;
    if(!available.length){setLocalError('Tous les clients sélectionnés disposent déjà d’une proposition pour cette campagne.');return;}
    setBusy(true);setLocalError('');setMessage('');
    try {
      const payload=available.map(r=>{
        const proposed=scaledHonoraires(r.honoraires);
        const newAnnual=(Number(proposed.compta_ht_annuel)||0)+(proposed.paie_active?(Number(proposed.paie_ht_mensuel)||0)*12:0);
        return {portefeuille_id:portefeuilleId,client_id:r.id,client_name_snapshot:r.name,campaign_year:Number(campaignYear),rate_percent:pct,current_annual_ht:r.current,proposed_annual_ht:newAnnual,annual_gain_ht:newAnnual-r.current,effective_date:effectiveDate,current_honoraires:r.honoraires,proposed_honoraires:proposed,status:'a_valider',notes:notes.trim(),created_by:userId};
      });
      const {error}=await supabase.from('process_fee_revaluation_plans').insert(payload);
      if(error) throw error;
      setSelected([]);setNotes('');setMessage(`${payload.length} proposition(s) enregistrée(s) et transmise(s) à la validation de la direction.`);
      await onRefresh?.();
    } catch(e){setLocalError(e?.message||'Impossible de créer le plan de revalorisation.');}
    finally{setBusy(false);}
  }
  async function changeStatus(plan,status){
    setBusy(true);setLocalError('');setMessage('');
    try{
      const patch={status,updated_at:new Date().toISOString()};
      if(status==='validee'){patch.approved_by=userId;patch.approved_at=new Date().toISOString();}
      if(status==='refusee'){patch.approved_by=userId;patch.approved_at=new Date().toISOString();}
      const {error}=await supabase.from('process_fee_revaluation_plans').update(patch).eq('id',plan.id).eq('portefeuille_id',portefeuilleId);
      if(error) throw error;
      setMessage(status==='validee'?'Proposition validée. Elle sera appliquée à la date prévue.':'Proposition refusée.');
      await onRefresh?.();
    }catch(e){setLocalError(e?.message||'Mise à jour impossible.');}
    finally{setBusy(false);}
  }
  async function applyPlan(plan){
    if(!window.confirm(`Appliquer la revalorisation de ${plan.client_name_snapshot} (${Number(plan.rate_percent).toLocaleString('fr-FR')} %) ? Les honoraires de la fiche client seront mis à jour et historisés à la date d'effet.`)) return;
    setBusy(true);setLocalError('');setMessage('');
    try{
      const {error}=await supabase.rpc('process_apply_fee_revaluation',{p_plan_id:plan.id});
      if(error) throw error;
      setMessage(`Revalorisation appliquée pour ${plan.client_name_snapshot}. Les nouveaux honoraires sont enregistrés dans l’historique.`);
      await onRefresh?.();
    }catch(e){setLocalError(e?.message||'Application impossible. Vérifiez que les honoraires du client n’ont pas changé depuis la proposition.');}
    finally{setBusy(false);}
  }
  const today=toLocalDateOnly();
  const statusLabel={a_valider:'À valider',validee:'Validée',refusee:'Refusée',appliquee:'Appliquée'};
  const statusTone={a_valider:'amber',validee:'blue',refusee:'gray',appliquee:'green'};
  const ordered=(plans||[]).slice().sort((a,b)=>String(b.effective_date).localeCompare(String(a.effective_date))||String(a.client_name_snapshot).localeCompare(String(b.client_name_snapshot),'fr'));
  return <section className="panel admin-panel fee-annual-plan">
    <div className="panel-heading"><div><h3>Plan annuel de revalorisation</h3><p>Préparez les augmentations, soumettez-les à validation, programmez leur date d'effet puis suivez leur application réelle.</p></div></div>
    {localError&&<div className="admin-alert error"><AlertCircle size={15}/>{localError}</div>}{message&&<div className="admin-alert success"><CheckCircle2 size={15}/>{message}</div>}
    <div className="fin-fee-filters fee-sim-controls">
      <label className="fee-sim-rate">Campagne<select className="admin-filter" value={campaignYear} onChange={e=>setCampaignYear(e.target.value)}>{[new Date().getFullYear()-1,new Date().getFullYear(),new Date().getFullYear()+1].map(y=><option key={y} value={y}>{y}</option>)}</select></label>
      <label className="fee-sim-rate">Taux proposé<select className="admin-filter" value={rate} onChange={e=>setRate(e.target.value)}><option value="5">+5 %</option><option value="10">+10 %</option><option value="15">+15 %</option><option value="custom" disabled>Autre taux non disponible</option></select></label>
      <label className="fee-sim-rate">Date d'effet<input className="admin-filter" type="date" value={effectiveDate} onChange={e=>setEffectiveDate(e.target.value)} min={today}/></label>
    </div>
    <div className="fin-fee-filters"><input className="admin-filter" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Note de campagne (facultatif)" aria-label="Note de campagne"/><div className="fee-sim-actions"><button type="button" className="admin-filter" onClick={()=>setSelected(allSelected?[]:rows.map(r=>r.id))}>{allSelected?'Tout désélectionner':'Sélectionner tous les clients'}</button></div></div>
    <div className="admin-kpis"><FinKpi label="Clients sélectionnés" value={selectedRows.length} detail={`${available.length} proposition(s) nouvelle(s) possible(s)`}/><FinKpi label="Honoraires actuels HT/an" value={euro(selectedRows.reduce((n,r)=>n+r.current,0))} detail="Périmètre sélectionné"/><FinKpi label="Gain annuel potentiel" value={`+${euro(gain)}`} detail={`Soit +${euro(gain/12)} HT/mois`} tone={gain?'success':''}/><FinKpi label="Nouveau total HT/an" value={euro(projected)} detail="Après revalorisation proposée"/></div>
    {rows.length?<div className="table-wrap"><table><thead><tr><th>Choisir</th><th>Client</th><th>Honoraires HT/an</th><th>Après hausse</th><th>Gain annuel</th><th>Campagne</th></tr></thead><tbody>{rows.map(r=>{const checked=selected.includes(r.id);const newValue=r.current*(1+pct/100);return <tr key={r.id} className={checked?'fee-sim-selected':''}><td><input type="checkbox" checked={checked} onChange={()=>toggle(r.id)} aria-label={`Sélectionner ${r.name}`} disabled={duplicateIds.has(r.id)}/></td><td><b>{r.name}</b></td><td>{euro(r.current)}</td><td>{checked?euro(newValue):'—'}</td><td>{checked?`+${euro(newValue-r.current)}`:'—'}</td><td>{duplicateIds.has(r.id)?<span className="admin-status gray">Déjà planifié</span>:'Disponible'}</td></tr>;})}</tbody></table></div>:<div className="admin-empty">Aucun dossier actif avec des honoraires annuels renseignés.</div>}
    <div className="fee-plan-submit"><button type="button" className="primary-button" onClick={createPlan} disabled={busy||!available.length||!effectiveDate}> <Plus size={14}/> {busy?'Enregistrement…':`Créer ${available.length} proposition(s)`}</button><p className="muted fin-hint">La création n'applique aucune hausse : chaque proposition reste en attente de validation. Les clients déjà planifiés pour cette campagne sont bloqués pour éviter les doublons.</p></div>
    <h4 className="fin-history-subtitle">Suivi des propositions et des augmentations</h4>
    {ordered.length?<div className="table-wrap"><table><thead><tr><th>Campagne</th><th>Client</th><th>Tarif actuel HT/an</th><th>Nouveau HT/an</th><th>Gain annuel</th><th>Date d'effet</th><th>Statut</th><th>Actions</th></tr></thead><tbody>{ordered.map(plan=>{const due=String(plan.effective_date)<=today;return <tr key={plan.id}><td>{plan.campaign_year}</td><td><b>{plan.client_name_snapshot}</b></td><td>{euro(plan.current_annual_ht)}</td><td>{euro(plan.proposed_annual_ht)}</td><td>+{euro(plan.annual_gain_ht)}</td><td>{dateFr(plan.effective_date)}</td><td><span className={`admin-status ${statusTone[plan.status]||'gray'}`}>{plan.status==='validee'&&!due?'Programmée':statusLabel[plan.status]||plan.status}</span></td><td><div className="fee-plan-actions">{plan.status==='a_valider'&&<><button type="button" className="admin-filter" disabled={busy} onClick={()=>changeStatus(plan,'validee')}>Valider</button><button type="button" className="admin-filter" disabled={busy} onClick={()=>changeStatus(plan,'refusee')}>Refuser</button></>}{plan.status==='validee'&&due&&<button type="button" className="primary-button" disabled={busy} onClick={()=>applyPlan(plan)}>Appliquer</button>}</div></td></tr>;})}</tbody></table></div>:<div className="admin-empty">Aucune proposition de revalorisation enregistrée pour le moment.</div>}
    <p className="muted fin-hint">Une proposition validée avec une date future est programmée mais n'est pas appliquée automatiquement. À la date prévue, la direction déclenche « Appliquer ». L'application met à jour la fiche client et alimente l'historique tarifaire. Si les honoraires ont changé depuis la proposition, l'application est bloquée pour éviter d'écraser une modification plus récente.</p>
  </section>;
}

function FeeHistoryComparison({history,clients}) {
  const euro = fmtEuro;
  const annualRows = useMemo(() => {
    const observedYears = (history || []).map(x => Number(String(x.effective_date || '').slice(0,4))).filter(Boolean);
    const firstYear = observedYears.length ? Math.min(...observedYears) : new Date().getFullYear();
    const lastYear = Math.max(new Date().getFullYear(), ...observedYears);
    const years = Array.from({length: Math.max(1, lastYear-firstYear+1)}, (_,i)=>firstYear+i);
    return years.map(year => {
      const latest = new Map();
      (history || []).filter(x => String(x.effective_date || '').slice(0,4) <= String(year)).forEach(x => {
        const key=String(x.client_id);
        const prior=latest.get(key);
        if(!prior || String(x.effective_date)>String(prior.effective_date) || (x.effective_date===prior.effective_date && x.recorded_at>prior.recorded_at)) latest.set(key,x);
      });
      const total=[...latest.values()].reduce((sum,row)=>{
        const h=row.honoraires||{};
        const compta=Number(h.compta_ht_annuel)||0;
        const paie=h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0;
        return sum + (h.statut==='suspendu'?0:compta+paie);
      },0);
      return {year,total,clients:latest.size};
    });
  },[history]);
  const latestChanges=useMemo(()=>{
    const ordered=[...(history||[])].sort((a,b)=>String(a.effective_date).localeCompare(String(b.effective_date))||String(a.recorded_at).localeCompare(String(b.recorded_at)));
    const priorByClient=new Map();
    return ordered.map(row=>{const h=row.honoraires||{};const current=(Number(h.compta_ht_annuel)||0)+(h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0);const previous=priorByClient.get(String(row.client_id));priorByClient.set(String(row.client_id),current);return {...row,currentHt:current,previousHt:previous};}).filter(row=>row.change_type==='modification').reverse().slice(0,12);
  },[history]);
  return <section className="panel admin-panel fee-history-panel"><div className="panel-heading fee-history-heading"><div><h3>Évolution historique des honoraires</h3><p>Comparaison des honoraires annuels HT selon les tarifs applicables à chaque date d'effet.</p></div></div>
    {annualRows.length>0 ? <><div className="table-wrap fee-history-table"><table><thead><tr><th>Exercice</th><th>Honoraires annuels HT</th><th>Écart vs exercice précédent</th><th>Évolution</th><th>Dossiers historisés</th></tr></thead><tbody>{annualRows.map((r,i)=>{const prev=annualRows[i-1];const delta=prev?r.total-prev.total:null;const pct=prev&&prev.total?delta/prev.total*100:null;return <tr key={r.year}><td><b>{r.year}</b></td><td>{euro(r.total)}</td><td>{delta===null?'—':`${delta>0?'+':''}${euro(delta)}`}</td><td>{pct===null?'—':`${pct>0?'+':''}${pct.toLocaleString('fr-FR',{maximumFractionDigits:1})} %`}</td><td>{r.clients}</td></tr>;})}</tbody></table></div>
      {latestChanges.length>0&&<><h4 className="fin-history-subtitle">Dernières évolutions tarifaires</h4><div className="table-wrap fee-history-table"><table><thead><tr><th>Client</th><th>Date d'effet</th><th>Ancien HT/an</th><th>Nouveau HT/an</th><th>Variation</th><th>Enregistré le</th></tr></thead><tbody>{latestChanges.map(x=>{const h=x.honoraires||{};const ht=(Number(h.compta_ht_annuel)||0)+(h.paie_active?(Number(h.paie_ht_mensuel)||0)*12:0);return <tr key={x.id}><td>{clients.find(c=>String(c.id)===String(x.client_id))?.nom||`Client ${x.client_id}`}</td><td>{dateFr(x.effective_date)}</td><td>{x.previousHt===undefined?'—':euro(x.previousHt)}</td><td>{euro(x.currentHt)}</td><td>{x.previousHt===undefined||!x.previousHt?'—':`${((x.currentHt-x.previousHt)/x.previousHt*100)>0?'+':''}${(((x.currentHt-x.previousHt)/x.previousHt*100)).toLocaleString('fr-FR',{maximumFractionDigits:1})} %`}</td><td>{dateFr(x.recorded_at)}</td></tr>;})}</tbody></table></div></>}
    </> : <div className="admin-empty"><span>Aucun historique disponible. La migration dédiée créera un premier état de référence à partir des honoraires actuellement enregistrés.</span></div>}
  </section>;
}

function FinKpi({ label, value, detail, tone }) { return <div className={`admin-kpi ${tone || ''}`}><small>{label}</small><strong>{value}</strong><em>{detail}</em></div>; }
function Toolbar({ title, detail, onAdd, label }) { return <div className="fin-toolbar"><div><h3>{title}</h3><p>{detail}</p></div><button className="primary-button" onClick={onAdd}><Plus size={14}/> {label}</button></div>; }

function BarChart({ series }) {
  const months = series[0].rows.map(r => r.month);
  const max = Math.max(1, ...series.flatMap(s => s.rows.map(r => r.value)));
  const W = 720, H = 190, pad = 26, gw = (W - pad) / months.length;
  return <div className="fin-chart"><svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label="Chiffre d'affaires et charges sur 12 mois">
    {[0, .5, 1].map(t => <g key={t}><line x1={pad} x2={W} y1={H - H * t} y2={H - H * t} stroke="#e8ebf0"/><text x={0} y={H - H * t + 3} fontSize="8" fill="#8790a0">{t ? `${Math.round(max * t / 1000)} k` : '0'}</text></g>)}
    {months.map((m, i) => <g key={m}>
      {series.map((s, j) => { const h = H * s.rows[i].value / max; return <rect key={s.name} x={pad + i * gw + gw * (.14 + j * .36)} y={H - h} width={gw * .32} height={h} rx="2" fill={s.color}><title>{`${s.name} — ${monthLabel(m)} : ${fmtEuro(s.rows[i].value)}`}</title></rect>; })}
      <text x={pad + i * gw + gw / 2} y={H + 14} fontSize="8" textAnchor="middle" fill="#8790a0">{monthLabel(m)}</text></g>)}
  </svg><div className="fin-legend">{series.map(s => <span key={s.name}><i style={{ background: s.color }}/>{s.name}</span>)}</div></div>;
}

function FacturationTab({ invoices, forecast, now, clientName }) {
  const rec = receivables(invoices, now);
  const issued = invoices.filter(i => ['issued', 'sent', 'partially_paid', 'overdue', 'paid'].includes(i.status));
  const paid = issued.filter(i => i.status === 'paid');
  const rows = rec.open.slice().sort((a, b) => String(a.due_date || '').localeCompare(String(b.due_date || '')));
  return <>
    <div className="admin-kpis">
      <FinKpi label="Factures émises" value={issued.length} detail="Toutes périodes"/>
      <FinKpi label="Factures réglées" value={paid.length} detail="Statut payée"/>
      <FinKpi label="Impayées (TTC)" value={fmtEuro(rec.openTotal)} detail={`${rec.open.length} facture(s) ouverte(s)`}/>
      <FinKpi label="En retard (TTC)" value={fmtEuro(rec.overdueTotal)} detail={`${rec.overdue.length} facture(s) échue(s)`} tone={rec.overdue.length ? 'danger' : ''}/>
    </div>
    <section className="panel admin-panel"><div className="panel-heading"><div><h3>Prévisionnel d'encaissement</h3><p>Soldes restant dus classés par mois d'échéance (retards inclus dans le mois courant).</p></div></div>
      <div className="fin-forecast">{forecast.months.map(m => <div key={m.month}><small>{monthLabel(m.month)}</small><b>{fmtEuro(m.value)}</b></div>)}<div><small>Plus tard</small><b>{fmtEuro(forecast.later)}</b></div></div></section>
    <section className="panel admin-panel"><div className="panel-heading"><div><h3>Factures à encaisser</h3><p>Triées par échéance.</p></div></div>
      {rows.length ? <div className="table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Échéance</th><th>Reste dû TTC</th><th></th></tr></thead><tbody>
        {rows.map(i => <tr key={i.id}><td>{i.invoice_number || '—'}</td><td>{clientName(i.client_id) || i.client_snapshot?.name || '—'}</td><td>{dateFr(i.due_date)}</td><td>{fmtEuro(invoiceOutstanding(i))}</td><td>{isInvoiceOverdue(i, now) ? <span className="admin-status amber">En retard</span> : null}</td></tr>)}
      </tbody></table></div> : <div className="admin-empty"><CheckCircle2 size={22}/><span>Aucune facture en attente de règlement.</span></div>}
    </section>
  </>;
}

function ByCategory({ expenses, months }) {
  const rows = Object.entries(EXPENSE_CATEGORIES).map(([key, label]) => {
    const list = expenses.filter(e => e.category === key);
    const series = expensesByMonth(list, months);
    return { key, label, current: series[11].value, avg: Math.round(series.slice(8, 11).reduce((s, r) => s + r.value, 0) / 3) };
  }).filter(r => r.current || r.avg);
  if (!rows.length) return null;
  return <section className="panel admin-panel"><div className="panel-heading"><div><h3>Charges du mois par catégorie</h3><p>Comparées à la moyenne des trois mois précédents (HT).</p></div></div>
    <div className="table-wrap"><table><thead><tr><th>Catégorie</th><th>Ce mois</th><th>Moyenne 3 mois</th></tr></thead><tbody>{rows.map(r => <tr key={r.key}><td>{r.label}</td><td>{fmtEuro(r.current)}</td><td>{fmtEuro(r.avg)}</td></tr>)}</tbody></table></div></section>;
}

function ExpenseTable({ rows, clientName, onEdit, onDelete, subscriptions }) {
  if (!rows.length) return <section className="panel admin-panel"><div className="admin-empty"><span>{subscriptions ? 'Aucun abonnement enregistré.' : 'Aucune charge enregistrée.'}</span></div></section>;
  return <section className="panel admin-panel"><div className="table-wrap"><table><thead><tr><th>Libellé</th><th>Fournisseur</th><th>Catégorie</th><th>Montant HT</th><th>{subscriptions ? 'Mensuel' : 'Début'}</th>{subscriptions && <th>Client</th>}{subscriptions && <th>Renouvellement</th>}<th>Statut</th><th></th></tr></thead><tbody>
    {rows.map(e => <tr key={e.id}><td>{e.label}</td><td>{e.supplier || '—'}</td><td>{EXPENSE_CATEGORIES[e.category]}</td><td>{fmtEuro(e.amount_ht)} <small>{RECURRENCE_LABELS[e.recurrence].toLowerCase()}</small></td>
      <td>{subscriptions ? fmtEuro(monthlyEquivalent(e)) : dateFr(e.start_date)}</td>{subscriptions && <td>{clientName(e.client_id) || '—'}</td>}{subscriptions && <td>{dateFr(e.renewal_date)}</td>}
      <td><span className={`admin-status ${e.status === 'actif' ? 'green' : e.status === 'a_resilier' ? 'amber' : 'gray'}`}>{EXPENSE_STATUS[e.status]}</span></td>
      <td className="fin-actions"><button className="text-button" onClick={() => onEdit(e)}>Modifier <ArrowRight size={12}/></button><button className="text-button" onClick={() => onDelete(e)} aria-label="Supprimer"><Trash2 size={13}/></button></td></tr>)}
  </tbody></table></div></section>;
}

function ExpenseForm({ form, setForm, clients, onSubmit, busy }) {
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));
  return <form className="panel admin-form" onSubmit={onSubmit}>
    <div className="panel-heading"><div><h3>{form.id ? 'Modifier' : 'Nouvelle'} {form.kind === 'abonnement' ? 'abonnement' : 'charge'}</h3></div><button type="button" className="text-button" onClick={() => setForm(null)}><X size={14}/> Fermer</button></div>
    <div className="admin-form-grid">
      <label>Libellé<input required value={form.label} onChange={set('label')} placeholder={form.kind === 'abonnement' ? 'Ex. Licence logiciel' : 'Ex. Loyer du cabinet'}/></label>
      <label>Fournisseur<input value={form.supplier} onChange={set('supplier')}/></label>
      <label>Catégorie<select value={form.category} onChange={set('category')}>{Object.entries(EXPENSE_CATEGORIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Montant HT (€)<input required inputMode="decimal" value={form.amount_ht} onChange={set('amount_ht')}/></label>
      <label>Récurrence<select value={form.recurrence} onChange={set('recurrence')}>{Object.entries(RECURRENCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Client concerné<select value={form.client_id} onChange={set('client_id')}><option value="">Cabinet (aucun client)</option>{clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
      <label>Début<input required type="date" value={form.start_date} onChange={set('start_date')}/></label>
      <label>Fin (si connue)<input type="date" value={form.end_date} onChange={set('end_date')}/></label>
      <label>Prochain renouvellement<input type="date" value={form.renewal_date} onChange={set('renewal_date')}/></label>
      <label>Statut<select value={form.status} onChange={set('status')}>{Object.entries(EXPENSE_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      {form.status === 'resilie' && <label>Date de résiliation effective<input required type="date" value={form.cancellation_date} onChange={set('cancellation_date')}/></label>}
      <label className="full">Notes<textarea rows={2} value={form.notes} onChange={set('notes')}/></label>
    </div>
    <div className="admin-form-footer"><span>Une charge résiliée cesse d'être comptée après sa date de résiliation ou de fin.</span><button className="primary-button" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button></div>
  </form>;
}
