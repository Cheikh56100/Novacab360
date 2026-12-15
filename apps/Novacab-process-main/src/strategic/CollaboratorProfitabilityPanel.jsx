import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Save, Users, BriefcaseBusiness, Building2 } from 'lucide-react';
import { supabase } from '../supabase';
import './collaboratorProfitability.css';
import { buildPortfolioProfitability } from './portfolioProfitability';

const money = value => new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(Number(value)||0);
const ratio = value => Number.isFinite(value) ? `${value.toFixed(2).replace('.',',')}×` : '—';
const asNumber = value => value === '' || value == null ? null : Number(value);
const norm = value => String(value || '').trim().toLocaleLowerCase('fr');

export default function CollaboratorProfitabilityPanel({ portfolioId, year, clients, budgets, canManage }) {
  const [team,setTeam] = useState([]), [costs,setCosts] = useState([]), [loading,setLoading] = useState(true);
  const [selectedYear,setSelectedYear] = useState(Number(year));
  const [saving,setSaving] = useState(''), [error,setError] = useState(''), [notice,setNotice] = useState('');
  const [drafts,setDrafts] = useState({});
  useEffect(()=>{
    let cancelled=false;
    async function load(){
      if(!portfolioId){setTeam([]);setCosts([]);setLoading(false);return;}
      setLoading(true);setError('');
      const [peopleResult,costResult]=await Promise.all([
        supabase.rpc('pilotage_list_portfolio_collaborators_v2'),
        supabase.from('process_collaborator_costs').select('id,team_member_id,budget_year,annual_gross_salary,annual_employer_cost,target_gross_multiple,target_employer_multiple').eq('portefeuille_id',String(portfolioId)).eq('budget_year',Number(selectedYear))
      ]);
      if(cancelled)return;
      if(peopleResult.error){setError(`Chargement de l’équipe impossible : ${peopleResult.error.message}`);setTeam([]);}
      else setTeam((peopleResult.data||[]).filter(p=>p.team_member_id));
      if(costResult.error){setError(costResult.error.message?.includes('process_collaborator_costs')||costResult.error.code==='42P01'?'La table des paramètres de rentabilité n’est pas encore installée. Appliquez la migration 20270110_process_collaborator_profitability.sql.':`Lecture des coûts impossible : ${costResult.error.message}`);setCosts([]);}
      else setCosts(costResult.data||[]);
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
    const cabinetClients=[...new Map(clients.map(c=>[String(c.id),c])).values()];
    const cabinetBudget=budgetOf(cabinetClients);
    const configuredCosts=team.map(p=>costById.get(String(p.team_member_id))).filter(Boolean);
    const grossTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_gross_salary)||0),0);
    const employerTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_employer_cost)||0),0);
    const grossTargetTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_gross_salary)||0)*(Number(c.target_gross_multiple)||3),0);
    const employerTargetTotal=configuredCosts.reduce((s,c)=>s+(Number(c.annual_employer_cost)||0)*(Number(c.target_employer_multiple)||3),0);
    return {collaboratorRows,chefRows,portfolioRows,cabinetClients,cabinetBudget,cabinetMissing:cabinetClients.filter(c=>!budgetByClient.has(String(c.id))).length,grossTotal,employerTotal,grossTargetTotal,employerTargetTotal,grossRatio:grossTotal>0?cabinetBudget/grossTotal:null,employerRatio:employerTotal>0?cabinetBudget/employerTotal:null,configuredCount:configuredCosts.length,teamCount:team.length};
  },[team,clients,budgets,costs,selectedYear]);

  const update=(id,field,value)=>setDrafts(old=>({...old,[id]:{...(old[id]||{}),[field]:value}}));
  const save=async row=>{
    if(!canManage)return;
    const id=String(row.person.team_member_id), draft=drafts[id]||{};
    const payload={portefeuille_id:String(portfolioId),team_member_id:id,budget_year:Number(selectedYear),annual_gross_salary:asNumber(draft.annual_gross_salary??row.cost?.annual_gross_salary),annual_employer_cost:asNumber(draft.annual_employer_cost??row.cost?.annual_employer_cost),target_gross_multiple:asNumber(draft.target_gross_multiple??row.cost?.target_gross_multiple??3),target_employer_multiple:asNumber(draft.target_employer_multiple??row.cost?.target_employer_multiple??3),updated_at:new Date().toISOString()};
    if(payload.annual_gross_salary==null||payload.annual_employer_cost==null||payload.annual_gross_salary<0||payload.annual_employer_cost<0||payload.target_gross_multiple<=0||payload.target_employer_multiple<=0){setError('Renseignez un salaire brut, un coût employeur et deux coefficients strictement positifs.');return;}
    setSaving(id);setError('');setNotice('');
    const {data,error:saveError}=await supabase.from('process_collaborator_costs').upsert(payload,{onConflict:'portefeuille_id,team_member_id,budget_year'}).select('id,team_member_id,budget_year,annual_gross_salary,annual_employer_cost,target_gross_multiple,target_employer_multiple').single();
    setSaving('');
    if(saveError){setError(`Enregistrement impossible : ${saveError.message}`);return;}
    setCosts(old=>[...old.filter(c=>String(c.team_member_id)!==id),data]);setDrafts(old=>{const next={...old};delete next[id];return next;});setNotice(`Paramètres enregistrés pour ${row.person.display_name}.`);
  };
  const years=[...new Set([Number(year),new Date().getFullYear(),...budgets.map(b=>Number(b.budget_year)).filter(Number.isFinite)])].sort((a,b)=>b-a);
  const renderRows=(rows,label)=>rows.length?<div className="collab-profit-table-wrap"><table className="collab-profit-table"><thead><tr><th>{label}</th><th>Dossiers</th><th>Budget HT</th><th>Salaire brut annuel</th><th>Ratio brut / objectif</th><th>Coût employeur annuel</th><th>Ratio employeur / objectif</th><th>Écart objectif employeur</th>{canManage&&<th>Paramètres</th>}</tr></thead><tbody>{rows.map(row=>{const id=String(row.person.team_member_id),draft=drafts[id]||{},grossStatus=row.grossRatio==null?'missing':row.grossRatio>=row.grossTarget?'good':'warning',employerStatus=row.employerRatio==null?'missing':row.employerRatio>=row.employerTarget?'good':'warning';return <React.Fragment key={`${label}-${id}`}><tr><td><strong>{row.person.display_name||label}</strong><small>{row.person.role_name||label}</small></td><td>{row.assigned.length}<small>{row.missing} budget(s) manquant(s)</small></td><td className="numeric"><strong>{money(row.portfolio)}</strong></td><td className="numeric">{row.cost?money(row.gross):'À renseigner'}</td><td><span className={`collab-profit-status ${grossStatus}`}>{ratio(row.grossRatio)}</span><small>Objectif {ratio(row.grossTarget)} · {money(row.grossGoal)}</small></td><td className="numeric">{row.cost?money(row.employer):'À renseigner'}</td><td><span className={`collab-profit-status ${employerStatus}`}>{ratio(row.employerRatio)}</span><small>Objectif {ratio(row.employerTarget)}</small></td><td className="numeric">{row.cost?money(row.portfolio-row.employerGoal):'—'}</td>{canManage&&<td><button className="collab-profit-edit" onClick={()=>update(id,'editing',!draft.editing)}>{draft.editing?'Fermer':'Saisir / modifier'}</button></td>}</tr>{canManage&&draft.editing&&<tr className="collab-profit-editor-row"><td colSpan="9"><div className="collab-profit-editor"><label>Salaire brut annuel (€)<input type="number" min="0" step="0.01" value={draft.annual_gross_salary??row.cost?.annual_gross_salary??''} onChange={e=>update(id,'annual_gross_salary',e.target.value)}/></label><label>Coût employeur annuel (€)<input type="number" min="0" step="0.01" value={draft.annual_employer_cost??row.cost?.annual_employer_cost??''} onChange={e=>update(id,'annual_employer_cost',e.target.value)}/></label><label>Objectif salaire brut (×)<input type="number" min="0.1" step="0.1" value={draft.target_gross_multiple??row.cost?.target_gross_multiple??3} onChange={e=>update(id,'target_gross_multiple',e.target.value)}/></label><label>Objectif coût employeur (×)<input type="number" min="0.1" step="0.1" value={draft.target_employer_multiple??row.cost?.target_employer_multiple??3} onChange={e=>update(id,'target_employer_multiple',e.target_employer_multiple)}/></label><button className="collab-profit-save" disabled={saving===id} onClick={()=>save(row)}><Save size={14}/>{saving===id?'Enregistrement…':'Enregistrer'}</button></div></td></tr>}</React.Fragment>})}</tbody></table></div>:<div className="collab-profit-empty">Aucun {label.toLowerCase()} affecté à un dossier pour cet exercice.</div>;

  return <section className="collab-profit-workspace">
    <div className="collab-profit-intro"><div><span className="eyebrow">ANALYSE DE RENTABILITÉ · EXERCICE {selectedYear}</span><h2>Rentabilité du cabinet et des équipes</h2><p>Quatre niveaux de lecture : collaborateurs, chefs de mission, portefeuilles et rentabilité générale du cabinet.</p></div><label className="collab-profit-year">Exercice<select value={selectedYear} onChange={e=>setSelectedYear(Number(e.target.value))}>{years.map(y=><option key={y} value={y}>{y}</option>)}</select></label><Users size={25}/></div>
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
    </>}
    <p className="collab-profit-footnote">Ratio brut = budget annuel HT ÷ salaires bruts annuels répartis. Ratio employeur = budget annuel HT ÷ coûts employeur annuels répartis. La ventilation par portefeuille est proportionnelle au nombre de dossiers suivis par chaque membre dans chaque portefeuille ; les coûts non renseignés sont exclus des ratios et signalés dans le taux de couverture. Les objectifs individuels restent paramétrables par personne et par exercice.</p>
  </section>;
}
