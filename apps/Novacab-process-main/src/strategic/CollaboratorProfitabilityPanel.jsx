import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Save, Users, BriefcaseBusiness, Building2 } from 'lucide-react';
import { supabase } from '../supabase';
import './collaboratorProfitability.css';
import { buildPortfolioProfitability } from './portfolioProfitability';
import { buildClientProfitability } from './clientProfitability';
import { toValidatedProfitabilityEntries } from './novacabTempsAdapter';
import { summarizeValidatedTime, groupValidatedTimeByMission, getTimeBudgetStatus } from './timeUtilization';
import { calculateAnnualTimeBudget, TIME_BUDGET_SERVICES } from './timeBudgetFromFinancial';

const money = value => new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(Number(value)||0);
const ratio = value => Number.isFinite(value) ? `${value.toFixed(2).replace('.',',')}×` : '—';
const asNumber = value => value === '' || value == null ? null : Number(value);
const norm = value => String(value || '').trim().toLocaleLowerCase('fr');

export default function CollaboratorProfitabilityPanel({ portfolioId, year, clients, budgets, canManage }) {
  const [team,setTeam] = useState([]), [teamMembers,setTeamMembers] = useState([]), [costs,setCosts] = useState([]), [loading,setLoading] = useState(true);
  const [timeEntries,setTimeEntries] = useState([]), [timeValidations,setTimeValidations] = useState([]), [invoices,setInvoices] = useState([]), [receipts,setReceipts] = useState([]), [timeDataError,setTimeDataError] = useState('');
  const [timeBudgets,setTimeBudgets] = useState([]), [missionTasks,setMissionTasks] = useState([]), [timeBudgetDrafts,setTimeBudgetDrafts] = useState({}), [timeBudgetSaving,setTimeBudgetSaving] = useState('');
  const [timeBudgetRates,setTimeBudgetRates] = useState([]), [timeBudgetRateDrafts,setTimeBudgetRateDrafts] = useState({}), [timeBudgetRateSaving,setTimeBudgetRateSaving] = useState('');
  const [selectedYear,setSelectedYear] = useState(Number(year));
  const [saving,setSaving] = useState(''), [error,setError] = useState(''), [notice,setNotice] = useState('');
  const [drafts,setDrafts] = useState({});
  useEffect(()=>{
    let cancelled=false;
    async function load(){
      if(!portfolioId){setTeam([]);setCosts([]);setLoading(false);return;}
      setLoading(true);setError('');
      const fromDate = `${Number(selectedYear)}-01-01`;
      const toDate = `${Number(selectedYear)}-12-31`;
      const validationFrom = `${Number(selectedYear)-1}-12-25`;
      const [peopleResult,costResult,membersResult,timeResult,validationResult,invoiceResult,receiptResult,timeBudgetResult,missionTaskResult,timeBudgetRateResult]=await Promise.all([
        supabase.rpc('pilotage_list_portfolio_collaborators_v2'),
        supabase.from('process_collaborator_costs').select('id,team_member_id,budget_year,annual_gross_salary,annual_employer_cost,annual_productive_hours,target_gross_multiple,target_employer_multiple').eq('portefeuille_id',String(portfolioId)).eq('budget_year',Number(selectedYear)),
        supabase.from('team').select('id,auth_user_id,nom,role,statut').eq('portefeuille_id',String(portfolioId)),
        supabase.from('novacab_time_entries').select('id,owner_id,entry_date,client_id,activity_scope,internal_category,client_label_snapshot,mission_label_snapshot,duration_minutes,is_billable,mission_task_id,description').eq('portefeuille_id',String(portfolioId)).gte('entry_date',fromDate).lte('entry_date',toDate).limit(10000),
        supabase.from('novacab_time_week_validations').select('owner_id,week_start,is_complete,validated_at').eq('portefeuille_id',String(portfolioId)).gte('week_start',validationFrom).lte('week_start',toDate).limit(5000),
        supabase.from('pilotage_invoices').select('id,client_id,issue_date,status,totals,source_metadata').eq('portefeuille_id',String(portfolioId)).gte('issue_date',fromDate).lte('issue_date',toDate).limit(10000),
        supabase.from('pilotage_receipts').select('id,client_id,receipt_date,amount').eq('portefeuille_id',String(portfolioId)).gte('receipt_date',fromDate).lte('receipt_date',toDate).limit(10000),
        supabase.from('process_time_budgets').select('id,client_id,mission_task_id,budget_year,budget_key,budget_minutes,alert_threshold_percent').eq('portefeuille_id',String(portfolioId)).eq('budget_year',Number(selectedYear)),
        supabase.from('novacab_mission_tasks').select('id,title,client_id,portefeuille_id').eq('portefeuille_id',String(portfolioId)).is('archived_at',null).limit(10000),
        supabase.from('process_time_budget_rates').select('id,portefeuille_id,budget_year,service_code,hourly_rate_ht').eq('portefeuille_id',String(portfolioId)).eq('budget_year',Number(selectedYear)),
      ]);
      if(cancelled)return;
      setTimeBudgets(timeBudgetResult.error?[]:(timeBudgetResult.data||[]));
      setMissionTasks(missionTaskResult.error?[]:(missionTaskResult.data||[]));
      setTimeBudgetRates(timeBudgetRateResult.error?[]:(timeBudgetRateResult.data||[]));
      if(timeBudgetRateResult.error && timeBudgetRateResult.error.code!=='42P01')setTimeDataError(`Lecture des tarifs horaires impossible : ${timeBudgetRateResult.error.message}`);
      if(timeBudgetResult.error && timeBudgetResult.error.code!=='42P01')setTimeDataError(`Lecture des budgets horaires impossible : ${timeBudgetResult.error.message}`);
      if(peopleResult.error){setError(`Chargement de l’équipe impossible : ${peopleResult.error.message}`);setTeam([]);}
      else setTeam((peopleResult.data||[]).filter(p=>p.team_member_id));
      if(costResult.error){setError(costResult.error.message?.includes('process_collaborator_costs')||costResult.error.code==='42P01'?'La table des paramètres de rentabilité n’est pas encore installée.':`Lecture des coûts impossible : ${costResult.error.message}`);setCosts([]);}
      else setCosts(costResult.data||[]);
      const timeError=[membersResult,timeResult,validationResult,invoiceResult,receiptResult].find(result=>result.error)?.error;
      if(timeError){setTimeDataError(timeError.message||'Données de temps ou de facturation indisponibles.');setTeamMembers([]);setTimeEntries([]);setTimeValidations([]);setInvoices([]);setReceipts([]);}
      else {
        setTimeDataError(''); setTeamMembers(membersResult.data||[]);
        setTimeValidations(validationResult.data||[]);
        setTimeEntries(toValidatedProfitabilityEntries({entries:timeResult.data||[],validations:validationResult.data||[],teamMembers:membersResult.data||[]}));
        setInvoices(invoiceResult.data||[]); setReceipts(receiptResult.data||[]);
      }
      setLoading(false);
    }
    load();return()=>{cancelled=true;};
  },[portfolioId,selectedYear]);

  const model=useMemo(()=>{
    const costById=new Map(costs.map(c=>[String(c.team_member_id),c]));
    const budgetByClient=new Map();
    budgets.filter(b=>Number(b.budget_year)===Number(selectedYear)&&b.client_id).forEach(b=>budgetByClient.set(String(b.client_id),b));
    const budgetOf=assigned=>assigned.reduce((sum,c)=>sum+(Number(budgetByClient.get(String(c.id))?.annual_total_ht)||0),0);
    const decorate=(person,assigned)=>{
      const unique=[...new Map(assigned.map(c=>[String(c.id),c])).values()];
      const portfolio=budgetOf(unique), missing=unique.filter(c=>!budgetByClient.has(String(c.id))).length;
      const cost=costById.get(String(person.team_member_id));
      const gross=Number(cost?.annual_gross_salary)||0, employer=Number(cost?.annual_employer_cost)||0;
      const grossTarget=Number(cost?.target_gross_multiple??3), employerTarget=Number(cost?.target_employer_multiple??3);
      return {person,assigned:unique,portfolio,missing,cost,gross,employer,grossTarget,employerTarget,grossRatio:gross>0?portfolio/gross:null,employerRatio:employer>0?portfolio/employer:null,grossGoal:gross*grossTarget,employerGoal:employer*employerTarget};
    };
    const collaboratorRows=team.map(p=>decorate(p,clients.filter(c=>(c.responsableId&&String(c.responsableId)===String(p.team_member_id))||(!c.responsableId&&norm(c.responsableName)===norm(p.display_name)))))
      .filter(r=>r.assigned.length||/collaborateur|assistant|gestionnaire/i.test(r.person.role_name||''));
    const chefRows=team.map(p=>decorate(p,clients.filter(c=>(c.chefMissionId&&String(c.chefMissionId)===String(p.team_member_id))||(!c.chefMissionId&&norm(c.chefMissionName)===norm(p.display_name)))))
      .filter(r=>r.assigned.length||/chef.?de.?mission/i.test(norm(r.person.role_name).replace(/[_-]/g,' ')));
    const portfolioRows=buildPortfolioProfitability({clients,team,costs,budgets,year:selectedYear});
    const timeSummary=summarizeValidatedTime(timeEntries,timeValidations,selectedYear);
    const missionRows=groupValidatedTimeByMission(timeEntries);
    const clientProfitabilityRows=buildClientProfitability({clients,budgets,invoices,receipts,timeEntries,collaboratorCosts:costs,year:selectedYear});
    const cabinetClients=[...new Map(clients.map(c=>[String(c.id),c])).values()];
    const cabinetBudget=budgetOf(cabinetClients);
    const configuredCosts=team.map(p=>costById.get(String(p.team_member_id))).filter(Boolean);
    const grossTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_gross_salary)||0),0);
    const employerTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_employer_cost)||0),0);
    const grossTargetTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_gross_salary)||0)*(Number(c.target_gross_multiple)||3),0);
    const employerTargetTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_employer_cost)||0)*(Number(c.target_employer_multiple)||3),0);
    return {collaboratorRows,chefRows,portfolioRows,timeSummary,missionRows,clientProfitabilityRows,cabinetClients,cabinetBudget,cabinetMissing:cabinetClients.filter(c=>!budgetByClient.has(String(c.id))).length,grossTotal,employerTotal,grossTargetTotal,employerTargetTotal,grossRatio:grossTotal>0?cabinetBudget/grossTotal:null,employerRatio:employerTotal>0?cabinetBudget/employerTotal:null,configuredCount:configuredCosts.length,teamCount:team.length};
  },[team,clients,budgets,costs,selectedYear,invoices,receipts,timeEntries,timeValidations]);

  const update=(id,field,value)=>setDrafts(old=>({...old,[id]:{...(old[id]||{}),[field]:value}}));
  const save=async row=>{
    if(!canManage)return;
    const id=String(row.person.team_member_id), draft=drafts[id]||{};
    const payload={portefeuille_id:String(portfolioId),team_member_id:id,budget_year:Number(selectedYear),annual_gross_salary:asNumber(draft.annual_gross_salary??row.cost?.annual_gross_salary),annual_employer_cost:asNumber(draft.annual_employer_cost??row.cost?.annual_employer_cost),annual_productive_hours:asNumber(draft.annual_productive_hours??row.cost?.annual_productive_hours),target_gross_multiple:asNumber(draft.target_gross_multiple??row.cost?.target_gross_multiple??3),target_employer_multiple:asNumber(draft.target_employer_multiple??row.cost?.target_employer_multiple??3),updated_at:new Date().toISOString()};
    if(payload.annual_gross_salary==null||payload.annual_employer_cost==null||payload.annual_productive_hours==null||payload.annual_gross_salary<0||payload.annual_employer_cost<0||payload.annual_productive_hours<=0||payload.target_gross_multiple<=0||payload.target_employer_multiple<=0){setError('Renseignez les coûts annuels, un temps productif positif et deux coefficients strictement positifs.');return;}
    setSaving(id);setError('');setNotice('');
    const {data,error:saveError}=await supabase.from('process_collaborator_costs').upsert(payload,{onConflict:'portefeuille_id,team_member_id,budget_year'}).select('id,team_member_id,budget_year,annual_gross_salary,annual_employer_cost,annual_productive_hours,target_gross_multiple,target_employer_multiple').single();
    setSaving('');
    if(saveError){setError(`Enregistrement impossible : ${saveError.message}`);return;}
    setCosts(old=>[...old.filter(c=>String(c.team_member_id)!==id),data]);setDrafts(old=>{const next={...old};delete next[id];return next;});setNotice(`Paramètres enregistrés pour ${row.person.display_name}.`);
  };
  const updateTimeBudget=(key,value)=>setTimeBudgetDrafts(old=>({...old,[key]:value}));
  const updateTimeBudgetRate=(key,value)=>setTimeBudgetRateDrafts(old=>({...old,[key]:value}));
  const saveTimeBudgetRate=async serviceCode=>{
    if(!canManage)return;
    const draft=timeBudgetRateDrafts[serviceCode]??timeBudgetRates.find(row=>row.service_code===serviceCode)?.hourly_rate_ht??'';
    const rate=Number(draft);
    if(!Number.isFinite(rate)||rate<=0){setError('Chaque tarif horaire de référence doit être strictement positif.');return;}
    setTimeBudgetRateSaving(serviceCode);setError('');setNotice('');
    const payload={portefeuille_id:String(portfolioId),budget_year:Number(selectedYear),service_code:serviceCode,hourly_rate_ht:rate,updated_at:new Date().toISOString()};
    const {data,error:saveError}=await supabase.from('process_time_budget_rates').upsert(payload,{onConflict:'portefeuille_id,budget_year,service_code'}).select('id,portefeuille_id,budget_year,service_code,hourly_rate_ht').single();
    setTimeBudgetRateSaving('');
    if(saveError){setError(`Enregistrement du tarif impossible : ${saveError.message}`);return;}
    setTimeBudgetRates(old=>[...old.filter(row=>row.service_code!==serviceCode),data]);
    setTimeBudgetRateDrafts(old=>{const next={...old};delete next[serviceCode];return next;});
    setNotice('Tarif horaire de référence enregistré. Les budgets horaires des dossiers sont recalculés automatiquement.');
  };
  const saveTimeBudget=async ({clientId,taskId=null,clientName,taskName})=>{
    if(!canManage)return;
    const key=taskId?`mission:${taskId}`:`dossier:${clientId}`;
    const draft=timeBudgetDrafts[key]??timeBudgets.find(row=>row.budget_key===key)?.budget_minutes??'';
    const hours=Number(draft);
    if(!Number.isFinite(hours)||hours<=0){setError('Saisissez un budget horaire strictement positif.');return;}
    const payload={portefeuille_id:String(portfolioId),client_id:String(clientId),mission_task_id:taskId||null,budget_year:Number(selectedYear),budget_key:key,budget_minutes:Math.round(hours*60),alert_threshold_percent:80};
    setTimeBudgetSaving(key);setError('');setNotice('');
    const {data,error:saveError}=await supabase.from('process_time_budgets').upsert(payload,{onConflict:'portefeuille_id,budget_year,budget_key'}).select('id,client_id,mission_task_id,budget_year,budget_key,budget_minutes,alert_threshold_percent').single();
    setTimeBudgetSaving('');
    if(saveError){setError(`Enregistrement du budget horaire impossible : ${saveError.message}`);return;}
    setTimeBudgets(old=>[...old.filter(row=>row.budget_key!==key),data]);
    setTimeBudgetDrafts(old=>{const next={...old};delete next[key];return next;});
    setNotice(`Budget horaire enregistré : ${taskName||clientName}.`);
  };
  const formatHours=minutes=>`${(Number(minutes||0)/60).toLocaleString('fr-FR',{maximumFractionDigits:1})} h`;
  const budgetProgress=(budget,consumed)=>{const result=getTimeBudgetStatus(budget,consumed,80);return {pct:result.percent,status:result.status,label:result.label};};
  const years=[...new Set([Number(year),new Date().getFullYear(),...budgets.map(b=>Number(b.budget_year)).filter(Number.isFinite)])].sort((a,b)=>b-a);
  const renderRows=(rows,label)=>rows.length?<div className="collab-profit-table-wrap"><table className="collab-profit-table"><thead><tr><th>{label}</th><th>Dossiers</th><th>Budget HT</th><th>Salaire brut annuel</th><th>Ratio brut / objectif</th><th>Coût employeur annuel</th><th>Ratio employeur / objectif</th><th>Écart objectif employeur</th>{canManage&&<th>Paramètres</th>}</tr></thead><tbody>{rows.map(row=>{const id=String(row.person.team_member_id),draft=drafts[id]||{},grossStatus=row.grossRatio==null?'missing':row.grossRatio>=row.grossTarget?'good':'warning',employerStatus=row.employerRatio==null?'missing':row.employerRatio>=row.employerTarget?'good':'warning';return <React.Fragment key={`${label}-${id}`}><tr><td><strong>{row.person.display_name||label}</strong><small>{row.person.role_name||label}</small></td><td>{row.assigned.length}<small>{row.missing} budget(s) manquant(s)</small></td><td className="numeric"><strong>{money(row.portfolio)}</strong></td><td className="numeric">{row.cost?money(row.gross):'À renseigner'}</td><td><span className={`collab-profit-status ${grossStatus}`}>{ratio(row.grossRatio)}</span><small>Objectif {ratio(row.grossTarget)} · {money(row.grossGoal)}</small></td><td className="numeric">{row.cost?money(row.employer):'À renseigner'}</td><td><span className={`collab-profit-status ${employerStatus}`}>{ratio(row.employerRatio)}</span><small>Objectif {ratio(row.employerTarget)}</small></td><td className="numeric">{row.cost?money(row.portfolio-row.employerGoal):'—'}</td>{canManage&&<td><button className="collab-profit-edit" onClick={()=>update(id,'editing',!draft.editing)}>{draft.editing?'Fermer':'Saisir / modifier'}</button></td>}</tr>{canManage&&draft.editing&&<tr className="collab-profit-editor-row"><td colSpan="9"><div className="collab-profit-editor"><label>Salaire brut annuel (€)<input type="number" min="0" step="0.01" value={draft.annual_gross_salary??row.cost?.annual_gross_salary??''} onChange={e=>update(id,'annual_gross_salary',e.target.value)}/></label><label>Coût employeur annuel (€)<input type="number" min="0" step="0.01" value={draft.annual_employer_cost??row.cost?.annual_employer_cost??''} onChange={e=>update(id,'annual_employer_cost',e.target.value)}/></label><label>Heures productives annuelles<input type="number" min="1" step="1" value={draft.annual_productive_hours??row.cost?.annual_productive_hours??''} onChange={e=>update(id,'annual_productive_hours',e.target.value)} placeholder="Ex. 1 450"/></label><label>Objectif salaire brut (×)<input type="number" min="0.1" step="0.1" value={draft.target_gross_multiple??row.cost?.target_gross_multiple??3} onChange={e=>update(id,'target_gross_multiple',e.target.value)}/></label><label>Objectif coût employeur (×)<input type="number" min="0.1" step="0.1" value={draft.target_employer_multiple??row.cost?.target_employer_multiple??3} onChange={e=>update(id,'target_employer_multiple',e.target_employer_multiple)}/></label><button className="collab-profit-save" disabled={saving===id} onClick={()=>save(row)}><Save size={14}/>{saving===id?'Enregistrement…':'Enregistrer'}</button></div></td></tr>}</React.Fragment>})}</tbody></table></div>:<div className="collab-profit-empty">Aucun {label.toLowerCase()} affecté à un dossier pour cet exercice.</div>;

  return <section className="collab-profit-workspace">
    <div className="collab-profit-intro"><div><span className="eyebrow">ANALYSE DE RENTABILITÉ · EXERCICE {selectedYear}</span><h2>Rentabilité du cabinet et des équipes</h2><p>Huit niveaux de lecture : équipes, portefeuilles, temps productif, budgets horaires, missions et rentabilité réelle par dossier.</p></div><label className="collab-profit-year">Exercice<select value={selectedYear} onChange={e=>setSelectedYear(Number(e.target.value))}>{years.map(y=><option key={y} value={y}>{y}</option>)}</select></label><Users size={25}/></div>
    <div className="collab-profit-note"><AlertTriangle size={16}/><span>Les budgets sont calculés à partir des dossiers actifs. Pour la rentabilité par portefeuille, le coût salarial d’un membre présent dans plusieurs portefeuilles est ventilé au prorata de ses dossiers suivis afin d’éviter tout double comptage.</span></div>
    {error&&<div className="collab-profit-error">{error}</div>}{notice&&<div className="collab-profit-success"><CheckCircle2 size={15}/>{notice}</div>}
    {loading?<div className="collab-profit-loading"><RefreshCw className="spin" size={18}/> Chargement des données…</div>:<>
      <section className="collab-profit-section"><div className="collab-profit-section-title"><Users size={19}/><div><h3>1. Rentabilité par collaborateur</h3><p>Budget des dossiers dont le collaborateur est le responsable principal.</p></div></div>{renderRows(model.collaboratorRows,'Collaborateur')}</section>
      <section className="collab-profit-section"><div className="collab-profit-section-title"><BriefcaseBusiness size={19}/><div><h3>2. Rentabilité par chef de mission</h3><p>Budget des dossiers placés sous la responsabilité de chaque chef de mission.</p></div></div>{renderRows(model.chefRows,'Chef de mission')}</section>
      <section className="collab-profit-section"><div className="collab-profit-section-title"><BriefcaseBusiness size={19}/><div><h3>3. Rentabilité par portefeuille</h3><p>Chaque portefeuille regroupe le budget de ses dossiers et les salaires du CDM et des collaborateurs qui interviennent dessus. Les coûts des membres partagés sont répartis au prorata des dossiers suivis.</p></div></div>
        <div className="collab-profit-table-wrap"><table className="collab-profit-table collab-profit-portfolio-table"><thead><tr><th>Portefeuille / CDM</th><th>Dossiers</th><th>Budget annuel HT</th><th>Salaires bruts répartis</th><th>Ratio brut</th><th>Coûts employeur répartis</th><th>Ratio employeur</th><th>Écart objectif employeur</th><th>Coûts renseignés</th></tr></thead><tbody>{model.portfolioRows.map(row=><tr key={row.key}><td><strong>{row.cdmName}</strong><small>{row.memberCount} membre(s) · {row.configuredMembers} avec coûts renseignés</small>{row.memberDetails.length>0&&<small>{row.memberDetails.map(member=>`${member.name} (${Math.round(member.allocation*100)} %)`).join(' · ')}</small>}</td><td>{row.dossierCount}<small>{row.missingBudgets} budget(s) manquant(s)</small></td><td className="numeric"><strong>{money(row.budget)}</strong></td><td className="numeric">{money(row.grossTotal)}</td><td><span className={`collab-profit-status ${row.grossRatio==null?'missing':row.grossRatio>=row.grossTargetRatio?'good':'warning'}`}>{ratio(row.grossRatio)}</span><small>Objectif {ratio(row.grossTargetRatio)}</small></td><td className="numeric">{money(row.employerTotal)}</td><td><span className={`collab-profit-status ${row.employerRatio==null?'missing':row.employerRatio>=row.employerTargetRatio?'good':'warning'}`}>{ratio(row.employerRatio)}</span><small>Objectif {ratio(row.employerTargetRatio)}</small></td><td className="numeric">{money(row.employerGap)}</td><td>{row.configuredMembers}/{row.memberCount}</td></tr>)}</tbody></table></div>{model.portfolioRows.length===0&&<div className="collab-profit-empty">Aucun portefeuille de chef de mission identifié pour cet exercice.</div>}
      </section>
      <section className="collab-profit-section"><div className="collab-profit-section-title"><Building2 size={19}/><div><h3>4. Rentabilité générale du cabinet</h3><p>Consolidation du portefeuille actif et des coûts salariaux saisis, sans double comptage des dossiers.</p></div></div>
        <div className="collab-profit-summary-grid"><article><small>Budget annuel HT du cabinet</small><strong>{money(model.cabinetBudget)}</strong><span>{model.cabinetClients.length} dossiers · {model.cabinetMissing} budget(s) manquant(s)</span></article><article><small>Masse salariale brute renseignée</small><strong>{money(model.grossTotal)}</strong><span>{model.configuredCount} membre(s) avec coûts renseignés</span></article><article><small>Coût employeur renseigné</small><strong>{money(model.employerTotal)}</strong><span>Sur {model.teamCount} membre(s) de l’équipe</span></article></div>
        <div className="collab-profit-summary-grid"><article><small>Ratio cabinet / salaires bruts</small><strong>{ratio(model.grossRatio)}</strong><span>Objectif agrégé : {money(model.grossTargetTotal)} · Écart : {money(model.cabinetBudget-model.grossTargetTotal)}</span></article><article><small>Ratio cabinet / coûts employeur</small><strong>{ratio(model.employerRatio)}</strong><span>Objectif agrégé : {money(model.employerTargetTotal)} · Écart : {money(model.cabinetBudget-model.employerTargetTotal)}</span></article><article><small>Couverture des coûts</small><strong>{model.teamCount?`${model.configuredCount}/${model.teamCount}`:'—'}</strong><span>Renseigner les coûts de chaque membre pour fiabiliser le ratio global.</span></article></div>
      </section>
      <section className="collab-profit-section">
        <div className="collab-profit-section-title"><Users size={19}/><div><h3>5. Temps productif et activités internes</h3><p>Répartition des temps issus des semaines validées par les collaborateurs. Les temps internes sont suivis séparément et ne sont pas imputés aux marges clients.</p></div></div>
        <div className="collab-profit-summary-grid">
          <article><small>Temps total validé</small><strong>{Math.floor(model.timeSummary.totalMinutes/60)} h {String(model.timeSummary.totalMinutes%60).padStart(2,'0')}</strong><span>{model.timeSummary.validatedWeeks} semaines validées</span></article>
          <article><small>Temps facturable client</small><strong>{Math.floor(model.timeSummary.billableMinutes/60)} h {String(model.timeSummary.billableMinutes%60).padStart(2,'0')}</strong><span>Hors temps client non facturable</span></article>
          <article><small>Temps interne</small><strong>{Math.floor(model.timeSummary.internalMinutes/60)} h {String(model.timeSummary.internalMinutes%60).padStart(2,'0')}</strong><span>Administration, formation, réunions…</span></article>
          <article><small>Taux d'utilisation</small><strong>{model.timeSummary.utilizationRate==null?'—':`${(model.timeSummary.utilizationRate*100).toFixed(1).replace('.',',')} %`}</strong><span>Temps facturable / temps validé</span></article>
        </div>
        {model.timeSummary.internalByCategory.length>0&&<div className="collab-profit-table-wrap"><table className="collab-profit-table"><thead><tr><th>Activité interne</th><th>Temps</th><th>Part du temps interne</th></tr></thead><tbody>{model.timeSummary.internalByCategory.map(row=><tr key={row.category}><td>{({administration:'Administration',reunion:'Réunions',formation:'Formation',prospection:'Prospection',organisation:'Organisation',communication:'Communication',developpement:'Développement',autre:'Autre'})[row.category]||row.category}</td><td>{Math.floor(row.minutes/60)} h {String(row.minutes%60).padStart(2,'0')}</td><td>{model.timeSummary.internalMinutes?`${(row.minutes/model.timeSummary.internalMinutes*100).toFixed(1).replace('.',',')} %`:'—'}</td></tr>)}</tbody></table></div>}
      </section>
      <section className="collab-profit-section">
        <div className="collab-profit-section-title"><BriefcaseBusiness size={19}/><div><h3>6. Temps par mission</h3><p>Répartition des heures validées par mission affectée à chaque dossier. Les lignes sans mission précise restent visibles pour faciliter le suivi des affectations.</p></div></div>
        <div className="collab-profit-table-wrap"><table className="collab-profit-table"><thead><tr><th>Mission</th><th>Client</th><th>Temps total</th><th>Facturable</th><th>Non facturable</th></tr></thead><tbody>{model.missionRows.map(row=><tr key={row.key}><td>{row.missionName}</td><td>{clients.find(c=>String(c.id)===String(row.clientId))?.raisonSociale||clients.find(c=>String(c.id)===String(row.clientId))?.nom||'Client'}</td><td>{Math.floor(row.minutes/60)} h {String(row.minutes%60).padStart(2,'0')}</td><td>{Math.floor(row.billableMinutes/60)} h {String(row.billableMinutes%60).padStart(2,'0')}</td><td>{Math.floor(row.nonBillableMinutes/60)} h {String(row.nonBillableMinutes%60).padStart(2,'0')}</td></tr>)}</tbody></table></div>
        {model.missionRows.length===0&&<div className="collab-profit-empty">Aucun temps client validé sur cet exercice.</div>}
      </section>
      <section className="collab-profit-section">
        <div className="collab-profit-section-title"><AlertTriangle size={19}/><div><h3>7. Budgets d'heures et alertes de consommation</h3><p>Budgets annuels par dossier et par mission. Les consommations utilisent les temps client des semaines validées uniquement.</p></div></div>
        {!canManage&&<div className="collab-profit-note">La consultation et la modification des budgets horaires sont réservées aux profils responsables autorisés.</div>}
        <div className="collab-profit-note"><span>Les budgets des dossiers sont calculés automatiquement à partir des montants annuels HT déjà enregistrés dans le module Budget, divisés par les tarifs horaires de vente ci-dessous. Les tarifs sont propres au cabinet et à l’exercice.</span></div>
        <div className="collab-profit-table-wrap"><table className="collab-profit-table"><thead><tr><th>Prestation budgétaire</th><th>Tarif horaire HT de référence</th>{canManage&&<th>Paramétrage</th>}</tr></thead><tbody>
          {TIME_BUDGET_SERVICES.map(service=>{const rate=timeBudgetRates.find(row=>row.service_code===service.code),draft=timeBudgetRateDrafts[service.code]??(rate?String(rate.hourly_rate_ht):'');return <tr key={service.code}><td><strong>{service.label}</strong></td><td>{rate?`${Number(rate.hourly_rate_ht).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})} €/h HT`:'À paramétrer'}</td>{canManage&&<td><div className="collab-profit-editor"><input aria-label={`Tarif horaire ${service.label}`} type="number" min="0.01" step="0.5" placeholder="€/h HT" value={draft} onChange={e=>updateTimeBudgetRate(service.code,e.target.value)}/><button className="collab-profit-save" disabled={timeBudgetRateSaving===service.code} onClick={()=>saveTimeBudgetRate(service.code)}>{timeBudgetRateSaving===service.code?'…':'Enregistrer'}</button></div></td>}</tr>})}
        </tbody></table></div>
        <div className="collab-profit-table-wrap"><table className="collab-profit-table"><thead><tr><th>Dossier / mission</th><th>Budget heures</th><th>Consommé</th><th>Restant</th><th>Consommation</th><th>État</th>{canManage&&<th>Paramétrage</th>}</tr></thead><tbody>
          {clients.map(client=>{
            const clientId=String(client.id), dossierKey=`dossier:${clientId}`, dossierBudget=timeBudgets.find(row=>row.budget_key===dossierKey), financialBudget=budgets.find(row=>String(row.client_id)===clientId&&Number(row.budget_year)===Number(selectedYear)), calculatedBudget=calculateAnnualTimeBudget(financialBudget,timeBudgetRates), dossierConsumed=timeEntries.filter(row=>row.status==='validated'&&row.activity_scope==='client'&&String(row.client_id)===clientId).reduce((sum,row)=>sum+Number(row.duration_minutes||0),0), dossierMinutes=calculatedBudget.budgetMinutes??Number(dossierBudget?.budget_minutes||0), dossierState=budgetProgress(dossierMinutes,dossierConsumed);
            const tasks=missionTasks.filter(task=>String(task.client_id)===clientId);
            return <React.Fragment key={clientId}><tr><td><strong>{client.raisonSociale||client.nom||clientId}</strong><small>Budget annuel du dossier</small></td><td>{calculatedBudget.budgetMinutes!=null?formatHours(dossierMinutes):dossierBudget?formatHours(dossierMinutes):calculatedBudget.missingRates.length?`Tarif à définir (${calculatedBudget.missingRates.length})`:'Budget financier absent'}<small>{calculatedBudget.budgetMinutes!=null?'Calculé depuis le budget HT':dossierBudget?'Ancien budget manuel':'—'}</small>{calculatedBudget.serviceDetails.length>0&&<small>{calculatedBudget.serviceDetails.map(item=>`${TIME_BUDGET_SERVICES.find(service=>service.code===item.serviceCode)?.label||item.serviceCode} : ${item.hours.toLocaleString('fr-FR',{maximumFractionDigits:1})} h`).join(' · ')}</small>}</td><td>{formatHours(dossierConsumed)}</td><td>{dossierMinutes>0?formatHours(dossierMinutes-dossierConsumed):'—'}</td><td>{dossierState.pct==null?'—':`${dossierState.pct.toFixed(1).replace('.',',')} %`}</td><td><span className={`collab-profit-status ${dossierState.status}`}>{dossierState.label}</span></td>{canManage&&<td>{calculatedBudget.budgetMinutes!=null?<span className="collab-profit-status good">Automatique</span>:<span className="collab-profit-status missing">Tarif / budget manquant</span>}</td>}</tr>
              {tasks.map(task=>{const key=`mission:${task.id}`,budget=timeBudgets.find(row=>row.budget_key===key),consumed=timeEntries.filter(row=>row.status==='validated'&&row.activity_scope==='client'&&String(row.mission_task_id)===String(task.id)).reduce((sum,row)=>sum+Number(row.duration_minutes||0),0),minutes=Number(budget?.budget_minutes||0),state=budgetProgress(minutes,consumed),taskDraft=timeBudgetDrafts[key]??(budget?String(minutes/60):'');return <tr key={task.id}><td>↳ {task.title}<small>Budget mission</small></td><td>{budget?formatHours(minutes):'Non défini'}</td><td>{formatHours(consumed)}</td><td>{budget?formatHours(minutes-consumed):'—'}</td><td>{state.pct==null?'—':`${state.pct.toFixed(1).replace('.',',')} %`}</td><td><span className={`collab-profit-status ${state.status}`}>{state.label}</span></td>{canManage&&<td><div className="collab-profit-editor"><input aria-label={`Budget horaire ${task.title}`} type="number" min="0.1" step="0.5" placeholder="Heures" value={taskDraft} onChange={e=>updateTimeBudget(key,e.target.value)}/><button className="collab-profit-save" disabled={timeBudgetSaving===key} onClick={()=>saveTimeBudget({clientId,taskId:task.id,clientName:client.raisonSociale||client.nom||clientId,taskName:task.title})}>{timeBudgetSaving===key?'…':'Enregistrer'}</button></div></td>}</tr>})}
            </React.Fragment>;
          })}
        </tbody></table></div>
        <p className="collab-profit-footnote">Alerte à partir de 80 % du budget ; dépassement dès 100 %. Les heures non validées et les activités internes sont exclues. Les budgets sont propres à l'exercice sélectionné.</p>
      </section>
      <section className="collab-profit-section">
        <div className="collab-profit-section-title"><BriefcaseBusiness size={19}/><div><h3>8. Rentabilité réelle par dossier</h3><p>Chiffre d’affaires facturé, encaissements et coût des temps validés dans NOVACAB Temps. Les semaines incomplètes validées par le collaborateur sont incluses ; les activités internes restent hors marge client.</p></div></div>
        {timeDataError&&<div className="collab-profit-error">Lecture des temps impossible : {timeDataError}</div>}
        <div className="collab-profit-table-wrap"><table className="collab-profit-table"><thead><tr><th>Dossier</th><th>CA facturé HT</th><th>Encaissé</th><th>Temps validé</th><th>Coût de production</th><th>Marge brute</th><th>Budget HT</th></tr></thead><tbody>
          {model.clientProfitabilityRows.map(row=><tr key={row.clientId}><td><strong>{row.clientName}</strong>{row.missingTimeData&&<small>Aucun temps client validé sur l’exercice</small>}{row.missingTimeCost&&<small>Coût horaire incomplet pour {row.unpricedMembers.length} collaborateur(s)</small>}</td><td className="numeric">{money(row.invoicedHt)}</td><td className="numeric">{money(row.collected)}</td><td>{Math.floor(row.validatedMinutes/60)} h {String(row.validatedMinutes%60).padStart(2,'0')}</td><td className="numeric">{row.productionCost==null?'À paramétrer':money(row.productionCost)}</td><td className="numeric"><span className={`collab-profit-status ${row.grossMargin==null?'missing':row.grossMargin>=0?'good':'warning'}`}>{row.grossMargin==null?'Non calculée':money(row.grossMargin)}</span></td><td className="numeric">{row.budgetHt==null?'À renseigner':money(row.budgetHt)}</td></tr>)}
        </tbody></table></div>
        {model.clientProfitabilityRows.length===0&&<div className="collab-profit-empty">Aucun dossier actif à analyser sur cet exercice.</div>}
      </section>
    </>}
    <p className="collab-profit-footnote">Les heures sont lues exclusivement depuis NOVACAB Temps. Une semaine compte dès qu’elle a été validée par le collaborateur, même si elle reste incomplète. Les coûts de production utilisent le coût employeur annuel divisé par les heures productives annuelles paramétrées. Les activités internes ne sont pas imputées à la marge d’un client.</p>
    <p className="collab-profit-footnote">Ratio brut = budget annuel HT ÷ salaires bruts annuels répartis. Ratio employeur = budget annuel HT ÷ coûts employeur annuels répartis. La ventilation par portefeuille est proportionnelle au nombre de dossiers suivis par chaque membre dans chaque portefeuille ; les coûts non renseignés sont exclus des ratios et signalés dans le taux de couverture. Les objectifs individuels restent paramétrables par personne et par exercice.</p>
  </section>;
}
