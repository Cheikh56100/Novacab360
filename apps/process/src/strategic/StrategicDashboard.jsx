import React, { useEffect, useMemo, useState } from 'react';
import { Building2, RefreshCw, Search, ShieldCheck, Wallet, CircleAlert, CheckCircle2, ChevronDown, ChevronRight, SlidersHorizontal, Plus, Trash2, Download, FileSpreadsheet, FileText, ChartNoAxesCombined, Users, TrendingUp, AlertTriangle, BriefcaseBusiness, CalendarDays } from 'lucide-react';
import { isActiveNovacabClient, isArchivedNovacabClient, isInactiveNovacabClient, isExcludedFromCabinetBudget, novacabClientStatusLabel } from '../clientStatus';
import BudgetDataPanel from './BudgetDataPanel';
import BudgetServicesManager from './BudgetServicesManager';
import LostFeesPanel from './LostFeesPanel';
import CollaboratorProfitabilityPanel from './CollaboratorProfitabilityPanel';
import { downloadBudgetWorkbook, openBudgetPdf } from './budgetExports';
import '../administration/administration.css';
import { supabase } from '../supabase';
import { listFeFollowups } from '../administration/administrationApi';
import { buildActivityBudgetStatistics, clientActivity, clientBudgetSector } from './budgetStatistics';
import { fetchFinanceInvoices } from '../financeApi';
import { invoiceHt } from '../financeCalculations';
import { htToTtc, ttcToHt, normalizeVatRate } from './budgetVatCalculations';
import { monthlyBudgetDisplayValue } from './annualBillingDisplay';
import './indicators.css';

const euro = value => value == null || value === '' ? '—' : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(Number(value) || 0);
const qty = value => value == null || value === '' ? '—' : new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(value));
const present = value => value != null && value !== '';
const escapeHtml = value => String(value ?? '').replace(/[&<>\"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));
const hasService = (budget, keys) => !!budget && keys.some(key => present(budget[key]) && Number(budget[key]) !== 0);
// Les affectations proviennent exclusivement de la fiche client Novacab, jamais des colonnes héritées d'Excel.
const cdmOf = client => String(client?.chefMissionName || '').trim() || 'Non attribué';
const collaboratorOf = client => String(client?.responsableName || '').trim() || 'Non attribué';
const isBudgetSuspended = client => client?.billingSuspended === true;
const isEmptyBudget = budget => ['accounting_ht','total_accounting_monthly_ht','box_ht','payroll_count','unit_price_ht','payroll_ht','annual_payroll_ht','bilan_ag_ht','bilan_ag_monthly_ht','total_monthly_ht','annual_accounting_ht','annual_accounting_ttc','annual_total_ht','annual_total_ttc'].every(key => budget?.[key] == null || budget[key] === '');

export default function StrategicDashboard({ workspace, onRefresh, loading = false }) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [cdm, setCdm] = useState('');
  const [billing, setBilling] = useState('');
  const [service, setService] = useState('');
  const [expanded, setExpanded] = useState('');
  const [budgetRows, setBudgetRows] = useState([]);
  const [feFollowups, setFeFollowups] = useState([]);
  const [feStatsError, setFeStatsError] = useState('');
  const [indicatorActivity, setIndicatorActivity] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceError, setInvoiceError] = useState('');
  const [indicatorYear, setIndicatorYear] = useState(2026);
  const [indicatorCdm, setIndicatorCdm] = useState('');
  const [indicatorCollaborator, setIndicatorCollaborator] = useState('');
  const [indicatorStatus, setIndicatorStatus] = useState('active');
  const [indicatorDetail, setIndicatorDetail] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState('');
  const [editingField, setEditingField] = useState('');
  const [editValue, setEditValue] = useState('');
  const [savingField, setSavingField] = useState('');
  const [editError, setEditError] = useState('');
  const [serviceManagerClientId, setServiceManagerClientId] = useState('');
  const budgetManagerRoles = ['admin','super_admin','expert','direction','directeur','associe'];
  const canEditBudgets = budgetManagerRoles.includes(String(workspace?.member?.role || '').toLowerCase().replace(/[ -]/g, '_')) || (workspace?.member?.roles || []).some(role => budgetManagerRoles.includes(String(role).toLowerCase().replace(/[ -]/g, '_')));
  const allClients = workspace?.clients || [];
  const [activityProfiles, setActivityProfiles] = useState([]);
  useEffect(() => {
    const portfolioId = workspace?.member?.portefeuilleId;
    if (!portfolioId || !supabase) { setActivityProfiles([]); return; }
    let cancelled = false;
    supabase.from('pilotage_client_profiles')
      .select('client_id,activity,legal')
      .eq('portefeuille_id', String(portfolioId))
      .then(({ data, error }) => {
        if (cancelled) return;
        setActivityProfiles(error ? [] : (data || []));
      })
      .catch(() => { if (!cancelled) setActivityProfiles([]); });
    return () => { cancelled = true; };
  }, [workspace?.member?.portefeuilleId, workspace?.loadedAt]);
  const clientsWithActivityProfile = useMemo(() => {
    const profiles = new Map(activityProfiles.map(row => [String(row.client_id), row]));
    return allClients.map(client => {
      const profile = profiles.get(String(client.id));
      if (!profile) return client;
      return {
        ...client,
        activity_profile: profile.activity || {},
        legal_profile: profile.legal || {},
      };
    });
  }, [allClients, activityProfiles]);
  useEffect(() => {
    const portfolioId = workspace?.member?.portefeuilleId;
    if (!portfolioId) { setInvoices([]); return; }
    let cancelled = false;
    setInvoiceLoading(true); setInvoiceError('');
    fetchFinanceInvoices(portfolioId).then(rows => { if (!cancelled) setInvoices(rows); })
      .catch(error => { if (!cancelled) { setInvoices([]); setInvoiceError(error?.message || 'Lecture des factures impossible.'); } })
      .finally(() => { if (!cancelled) setInvoiceLoading(false); });
    return () => { cancelled = true; };
  }, [workspace?.member?.portefeuilleId]);
  useEffect(() => {
    const portfolioId = workspace?.member?.portefeuilleId;
    if (!portfolioId) { setFeFollowups([]); return; }
    let cancelled = false;
    listFeFollowups(portfolioId).then(rows => { if (!cancelled) { setFeFollowups(rows || []); setFeStatsError(''); } })
      .catch(error => { if (!cancelled) { setFeFollowups([]); setFeStatsError(error?.message || 'Lecture des plateformes impossible.'); } });
    return () => { cancelled = true; };
  }, [workspace?.member?.portefeuilleId, workspace?.loadedAt]);
  const followupsByClient = useMemo(() => new Map(feFollowups.map(row => [String(row.clientId ?? row.client_id), row])), [feFollowups]);
  // Les dossiers transférés/archivés restent dans Novacab, mais sortent du budget du cabinet.
  const clients = allClients.filter(client => !isExcludedFromCabinetBudget(client));
  const inactiveClients = allClients.filter(client => isInactiveNovacabClient(client) && !isArchivedNovacabClient(client));
  const inactiveComparison = inactiveClients.map(client => ({ client, budget: budgetRows.find(row => String(row.client_id) === String(client.id) && Number(row.budget_year) === 2026) || null })).sort((a,b)=>String(a.client.nom||'').localeCompare(String(b.client.nom||''),'fr'));
  const [showInactiveBudgets, setShowInactiveBudgets] = useState(false);
  const [activeTab, setActiveTab] = useState('tableau');
  const [indicatorSheet, setIndicatorSheet] = useState('general');
  const [exportScope, setExportScope] = useState('cabinet');
  const [exportCollaborator, setExportCollaborator] = useState('');
  const excludedClientIds = allClients.filter(isExcludedFromCabinetBudget).map(client => String(client.id));
  const budgetsByClient = useMemo(() => {
    const map = new Map();
    budgetRows.filter(row => Number(row.budget_year) === 2026 && row.client_id).forEach(row => map.set(String(row.client_id), row));
    return map;
  }, [budgetRows]);
  const comparison = useMemo(() => clients.map(client => ({ client, budget: budgetsByClient.get(String(client.id)) || null }))
    .sort((a, b) => String(a.client.nom || '').localeCompare(String(b.client.nom || ''), 'fr')), [clients, budgetsByClient]);
  const matchedCount = comparison.filter(item => item.budget).length;
  const missingCount = comparison.length - matchedCount;
  const suspendedComparison = comparison.filter(({client}) => isBudgetSuspended(client));
  const totalHT = comparison.reduce((sum, item) => sum + (isBudgetSuspended(item.client) ? 0 : (Number(item.budget?.annual_total_ht) || 0)), 0);
  const totalTTC = comparison.reduce((sum, item) => sum + (isBudgetSuspended(item.client) ? 0 : (Number(item.budget?.annual_total_ttc) || 0)), 0);
  const cdmOptions = useMemo(() => [...new Set(comparison.map(x => cdmOf(x.client)).filter(value => value !== '—'))].sort((a,b)=>a.localeCompare(b,'fr')), [comparison]);
  const billingOptions = useMemo(() => [...new Set(comparison.map(x => x.budget?.billing_mode).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr')), [comparison]);
  const filtered = useMemo(() => comparison.filter(({ client, budget }) => {
    const dossierCdm = cdmOf(client);
    const haystack = `${client.nom || ''} ${client.siren || ''} ${client.siret || ''} ${dossierCdm} ${collaboratorOf(client)}`.toLocaleLowerCase('fr');
    const serviceMatch = !service || (budget?.budget_source === 'versioned_services' ? (service === 'compta' ? Number(budget.service_breakdown.comptabilite || 0) + Number(budget.service_breakdown.box || 0) > 0 : service === 'bilan' ? Number(budget.service_breakdown.bilan || 0) + Number(budget.service_breakdown.ag_ago || 0) > 0 : Number(budget.service_breakdown[service] || 0) > 0) : service === 'paie' ? hasService(budget, ['payroll_count','payroll_ht','annual_payroll_ht']) : service === 'compta' ? hasService(budget, ['accounting_ht','annual_accounting_ht','total_accounting_monthly_ht','box_ht']) : service === 'bilan' ? hasService(budget, ['bilan_ag_ht','bilan_ag_monthly_ht']) : hasService(budget, ['box_ht']));
    return haystack.includes(query.toLocaleLowerCase('fr'))
      && (scope === 'all' || (scope === 'matched' ? !!budget : scope === 'missing' ? !budget : scope === 'suspended' ? isBudgetSuspended(client) : !budget))
      && (!cdm || dossierCdm === cdm)
      && (!billing || budget?.billing_mode === billing)
      && serviceMatch;
  }), [comparison, query, scope, cdm, billing, service]);

  const collaboratorOptions = useMemo(() => [...new Set(comparison.map(({client}) => collaboratorOf(client)).filter(name => name !== '—'))].sort((a,b)=>a.localeCompare(b,'fr')), [comparison]);
  const indicatorGroups = useMemo(() => {
    const groups = new Map();
    comparison.forEach(({client,budget}) => {
      const cdmName = cdmOf(client);
      if (!groups.has(cdmName)) groups.set(cdmName,{name:cdmName,count:0,budgeted:0,missing:0,total:0,collaborators:new Map()});
      const group=groups.get(cdmName); group.count++;
      if (budget) { group.budgeted++; if (!isBudgetSuspended(client)) group.total += Number(budget.annual_total_ht)||0; } else group.missing++;
      const collaboratorName = collaboratorOf(client);
      if (!group.collaborators.has(collaboratorName)) group.collaborators.set(collaboratorName,{name:collaboratorName,count:0,budgeted:0,missing:0,total:0,clients:[]});
      const sub=group.collaborators.get(collaboratorName); sub.count++; sub.clients.push({client,budget});
      if (budget) { sub.budgeted++; if (!isBudgetSuspended(client)) sub.total += Number(budget.annual_total_ht)||0; } else sub.missing++;
    });
    return [...groups.values()].map(group=>({...group,collaborators:[...group.collaborators.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'fr'))}))
      .sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'fr'));
  }, [comparison]);
  const budgetAmountCount = comparison.filter(({client,budget}) => !isBudgetSuspended(client) && budget && budget.annual_total_ht != null && budget.annual_total_ht !== '').length;
  const averageBudget = budgetAmountCount ? totalHT / budgetAmountCount : 0;
  const coverage = comparison.length ? Math.round(matchedCount / comparison.length * 100) : 0;
  const incompleteCount = comparison.filter(({client,budget}) => !isBudgetSuspended(client) && budget && (!Number(budget.annual_total_ht) || (budget.annual_total_ttc != null && Number(budget.annual_total_ttc) < Number(budget.annual_total_ht)))).length;
  const indicatorData = useMemo(() => {
    const indicatorClients = clientsWithActivityProfile.filter(client => { const status=String(client.statutDossier||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); return !isArchivedNovacabClient(client) && !['transfere','transferee','transfert'].includes(status); });
    const yearRows = indicatorClients.map(client => ({ client, budget: budgetRows.find(row => String(row.client_id) === String(client.id) && Number(row.budget_year) === Number(indicatorYear)) || null }));
    const selected = yearRows.filter(({client}) => (!indicatorCdm || cdmOf(client) === indicatorCdm) && (!indicatorCollaborator || collaboratorOf(client) === indicatorCollaborator) && (!indicatorActivity || clientActivity(client, followupsByClient.get(String(client.id))) === indicatorActivity) && (indicatorStatus === 'all' || (indicatorStatus === 'active' ? isActiveNovacabClient(client) : !isActiveNovacabClient(client))));
    const ids = new Set(selected.map(x => String(x.client.id)));
    const yearInvoices = invoices.filter(inv => inv.issue_date && new Date(`${inv.issue_date}T00:00:00`).getFullYear() === Number(indicatorYear) && ['issued','sent','partially_paid','overdue','paid'].includes(inv.status) && ids.has(String(inv.client_id)));
    const billedHT = yearInvoices.reduce((sum,inv)=>sum+invoiceHt(inv),0);
    const collectedTTC = yearInvoices.reduce((sum,inv)=>sum+(Number(inv.paid_amount)||0),0);
    const budgetHT = selected.reduce((sum,x)=>sum+(isBudgetSuspended(x.client)?0:(Number(x.budget?.annual_total_ht)||0)),0);
    const prevRows = indicatorClients.map(client => ({client,budget:budgetRows.find(row=>String(row.client_id)===String(client.id)&&Number(row.budget_year)===Number(indicatorYear)-1)||null}));
    const previousTotal = prevRows.filter(x=>ids.has(String(x.client.id)) && !isBudgetSuspended(x.client)).reduce((sum,x)=>sum+(Number(x.budget?.annual_total_ht)||0),0);
    const currentBudgeted = selected.filter(x=>x.budget && present(x.budget.annual_total_ht) && !isBudgetSuspended(x.client));
    const previousBudgeted = prevRows.filter(x=>ids.has(String(x.client.id)) && !isBudgetSuspended(x.client) && x.budget && present(x.budget.annual_total_ht));
    const prevById = new Map(prevRows.map(x=>[String(x.client.id),x.budget]));
    const newDossiers = selected.filter(x=>!isBudgetSuspended(x.client) && x.budget && !prevById.get(String(x.client.id)));
    const lostDossiers = selected.filter(x=>!isBudgetSuspended(x.client) && !x.budget && prevById.get(String(x.client.id)));
    const amounts = currentBudgeted.map(x=>Number(x.budget.annual_total_ht)||0).filter(x=>x>0).sort((a,b)=>a-b);
    const median = amounts.length ? (amounts.length%2 ? amounts[(amounts.length-1)/2] : (amounts[amounts.length/2-1]+amounts[amounts.length/2])/2) : 0;
    const ranked = currentBudgeted.slice().sort((a,b)=>(Number(b.budget.annual_total_ht)||0)-(Number(a.budget.annual_total_ht)||0));
    const top10 = ranked.slice(0,10);
    const top10Total = top10.reduce((sum,x)=>sum+(Number(x.budget.annual_total_ht)||0),0);
    let paretoTotal=0, paretoCount=0; for (const x of ranked) { if (budgetHT>0 && paretoTotal/budgetHT>=.8) break; paretoTotal+=Number(x.budget.annual_total_ht)||0; paretoCount++; }
    const now = new Date();
    const elapsedMonths = Number(indicatorYear) < now.getFullYear() ? 12 : Number(indicatorYear) > now.getFullYear() ? 0 : Math.max(1, now.getMonth()+1);
    const projection = elapsedMonths ? billedHT / elapsedMonths * 12 : null;
    const alerts = selected.filter(({client,budget}) => !cdmOf(client) || cdmOf(client)==='Non attribué' || !collaboratorOf(client) || collaboratorOf(client)==='Non attribué' || (budget && budget.updated_at && (now-new Date(budget.updated_at))/(86400000*30)>6) || (budget && Number(budget.annual_total_ttc)>0 && Number(budget.annual_total_ttc)<Number(budget.annual_total_ht)) || (budget && Number(budget.annual_total_ht)>0 && median>0 && (Number(budget.annual_total_ht)<median*.5 || Number(budget.annual_total_ht)>median*2)));
    const groups = new Map();
    selected.forEach(({client,budget})=>{ const name=collaboratorOf(client); const row=groups.get(name)||{name,count:0,total:0,clients:[]}; row.count++; row.total+=Number(budget?.annual_total_ht)||0; row.clients.push({client,budget}); groups.set(name,row); });
    const collaborators = [...groups.values()].sort((a,b)=>b.count-a.count||b.total-a.total);
    const yearHasHistory = prevRows.some(x=>ids.has(String(x.client.id)) && x.budget);
    return {selected,yearInvoices,billedHT,collectedTTC,budgetHT,previousTotal,previousBudgeted,currentBudgeted,newDossiers,lostDossiers,median,ranked,top10,top10Total,paretoCount,paretoTotal,projection,alerts,collaborators,yearHasHistory,previousCount:previousBudgeted.length,elapsedMonths};
  }, [clientsWithActivityProfile,budgetRows,invoices,indicatorYear,indicatorCdm,indicatorCollaborator,indicatorStatus,indicatorActivity,followupsByClient]);
  const indicatorGroupsFiltered = useMemo(()=>{ const groups=new Map(); indicatorData.selected.forEach(({client,budget})=>{ const name=cdmOf(client); const group=groups.get(name)||{name,count:0,budgeted:0,missing:0,total:0,collaborators:new Map()}; group.count++; if(budget){group.budgeted++;if(!isBudgetSuspended(client))group.total+=Number(budget.annual_total_ht)||0;}else group.missing++; const collab=collaboratorOf(client); const sub=group.collaborators.get(collab)||{name:collab,count:0,budgeted:0,missing:0,total:0}; sub.count++; if(budget){sub.budgeted++;if(!isBudgetSuspended(client))sub.total+=Number(budget.annual_total_ht)||0;}else sub.missing++; group.collaborators.set(collab,sub); groups.set(name,group); }); return [...groups.values()].map(g=>({...g,collaborators:[...g.collaborators.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'fr'))})).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'fr')); },[indicatorData]);
  const indicatorYearOptions = useMemo(()=>[...new Set([2025,2026,...budgetRows.map(x=>Number(x.budget_year)).filter(Number.isFinite)])].sort((a,b)=>b-a),[budgetRows]);
  const indicatorCollaboratorOptions = useMemo(()=>[...new Set(allClients.filter(c=>!isArchivedNovacabClient(c)).map(collaboratorOf))].sort((a,b)=>a.localeCompare(b,'fr')),[allClients]);
  const indicatorActivityOptions = useMemo(() => [...new Set(clientsWithActivityProfile.filter(c => !isArchivedNovacabClient(c)).map(client => clientActivity(client, followupsByClient.get(String(client.id)))))].sort((a,b)=>a.localeCompare(b,'fr')), [clientsWithActivityProfile, followupsByClient]);
  const activityBudgetStatistics = useMemo(() => buildActivityBudgetStatistics(indicatorData.selected, followupsByClient), [indicatorData.selected, followupsByClient]);
  const openIndicatorList = (filter, value='') => { setActiveTab('tableau'); setQuery(''); setScope('all'); setCdm(filter==='cdm'?value:''); setService(''); setBilling(''); setExpanded(''); };
  const showIndicatorDetail = (title, rows) => setIndicatorDetail({ title, rows: [...(rows || [])].sort((a,b)=>String(a.client?.nom||'').localeCompare(String(b.client?.nom||''),'fr')) });
  const indicatorBudgetColumns = [['NB PAIE','payroll_count'],['P.U','unit_price_ht'],['PAIE HT','payroll_ht'],['COMPTA HT','accounting_ht'],['BILAN+AG MENSUEL HT','bilan_ag_monthly_ht'],['TOTAL COMPTA MENSUEL','total_accounting_monthly_ht'],['TOTAL PRESTATIONS MENSUEL','total_monthly_ht'],['ANNUEL PAIE HT','annual_payroll_ht'],['ANNUEL COMPTA HT','annual_accounting_ht'],['TOTAL PRESTATIONS HT / AN','annual_total_ht'],['ANNUEL COMPTA TTC','annual_accounting_ttc'],['TOTAL PRESTATIONS TTC / AN','annual_total_ttc'],['TVA FACTURÉE (%)','vat_billing_rate']];
  const exportRows = exportScope === 'collaborator' && exportCollaborator
    ? comparison.filter(({client}) => collaboratorOf(client) === exportCollaborator)
    : comparison;
  const exportTitle = exportScope === 'collaborator' && exportCollaborator ? `Portefeuille de ${exportCollaborator}` : 'Ensemble du cabinet';
  const handleExcelExport = () => downloadBudgetWorkbook({ rows: exportRows, title: exportTitle, year: 2026 });
  const handlePdfExport = () => {
    const opened = openBudgetPdf({ rows: exportRows, title: exportTitle, year: 2026 });
    if (!opened) setEditError('Autorisez les fenêtres pop-up pour générer le PDF.');
    else setEditError('');
  };

  const beginEdit = (budget, field) => {
    setEditingField(`${budget.id}:${field}`);
    setEditValue(field === 'billing_mode' ? (/^mens/i.test(String(budget[field] || '')) ? 'Mensuel' : /^annu/i.test(String(budget[field] || '')) ? 'Annuel' : '') : (budget[field] == null ? '' : String(budget[field])));
    setEditError('');
  };

  const saveEdit = async (budget, field) => {
    const key = `${budget.id}:${field}`;
    if (field === 'billing_mode') {
      const mode = String(editValue || '').trim();
      if (!['Mensuel', 'Annuel'].includes(mode)) { setEditError('Choisissez une périodicité mensuelle ou annuelle.'); return; }
      setSavingField(key); setEditError('');
      try {
        const invoiceCount = mode === 'Mensuel' ? 12 : 1;
        const { error } = await supabase.from('process_client_budgets').update({ billing_mode: mode, invoice_count: invoiceCount, updated_at: new Date().toISOString() }).eq('id', budget.id);
        if (error) { setEditError(error.message || 'Modification impossible.'); return; }
        setBudgetRows(rows => rows.map(row => row.id === budget.id ? { ...row, billing_mode: mode, invoice_count: invoiceCount } : row));
        setEditingField('');
      } catch (error) { setEditError(error?.message || 'Une erreur est survenue pendant l’enregistrement.'); }
      finally { setSavingField(''); }
      return;
    }
    // Accepte les espaces, les espaces insécables et la virgule décimale française.
    const raw = editValue.trim().replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    const value = raw === '' ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setEditError('Saisissez un montant positif valide.');
      return;
    }
    if (field === 'vat_billing_rate' && value !== null && value > 100) {
      setEditError('Le taux de TVA doit être compris entre 0 et 100 %.');
      return;
    }

    const round = amount => Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
    const current = { ...budget, [field]: value };
    const updates = { [field]: value };
    const has = name => current[name] !== null && current[name] !== undefined && current[name] !== '';
    const num = name => has(name) ? Number(current[name]) || 0 : 0;
    const set = (name, amount) => {
      const normalized = amount == null ? null : round(amount);
      updates[name] = normalized;
      current[name] = normalized;
    };
    const vatRate = normalizeVatRate(current.vat_billing_rate, 20);
    const gross = ht => htToTtc(ht, vatRate);
    const net = ttc => ttc == null ? null : ttcToHt(ttc, vatRate);

    // PAIE : quantité × prix unitaire = montant mensuel ; annuel = mensuel × 12.
    if (field === 'payroll_count' || field === 'unit_price_ht') {
      if (has('payroll_count') && has('unit_price_ht')) {
        set('payroll_ht', num('payroll_count') * num('unit_price_ht'));
      }
    } else if (field === 'payroll_ht') {
      set('annual_payroll_ht', value == null ? null : value * 12);
    } else if (field === 'annual_payroll_ht') {
      set('payroll_ht', value == null ? null : value / 12);
    }
    if (has('payroll_ht') && field !== 'annual_payroll_ht') {
      set('annual_payroll_ht', num('payroll_ht') * 12);
    }

    // BILAN / AG : les deux affichages mensuel et annuel restent synchronisés.
    if (field === 'bilan_ag_ht') {
      set('bilan_ag_monthly_ht', value == null ? null : value / 12);
    } else if (field === 'bilan_ag_monthly_ht') {
      set('bilan_ag_ht', value == null ? null : value * 12);
    }

    // TOTAL COMPTABILITÉ AGO = comptabilité + BOX + Bilan/AG mensuel.
    if (['accounting_ht', 'box_ht', 'bilan_ag_ht', 'bilan_ag_monthly_ht'].includes(field)) {
      const bilanMonthly = has('bilan_ag_monthly_ht')
        ? num('bilan_ag_monthly_ht')
        : (has('bilan_ag_ht') ? num('bilan_ag_ht') / 12 : 0);
      const anyAccountingPart = ['accounting_ht', 'box_ht', 'bilan_ag_monthly_ht', 'bilan_ag_ht'].some(has);
      set('total_accounting_monthly_ht', anyAccountingPart
        ? num('accounting_ht') + num('box_ht') + bilanMonthly
        : null);
    } else if (field === 'total_accounting_monthly_ht') {
      // Si le total est saisi, on ajuste uniquement la comptabilité de base.
      const bilanMonthly = has('bilan_ag_monthly_ht')
        ? num('bilan_ag_monthly_ht')
        : (has('bilan_ag_ht') ? num('bilan_ag_ht') / 12 : 0);
      const accountingBase = value == null ? null : value - num('box_ht') - bilanMonthly;
      if (accountingBase != null && accountingBase < 0) {
        setEditError('Le total ne peut pas être inférieur au montant BOX + Bilan/AG mensuel.');
        return;
      }
      set('accounting_ht', accountingBase);
    }

    // Totaux annuels : un taux explicite par budget remplace l'ancien ratio
    // TTC/HT mémorisé, qui devenait faux dès qu'un montant HT changeait.
    // Une saisie TTC est prioritaire : elle recalcule le HT correspondant.
    if (field === 'vat_billing_rate') {
      if (value === null || value > 100) { setEditError('Le taux de TVA doit être compris entre 0 et 100 %.'); return; }
      set('annual_accounting_ttc', gross(num('annual_accounting_ht')));
      set('annual_total_ttc', gross(num('annual_total_ht')));
    } else if (field === 'annual_accounting_ttc') {
      const annualAccounting = net(value);
      set('annual_accounting_ht', annualAccounting);
      set('total_accounting_monthly_ht', annualAccounting == null ? null : annualAccounting / 12);
      set('total_monthly_ht', annualAccounting == null ? null : annualAccounting / 12 + num('payroll_ht'));
      const annualPayrollHT = has('annual_payroll_ht') ? num('annual_payroll_ht') : num('payroll_ht') * 12;
      const totalHT = annualAccounting == null ? null : annualAccounting + annualPayrollHT;
      set('annual_total_ht', totalHT);
      set('annual_total_ttc', totalHT == null ? null : gross(totalHT));
    } else if (field === 'annual_total_ttc') {
      const totalHT = net(value);
      const annualPayrollHT = has('annual_payroll_ht') ? num('annual_payroll_ht') : num('payroll_ht') * 12;
      const accountingHT = totalHT == null ? null : totalHT - annualPayrollHT;
      if (accountingHT != null && accountingHT < 0) { setEditError('Le TTC saisi est inférieur au montant annuel de paie HT : vérifiez votre saisie.'); return; }
      set('annual_total_ht', totalHT);
      set('annual_accounting_ht', accountingHT);
      set('total_accounting_monthly_ht', accountingHT == null ? null : accountingHT / 12);
      set('total_monthly_ht', accountingHT == null ? null : accountingHT / 12 + num('payroll_ht'));
      set('annual_accounting_ttc', accountingHT == null ? null : gross(accountingHT));
    } else {
      if (has('total_accounting_monthly_ht')) {
        const annualAccounting = round(num('total_accounting_monthly_ht') * 12);
        set('annual_accounting_ht', annualAccounting);
        set('annual_accounting_ttc', gross(annualAccounting));
      }
      if (has('payroll_ht')) set('annual_payroll_ht', num('payroll_ht') * 12);
      if (has('total_accounting_monthly_ht') || has('payroll_ht')) {
        set('total_monthly_ht', num('total_accounting_monthly_ht') + num('payroll_ht'));
      }
      if (has('annual_accounting_ht') || has('annual_payroll_ht')) {
        const annualHT = round(num('annual_accounting_ht') + num('annual_payroll_ht'));
        set('annual_total_ht', annualHT);
        set('annual_total_ttc', gross(annualHT));
      }
    }

    setSavingField(key);
    setEditError('');
    try {
      const { error } = await supabase.from('process_client_budgets').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', budget.id);
      if (error) {
        setEditError(error.message || 'Modification impossible.');
        return;
      }
      setBudgetRows(rows => rows.map(row => row.id === budget.id ? { ...row, ...updates } : row));
      setEditingField('');
    } catch (error) {
      setEditError(error?.message || 'Une erreur est survenue pendant l’enregistrement.');
    } finally {
      setSavingField('');
    }
  };
  const createBudget = async client => {
    if (!canEditBudgets || !workspace?.member?.portefeuilleId || !workspace?.user?.id) return;
    setSavingField(`new:${client.id}`); setEditError('');
    const now = new Date().toISOString();
    const payload = {
      portefeuille_id: String(workspace.member.portefeuilleId), budget_year: 2026,
      client_name: String(client.nom || 'Client sans nom'), client_id: String(client.id),
      cdm: cdmOf(client) === 'Non attribué' ? null : cdmOf(client),
      dossier_status: novacabClientStatusLabel(client.statutDossier),
      source_file: '', import_batch_id: crypto.randomUUID(), imported_by: workspace.user.id,
      imported_at: now, created_at: now, updated_at: now,
    };
    try {
      const { data, error } = await supabase.from('process_client_budgets').insert(payload).select('*').single();
      if (error) throw error;
      setBudgetRows(rows => [...rows, data]);
    } catch (error) {
      setEditError(error?.message || 'Création du budget impossible.');
    } finally { setSavingField(''); }
  };

  const cancelBudgetCreation = async budget => {
    if (!budget?.id || !isEmptyBudget(budget)) return;
    const clientName = budget.client_name || 'ce dossier';
    if (!window.confirm(`Annuler la création du budget de ${clientName} ?\n\nSeule la ligne de budget vide sera supprimée. Le dossier client et ses affectations Novacab seront conservés.`)) return;
    setSavingField(`delete:${budget.id}`); setEditError('');
    try {
      const { error } = await supabase.from('process_client_budgets').delete().eq('id', budget.id);
      if (error) throw error;
      setBudgetRows(rows => rows.filter(row => String(row.id) !== String(budget.id)));
      setExpanded('');
    } catch (error) {
      setEditError(error?.message || 'Annulation de la création impossible.');
    } finally { setSavingField(''); }
  };

  const detail = (budget, label, field, formatted, note) => {
    const key = `${budget.id}:${field}`;
    const editing = editingField === key;
    return <div className={`budget-detail-item ${canEditBudgets ? 'is-editable' : ''}`} key={field}>
      <span>{label}</span>
      {editing ? <div className="budget-inline-edit">{field === 'billing_mode' ? <select autoFocus aria-label={label} value={editValue} onChange={e=>setEditValue(e.target.value)}><option value="">— À confirmer —</option><option value="Mensuel">Mensuel</option><option value="Annuel">Annuel</option></select> : <input autoFocus type="number" min="0" max={field==='vat_billing_rate'?100:undefined} step="0.01" aria-label={label} value={editValue} onChange={e=>setEditValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveEdit(budget,field);if(e.key==='Escape')setEditingField('');}}/>}<button type="button" className="primary-button" disabled={savingField===key} onClick={()=>saveEdit(budget,field)}>{savingField===key?'…':'Enregistrer'}</button><button type="button" className="secondary-button" onClick={()=>setEditingField('')}>Annuler</button></div> : <strong>{formatted}</strong>}
      {note && <small>{note}</small>}
      {canEditBudgets && field && !editing && <button type="button" className="budget-edit-value" aria-label={`Modifier ${label}`} title={`Modifier ${label}`} onClick={()=>beginEdit(budget,field)}>Modifier</button>}
    </div>;
  };
  return <div className="strategic-dashboard budget-dashboard">
    <header className="budget-hero">
      <div className="budget-hero-copy">
        <div className="eyebrow">DIRECTION · PILOTAGE FINANCIER · EXERCICE 2026</div>
        <h1><Wallet size={27}/> Budget</h1>
        <p>Vision consolidée du portefeuille : chaque dossier Novacab est présenté avec son budget et le détail de ses prestations.</p>
        <div className="budget-source-note"><ShieldCheck size={16}/><span>La base clients Novacab fait foi. Les dossiers inactifs sont affichés à part ; les dossiers transférés et archivés restent consultables dans Novacab, mais sont exclus des budgets actifs.</span></div>
      </div>
      <button className="secondary-button refresh-action" onClick={onRefresh} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''}/> Actualiser les budgets et clients</button>
    </header>

    <nav className="budget-workspace-tabs" aria-label="Espaces budget">
      <button type="button" className={activeTab==='tableau'?'active':''} onClick={()=>setActiveTab('tableau')}><Wallet size={16}/> Tableau des budgets</button>
      <button type="button" className={activeTab==='exports'?'active':''} onClick={()=>setActiveTab('exports')}><Download size={16}/> Exports</button>
      <button type="button" className={activeTab==='indicateurs'?'active':''} onClick={()=>setActiveTab('indicateurs')}><ChartNoAxesCombined size={16}/> Indicateurs</button>
      <button type="button" className={activeTab==='honoraires-perdus'?'active':''} onClick={()=>setActiveTab('honoraires-perdus')}><TrendingUp size={16}/> Honoraires perdus</button>
      {canEditBudgets && <button type="button" className={activeTab==='collaborateurs'?'active':''} onClick={()=>setActiveTab('collaborateurs')}><Users size={16}/> Rentabilité du cabinet & des équipes</button>}
    </nav>

    {activeTab === 'honoraires-perdus' && <LostFeesPanel workspace={workspace} clients={allClients} budgetRows={budgetRows} />}

    {activeTab === 'collaborateurs' && canEditBudgets && <CollaboratorProfitabilityPanel portfolioId={workspace?.member?.portefeuilleId} year={2026} clients={clients} budgets={budgetRows} canManage={canEditBudgets} />}

    {activeTab === 'exports' && <section className="budget-export-workspace">
      <div className="budget-section-intro"><div><span className="eyebrow">EXTRACTION &amp; PARTAGE</span><h2>Exporter les budgets</h2><p>Un état financier détaillé, identique en PDF et Excel, pour le cabinet ou un collaborateur.</p></div><div className="budget-export-icon"><Download size={23}/></div></div>
      <div className="budget-export-controls">
        <label><span>Périmètre de l’extraction</span><select value={exportScope} onChange={e=>setExportScope(e.target.value)}><option value="cabinet">Ensemble du cabinet</option><option value="collaborator">Un collaborateur</option></select></label>
        {exportScope==='collaborator' && <label><span>Collaborateur</span><select value={exportCollaborator} onChange={e=>setExportCollaborator(e.target.value)}><option value="">Sélectionner un collaborateur</option>{collaboratorOptions.map(name=><option key={name} value={name}>{name}</option>)}</select></label>}
        <div className="budget-export-summary"><strong>{exportRows.length}</strong><span>dossier(s) dans l’extraction</span><b>{euro(exportRows.reduce((sum,item)=>sum+(isBudgetSuspended(item.client)?0:(Number(item.budget?.annual_total_ht)||0)),0))}</b><small>Budget annuel HT</small></div>
      </div>
      <div className="budget-export-cards">
        <article><div className="budget-export-card-icon excel"><FileSpreadsheet size={22}/></div><h3>Classeur Excel</h3><p>Détail par dossier avec les 12 colonnes demandées, totaux et synthèse hiérarchique CDM puis collaborateurs.</p><button type="button" className="primary-button" onClick={handleExcelExport} disabled={exportScope==='collaborator'&&!exportCollaborator}><Download size={15}/> Télécharger Excel (.xlsx)</button></article>
        <article><div className="budget-export-card-icon pdf"><FileText size={22}/></div><h3>Rapport PDF</h3><p>Un état A3 paysage prêt à imprimer, avec synthèse CDM / collaborateurs et le tableau financier complet.</p><button type="button" className="primary-button" onClick={handlePdfExport} disabled={exportScope==='collaborator'&&!exportCollaborator}><Download size={15}/> Générer le PDF</button></article>
      </div>
      {editError && <p className="budget-edit-error" role="alert">{editError}</p>}
      <p className="budget-export-note"><ShieldCheck size={15}/> Le détail reprend le client, le CDM, le collaborateur et les 12 colonnes budgétaires demandées. Les affectations viennent des fiches clients Novacab ; les dossiers inactifs, transférés et archivés sont exclus.</p>
    </section>}

    {activeTab === 'indicateurs' && <section className="budget-indicators-workspace">
      <div className="budget-section-intro"><div><span className="eyebrow">COCKPIT DE DIRECTION · EXERCICE 2026</span><h2>Indicateurs du cabinet</h2><p>Une lecture instantanée du portefeuille budgétaire actif et de sa répartition.</p></div><span className="budget-indicator-date"><CalendarDays size={15}/> Actualisé avec les budgets Novacab</span></div>
      <div className="indicator-filter-bar">
        <label><span>Exercice</span><select value={indicatorYear} onChange={e=>setIndicatorYear(Number(e.target.value))}>{indicatorYearOptions.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
        <label><span>CDM</span><select value={indicatorCdm} onChange={e=>setIndicatorCdm(e.target.value)}><option value="">Tous les CDM</option>{cdmOptions.map(x=><option key={x}>{x}</option>)}</select></label>
        <label><span>Collaborateur</span><select value={indicatorCollaborator} onChange={e=>setIndicatorCollaborator(e.target.value)}><option value="">Tous les collaborateurs</option>{indicatorCollaboratorOptions.map(x=><option key={x}>{x}</option>)}</select></label>
        <label><span>Statut dossier</span><select value={indicatorStatus} onChange={e=>setIndicatorStatus(e.target.value)}><option value="active">Actifs uniquement</option><option value="inactive">Inactifs</option><option value="all">Tous les statuts inclus</option></select></label>
        <label><span>Activité</span><select value={indicatorActivity} onChange={e=>setIndicatorActivity(e.target.value)}><option value="">Toutes les activités</option>{indicatorActivityOptions.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
      </div>
      <div className="adm-subtabs budget-indicator-sheets" role="tablist" aria-label="Feuilles des indicateurs budgétaires">
        <button type="button" className={indicatorSheet === 'general' ? 'on' : ''} onClick={() => setIndicatorSheet('general')} role="tab" aria-selected={indicatorSheet === 'general'}>Vue générale</button>
        <button type="button" className={indicatorSheet === 'activity' ? 'on' : ''} onClick={() => setIndicatorSheet('activity')} role="tab" aria-selected={indicatorSheet === 'activity'}>Budgets par activité</button>
      </div>
      {selectedActivity && <div className="indicator-detail-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setSelectedActivity('');}}><section className="indicator-detail-dialog activity-client-dialog" role="dialog" aria-modal="true" aria-label={`Sociétés — ${selectedActivity}`}><div className="indicator-detail-heading"><div><span className="eyebrow">DOSSIERS PAR ACTIVITÉ · {indicatorYear}</span><h3>{selectedActivity}</h3><p>{activityBudgetStatistics.find(row=>row.activity===selectedActivity)?.dossiers || 0} société(s) correspondant aux filtres sélectionnés</p></div><button type="button" onClick={()=>setSelectedActivity('')} aria-label="Fermer">×</button></div><div className="indicator-detail-table-wrap"><table className="budget-detail-table activity-client-table"><thead><tr><th>Société</th><th>Activité déclarée</th><th>SIREN</th><th>CDM</th><th>Collaborateur</th><th className="numeric">Budget annuel HT</th></tr></thead><tbody>{indicatorData.selected.filter(({client})=>clientBudgetSector(client,followupsByClient.get(String(client.id)))===selectedActivity).sort((a,b)=>String(a.client?.nom||'').localeCompare(String(b.client?.nom||''),'fr')).map(({client,budget})=><tr key={client.id}><td><strong>{client.nom||client.raisonSociale||'Société sans nom'}</strong></td><td>{clientActivity(client,followupsByClient.get(String(client.id)))}</td><td>{client.siren||'—'}</td><td>{cdmOf(client)}</td><td>{collaboratorOf(client)}</td><td className="numeric">{budget&&present(budget.annual_total_ht)?euro(budget.annual_total_ht):'—'}</td></tr>)}</tbody></table></div><div className="indicator-detail-footer"><span>La liste respecte les filtres de l'exercice, du CDM, du collaborateur et du statut.</span><button type="button" onClick={()=>setSelectedActivity('')}>Fermer</button></div></section></div>}
      {indicatorSheet === 'activity' && <section className="budget-indicator-panel budget-activity-sheet">
        <div className="budget-panel-heading"><div><span className="eyebrow">ANALYSE SECTORIELLE</span><h3>Budgets moyens par secteur</h3><p>Budget annuel HT moyen et médian regroupés dans des secteurs budgétaires communs. L'activité détaillée et le code APE/NAF restent conservés dans la fiche client.</p></div><BriefcaseBusiness size={19}/></div>
        <div className="table-wrap budget-activity-table-wrap"><table className="budget-detail-table budget-activity-table"><colgroup><col className="activity-col-name"/><col className="activity-col-count"/><col className="activity-col-budgeted"/><col className="activity-col-total"/><col className="activity-col-average"/><col className="activity-col-median"/></colgroup><thead><tr><th>Secteur budgétaire</th><th className="numeric">Dossiers</th><th className="numeric">Budgétés</th><th className="numeric">Total HT</th><th className="numeric">Moyenne HT/an</th><th className="numeric">Médiane HT/an</th></tr></thead><tbody>{activityBudgetStatistics.map(row=><tr key={row.activity}><td><button type="button" className="activity-name-link" onClick={()=>setSelectedActivity(row.activity)} aria-label={`Afficher les sociétés de l'activité ${row.activity}`}><strong>{row.activity}</strong><small>Voir les sociétés <span aria-hidden="true">→</span></small></button></td><td className="numeric">{row.dossiers}</td><td className="numeric">{row.budgeted}</td><td className="numeric">{euro(row.totalHT)}</td><td className="numeric"><strong>{row.budgeted ? euro(row.averageHT) : '—'}</strong></td><td className="numeric">{row.budgeted ? euro(row.medianHT) : '—'}</td></tr>)}{!activityBudgetStatistics.length && <tr><td colSpan="6">Aucune activité à analyser.</td></tr>}</tbody></table></div>
        <p className="indicator-footnote">Les budgets sont agrégés selon un référentiel commun de secteurs (notamment BTP, Commerce, Transport & Logistique). Les activités détaillées restent consultables en ouvrant un secteur ; les activités non reconnues sont regroupées dans « Autres activités » afin d'éviter la multiplication des lignes.</p>
      </section>}
      {indicatorSheet === 'general' && <>
      {indicatorDetail && <div className="indicator-detail-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setIndicatorDetail(null);}}><section className="indicator-detail-dialog" role="dialog" aria-modal="true" aria-label={indicatorDetail.title}><div className="indicator-detail-heading"><div><span className="eyebrow">DÉTAIL DU PORTEFEUILLE · {indicatorYear}</span><h3>{indicatorDetail.title}</h3><p>{indicatorDetail.rows.length} dossier(s) · Budgets individuels enregistrés dans Novacab</p></div><button type="button" onClick={()=>setIndicatorDetail(null)} aria-label="Fermer">×</button></div><div className="indicator-detail-table-wrap"><table className="budget-detail-table"><thead><tr><th>Dossier Novacab</th><th>CDM</th><th>Collaborateur</th>{indicatorBudgetColumns.map(([label])=><th className="numeric" key={label}>{label}</th>)}</tr></thead><tbody>{indicatorDetail.rows.map(({client,budget})=><tr key={client.id}><td><strong>{client.nom||'Client sans nom'}</strong></td><td>{cdmOf(client)}</td><td>{collaboratorOf(client)}</td>{indicatorBudgetColumns.map(([label,key])=><td className="numeric" key={key}>{budget&&present(monthlyBudgetDisplayValue(budget,key))?(key==='payroll_count'?qty(monthlyBudgetDisplayValue(budget,key)):euro(monthlyBudgetDisplayValue(budget,key))):'—'}</td>)}</tr>)}</tbody></table></div><div className="indicator-detail-footer"><span>Les champs non renseignés sont affichés « — » et ne sont pas assimilés à zéro.</span><button type="button" onClick={()=>setIndicatorDetail(null)}>Fermer</button></div></section></div>}
      <div className="indicator-live-grid">
        <article className="indicator-live-card"><span>Budget annuel HT</span><strong>{euro(indicatorData.budgetHT)}</strong><small>{indicatorData.currentBudgeted.length} dossier(s) avec montant</small></article>
        <article className="indicator-live-card"><span>Facturé HT · {indicatorYear}</span><strong>{invoiceLoading?'…':euro(indicatorData.billedHT)}</strong><small>{invoiceError?'Données indisponibles':`${indicatorData.yearInvoices.length} facture(s) émises`}</small></article>
        <article className="indicator-live-card"><span>Encaissé enregistré · TTC</span><strong>{invoiceLoading?'…':euro(indicatorData.collectedTTC)}</strong><small>Somme des règlements enregistrés sur les factures de l’exercice</small></article>
        <article className="indicator-live-card"><span>Reste à facturer vs budget</span><strong>{euro(Math.max(0,indicatorData.budgetHT-indicatorData.billedHT))}</strong><small>{indicatorData.budgetHT>0?`${Math.round(indicatorData.billedHT/indicatorData.budgetHT*100)} % du budget facturé`:'Budget non renseigné'}</small></article>
      </div>
      {invoiceError && <div className="indicator-data-warning"><AlertTriangle size={16}/> Lecture des factures indisponible : {invoiceError}. Les montants facturés et encaissés ne sont pas estimés.</div>}
      <div className="indicator-analysis-grid">
        <article className="budget-indicator-panel"><div className="budget-panel-heading"><div><span className="eyebrow">BUDGET VS RÉALISÉ</span><h3>Facturation et projection</h3></div><Wallet size={19}/></div>
          <div className="indicator-progress-line"><div><span>Budget facturé</span><strong>{indicatorData.budgetHT?`${Math.round(indicatorData.billedHT/indicatorData.budgetHT*100)} %`:'—'}</strong></div><div className="indicator-track"><i style={{width:`${indicatorData.budgetHT?Math.min(100,indicatorData.billedHT/indicatorData.budgetHT*100):0}%`}}/></div></div>
          <div className="indicator-metric-row"><span>Projection annuelle au rythme actuel</span><strong>{indicatorData.projection==null?'—':euro(indicatorData.projection)}</strong></div>
          <div className="indicator-metric-row"><span>Écart budget / facturé</span><strong>{euro(indicatorData.budgetHT-indicatorData.billedHT)}</strong></div>
          <div className="indicator-metric-row"><span>Encaissements enregistrés TTC</span><strong>{euro(indicatorData.collectedTTC)}</strong></div><p className="indicator-footnote">Projection linéaire fondée sur les factures émises depuis le début de l’exercice ; elle ne constitue pas une prévision contractuelle. Les encaissements sont calculés depuis les règlements cumulés enregistrés sur ces factures, faute de date de paiement détaillée dans la source utilisée.</p>
        </article>
        <article className="budget-indicator-panel"><div className="budget-panel-heading"><div><span className="eyebrow">ÉVOLUTION N / N-1</span><h3>Comparaison annuelle</h3></div><TrendingUp size={19}/></div>
          {indicatorData.yearHasHistory ? <><div className="indicator-metric-row"><span>Budget {indicatorYear-1}</span><strong>{euro(indicatorData.previousTotal)}</strong></div><div className="indicator-metric-row"><span>Budget {indicatorYear}</span><strong>{euro(indicatorData.budgetHT)}</strong></div><div className="indicator-metric-row"><span>Évolution</span><strong className={indicatorData.budgetHT>=indicatorData.previousTotal?'indicator-positive':'indicator-negative'}>{indicatorData.previousTotal?`${indicatorData.budgetHT>=indicatorData.previousTotal?'+':''}${((indicatorData.budgetHT-indicatorData.previousTotal)/indicatorData.previousTotal*100).toFixed(1).replace('.',',')} %`:'Base N-1 nulle'}</strong></div><div className="indicator-metric-row"><span>Nouveaux budgets / perdus</span><strong>{indicatorData.newDossiers.length} / {indicatorData.lostDossiers.length}</strong></div></> : <div className="indicator-empty-state">Aucun historique budgétaire {indicatorYear-1} disponible dans les données chargées. La comparaison N/N-1 sera calculée dès que les budgets de cet exercice seront présents.</div>}
        </article>
        <article className="budget-indicator-panel"><div className="budget-panel-heading"><div><span className="eyebrow">CONCENTRATION</span><h3>Top 10 des dossiers</h3></div><ChartNoAxesCombined size={19}/></div>
          <div className="indicator-metric-row"><span>Part du budget représentée par le Top 10</span><strong>{indicatorData.budgetHT?`${(indicatorData.top10Total/indicatorData.budgetHT*100).toFixed(1).replace('.',',')} %`:'—'}</strong></div><div className="indicator-metric-row"><span>Nombre de dossiers représentant 80 % du budget</span><strong>{indicatorData.budgetHT?indicatorData.paretoCount:'—'}</strong></div>
          <div className="indicator-ranking-list">{indicatorData.top10.map((x,i)=><button type="button" key={x.client.id} onClick={()=>showIndicatorDetail(`${x.client.nom||'Dossier'} · budget individuel`,[x])}><span>{i+1}. {x.client.nom||'Client sans nom'}</span><strong>{euro(x.budget.annual_total_ht)}</strong></button>)}{!indicatorData.top10.length&&<div className="indicator-empty-state">Aucun budget positif sur ce périmètre.</div>}</div>
        </article>
        <article className="budget-indicator-panel"><div className="budget-panel-heading"><div><span className="eyebrow">CHARGE & PRODUCTIVITÉ</span><h3>Portefeuilles collaborateurs</h3></div><Users size={19}/></div>
          <div className="indicator-ranking-list">{indicatorData.collaborators.slice(0,8).map(x=><button type="button" className="indicator-ranking-row" key={x.name} onClick={()=>showIndicatorDetail(`${x.name} · ${x.count} dossier(s)`,x.clients)}><span>{x.name}</span><strong>{x.count} dossier(s) <small className="indicator-click-hint">Voir le détail ↗</small></strong><small>{euro(x.total)} HT/an · {x.count?euro(x.total/x.count):'—'} / dossier</small></button>)}</div><div className="indicator-metric-row"><span>Médiane budgétaire par dossier</span><strong>{euro(indicatorData.median)}</strong></div>
          <p className="indicator-footnote">Le nombre de dossiers donne une indication de charge, pas une mesure du temps de travail. Les heures réellement consommées ne sont pas disponibles dans cette source.</p>
        </article>
      </div>
      <article className="budget-indicator-panel indicator-alerts-panel"><div className="budget-panel-heading"><div><span className="eyebrow">QUALITÉ & ALERTES</span><h3>{indicatorData.alerts.length} point(s) à contrôler</h3></div><AlertTriangle size={19}/></div>
        <div className="indicator-alert-chips"><span>{indicatorData.selected.filter(x=>!x.budget).length} budget(s) manquant(s)</span><span>{indicatorData.selected.filter(x=>cdmOf(x.client)==='Non attribué').length} sans CDM</span><span>{indicatorData.selected.filter(x=>collaboratorOf(x.client)==='Non attribué').length} sans collaborateur</span><span>{indicatorData.selected.filter(x=>x.budget&&x.budget.updated_at&&(Date.now()-new Date(x.budget.updated_at).getTime())>183*86400000).length} non révisé(s) depuis 6 mois</span><span>{indicatorData.selected.filter(x=>x.budget&&Number(x.budget.annual_total_ttc)>0&&Number(x.budget.annual_total_ttc)<Number(x.budget.annual_total_ht)).length} TTC inférieur au HT</span><span>{indicatorData.selected.filter(x=>x.budget&&Number(x.budget.annual_total_ht)>0&&indicatorData.median>0&&(Number(x.budget.annual_total_ht)<indicatorData.median*.5||Number(x.budget.annual_total_ht)>indicatorData.median*2)).length} budget(s) atypique(s)</span></div>
        <p className="indicator-footnote">Les anomalies de montant sont repérées par rapport à la médiane des budgets positifs du périmètre (moins de 50 % ou plus de 200 %). Ce signal sert à la revue, pas à une correction automatique. Médiane actuelle : {euro(indicatorData.median)}.</p>
      </article>
      <div className="budget-indicator-kpis">
        <article><button type="button" className="indicator-kpi-action" onClick={()=>showIndicatorDetail(`Dossiers budgétés · ${indicatorYear}`,indicatorData.currentBudgeted)}><span>Budget annuel HT · {indicatorYear}</span><strong>{euro(indicatorData.budgetHT)}</strong><small><TrendingUp size={13}/> Voir les dossiers concernés ↗</small></button></article>
        <article><button type="button" className="indicator-kpi-action" onClick={()=>showIndicatorDetail('Dossiers avec budget renseigné',indicatorData.currentBudgeted)}><span>Dossiers budgétés</span><strong>{indicatorData.currentBudgeted.length} <i>/ {indicatorData.selected.length}</i></strong><small><BriefcaseBusiness size={13}/> Voir les dossiers concernés ↗</small></button></article>
        <article><span>Budget moyen / dossier</span><strong>{euro(indicatorData.currentBudgeted.length?indicatorData.budgetHT/indicatorData.currentBudgeted.length:0)}</strong><small>Sur les dossiers avec budget HT renseigné</small></article>
        <article className={indicatorData.selected.length-indicatorData.currentBudgeted.length?'warning':''}><button type="button" className="indicator-kpi-action" onClick={()=>showIndicatorDetail('Dossiers sans budget',indicatorData.selected.filter(x=>!x.budget))}><span>Budgets à compléter</span><strong>{indicatorData.selected.length-indicatorData.currentBudgeted.length}</strong><small><AlertTriangle size={13}/> Voir les dossiers concernés ↗</small></button></article>
      </div>
      <div className="budget-indicator-grid">
        <article className="budget-indicator-panel budget-collab-panel"><div className="budget-panel-heading"><div><span className="eyebrow">PILOTAGE PAR CDM</span><h3>Budget par chef de mission</h3><p className="budget-hierarchy-subtitle">Chaque CDM regroupe son portefeuille et la répartition confiée à ses collaborateurs.</p></div><Users size={19}/></div>
          {indicatorGroupsFiltered.length ? <div className="budget-cdm-groups">{indicatorGroupsFiltered.map(group=><section className="budget-cdm-group" key={group.name}>
            <div className="budget-cdm-heading"><button type="button" className="indicator-cdm-open" onClick={()=>showIndicatorDetail(`${group.name} · ${group.count} dossier(s)`,indicatorData.selected.filter(x=>cdmOf(x.client)===group.name))}><span>CHEF DE MISSION</span><strong>{group.name}</strong><small>{group.count} dossier(s) · {group.budgeted} budgété(s) · {group.missing} à compléter · Voir les dossiers ↗</small></button><div className="budget-cdm-total"><span>Budget du portefeuille</span><strong>{euro(group.total)}</strong><small>{indicatorData.budgetHT?`${(group.total/indicatorData.budgetHT*100).toFixed(1).replace('.',',')} % du cabinet`:'—'}</small></div></div>
            <div className="table-wrap"><table className="budget-detail-table budget-compact-table"><thead><tr><th>Répartition par collaborateur</th><th className="numeric">Dossiers</th><th className="numeric">Budgétés</th><th className="numeric">À compléter</th><th className="numeric">Budget annuel HT</th><th className="numeric">Part du CDM</th></tr></thead><tbody>{group.collaborators.map(sub=><tr key={sub.name}><td><button type="button" className="indicator-inline-link" onClick={()=>showIndicatorDetail(`${sub.name} · ${sub.count} dossier(s)`,indicatorData.selected.filter(x=>cdmOf(x.client)===group.name&&collaboratorOf(x.client)===sub.name))}><strong>{sub.name}</strong> <small>Voir ↗</small></button></td><td className="numeric"><button type="button" className="indicator-number-link" onClick={()=>showIndicatorDetail(`${sub.name} · ${sub.count} dossier(s)`,indicatorData.selected.filter(x=>cdmOf(x.client)===group.name&&collaboratorOf(x.client)===sub.name))}>{sub.count}</button></td><td className="numeric">{sub.budgeted}</td><td className="numeric">{sub.missing}</td><td className="numeric"><strong>{euro(sub.total)}</strong></td><td className="numeric">{group.total?`${(sub.total/group.total*100).toFixed(1).replace('.',',')} %`:'—'}</td></tr>)}<tr className="budget-cdm-subtotal"><td><strong>Total CDM</strong></td><td className="numeric"><strong>{group.count}</strong></td><td className="numeric"><strong>{group.budgeted}</strong></td><td className="numeric"><strong>{group.missing}</strong></td><td className="numeric"><strong>{euro(group.total)}</strong></td><td className="numeric"><strong>100 %</strong></td></tr></tbody></table></div>
            <div className="budget-progress"><span style={{width:`${indicatorData.budgetHT?Math.max(0,Math.min(100,group.total/indicatorData.budgetHT*100)):0}%`}}/></div>
          </section>)}</div> : <div className="budget-indicator-empty">Aucun portefeuille CDM à afficher.</div>}
        </article>
        <article className="budget-indicator-panel"><div className="budget-panel-heading"><div><span className="eyebrow">QUALITÉ DES DONNÉES</span><h3>Complétude budgétaire</h3></div><ShieldCheck size={19}/></div>
          <div className="budget-coverage-ring" style={{'--coverage':`${indicatorData.selected.length?Math.round(indicatorData.currentBudgeted.length/indicatorData.selected.length*100):0}%`}}><div><strong>{indicatorData.selected.length?Math.round(indicatorData.currentBudgeted.length/indicatorData.selected.length*100):0}%</strong><span>couverture</span></div></div>
          <div className="budget-coverage-legend"><span><i className="good"/> Budgets renseignés <b>{indicatorData.currentBudgeted.length}</b></span><span><i className="missing"/> À compléter <b>{indicatorData.selected.length-indicatorData.currentBudgeted.length}</b></span></div>
        </article>
        <article className="budget-indicator-panel budget-alert-panel"><div className="budget-panel-heading"><div><span className="eyebrow">POINTS DE VIGILANCE</span><h3>Alertes budgétaires</h3></div><AlertTriangle size={19}/></div>
          <div className="budget-alert-line"><span>Budgets manquants</span><strong>{indicatorData.selected.length-indicatorData.currentBudgeted.length}</strong></div>
          <div className="budget-alert-line"><span>Budgets à 0 € ou incohérents</span><strong>{indicatorData.selected.filter(({budget})=>budget&&(!Number(budget.annual_total_ht)||(budget.annual_total_ttc!=null&&Number(budget.annual_total_ttc)<Number(budget.annual_total_ht)))).length}</strong></div>
          <div className="budget-alert-line"><span>Dossiers du périmètre</span><strong>{indicatorData.selected.length}</strong></div>
          <p>Les budgets nuls ou incomplets sont signalés pour contrôle. Les montants annuels sont comparés aux montants TTC disponibles.</p>
        </article>
        <article className="budget-indicator-panel budget-quarter-panel"><div className="budget-panel-heading"><div><span className="eyebrow">RYTHME BUDGÉTAIRE</span><h3>Équivalent mensuel et trimestriel</h3></div><CalendarDays size={19}/></div>
          <div className="budget-period-values"><div><span>Équivalent mensuel HT</span><strong>{euro(indicatorData.budgetHT/12)}</strong></div><div><span>Équivalent trimestriel HT</span><strong>{euro(indicatorData.budgetHT/4)}</strong></div></div>
          <p>Répartition théorique du budget annuel sur 12 mois. Elle ne constitue pas un échéancier de facturation réel.</p>
        </article>
      </div>
      <article className="budget-indicator-panel budget-ranking-panel"><div className="budget-panel-heading"><div><span className="eyebrow">RÈGLE DE CONSOLIDATION</span><h3>Lecture des portefeuilles</h3></div><ShieldCheck size={19}/></div><p className="budget-hierarchy-note">Le budget d’un CDM correspond à la somme des budgets des dossiers qui lui sont affectés dans Novacab. À l’intérieur de chaque portefeuille, les montants sont ventilés selon le collaborateur principal du dossier. Un dossier sans CDM ou sans collaborateur reste visible dans la ligne « Non attribué » : il n’est pas réaffecté artificiellement.</p></article>
      </>}
    </section>}

    {activeTab === 'tableau' && <>
    <section className="budget-kpi-grid" aria-label="Synthèse du portefeuille">
      <button type="button" className="budget-kpi budget-kpi-action" onClick={()=>{setScope('all');setQuery('');setCdm('');setBilling('');setService('');setExpanded('');}} aria-label="Afficher les dossiers dans le budget"><span>Dossiers dans le budget</span><strong>{clients.length}</strong><small>Hors dossiers inactifs, transférés et archivés · Voir les dossiers</small></button>
      <button type="button" className="budget-kpi budget-kpi-warning budget-kpi-action" onClick={()=>{setScope('suspended');setQuery('');setCdm('');setBilling('');setService('');setExpanded('');}} aria-label="Afficher les budgets suspendus"><span>Budget suspendu</span><strong>{suspendedComparison.length}</strong><small>Dossiers actifs avec suspension des honoraires · Voir les dossiers</small></button>
      <button type="button" className="budget-kpi budget-kpi-warning budget-kpi-action" onClick={()=>{setScope('missing');setQuery('');setCdm('');setBilling('');setService('');setExpanded('');}} aria-label="Afficher les dossiers sans budget"><span>Dossier sans budget</span><strong>{missingCount}</strong><small><CircleAlert size={13}/> Saisie budgétaire à effectuer · Voir les dossiers</small></button>
      <article className="budget-kpi budget-kpi-total"><span>Budget annuel global HT</span><strong>{euro(totalHT)}</strong><small>Soit {euro(totalTTC)} TTC</small></article>
    </section>

    <BudgetDataPanel workspace={workspace} excludedClientIds={excludedClientIds} onRowsChange={setBudgetRows} />

    <section className="panel budget-comparison-panel">
      <div className="budget-table-heading">
        <div><div className="eyebrow">DÉTAIL PAR DOSSIER</div><h2>Comparatif des budgets clients</h2><p>Une ligne par client. Ouvrez un dossier pour consulter le détail des prestations.</p></div>
        <div className="budget-result-pill">{filtered.length} / {comparison.length} dossier{comparison.length > 1 ? 's' : ''}</div>
      </div>
      <div className="budget-table-tools">
        <label className="search-box"><Search size={17}/><input aria-label="Rechercher un client" placeholder="Rechercher un client, SIREN ou CDM…" value={query} onChange={e => setQuery(e.target.value)}/></label>
        <div className="budget-filter-tabs" role="group" aria-label="Filtrer les budgets">
          <button className={scope === 'all' ? 'selected' : ''} onClick={() => setScope('all')}>Tous ({clients.length})</button>
          <button className={scope === 'matched' ? 'selected' : ''} onClick={() => setScope('matched')}>Renseignés ({matchedCount})</button>
          <button className={scope === 'missing' ? 'selected' : ''} onClick={() => setScope('missing')}>À compléter ({missingCount})</button>
        </div>
      </div>
      <div className="budget-advanced-filters">
        <span><SlidersHorizontal size={14}/> Filtres</span>
        <select aria-label="Filtrer par CDM" value={cdm} onChange={e=>setCdm(e.target.value)}><option value="">Tous les CDM</option>{cdmOptions.map(value=><option key={value} value={value}>{value}</option>)}</select>
        <select aria-label="Filtrer par mode de facturation" value={billing} onChange={e=>setBilling(e.target.value)}><option value="">Tous les modes de facturation</option>{billingOptions.map(value=><option key={value} value={value}>{value}</option>)}</select>
        <select aria-label="Filtrer par prestation" value={service} onChange={e=>setService(e.target.value)}><option value="">Toutes les prestations</option><option value="paie">Paie</option><option value="compta">Comptabilité</option><option value="bilan">Bilan / AG</option><option value="box">BOX</option></select>
        {(cdm || billing || service || query || scope !== 'all') && <button type="button" className="budget-reset-filters" onClick={()=>{setQuery('');setScope('all');setCdm('');setBilling('');setService('');}}>Réinitialiser</button>}
      </div>
      {loading ? <div className="empty-state"><RefreshCw className="spin" size={23}/><strong>Chargement du portefeuille…</strong></div> : filtered.length ? <div className="table-wrap budget-table-wrap"><table className="budget-detail-table budget-compact-table">
        <thead><tr><th className="budget-expand-col"></th><th>CLIENT NOVACAB</th><th>CDM</th><th>COLLABORATEUR</th><th>MODE DE FACTURATION</th><th className="numeric">BUDGET ANNUEL HT</th><th>RAPPROCHEMENT</th></tr></thead>
        <tbody>{filtered.map(({ client, budget }) => <React.Fragment key={client.id}>
          <tr className={`budget-main-row ${!budget ? 'budget-row-missing' : ''} ${expanded === String(client.id) ? 'is-expanded' : ''}`} onClick={()=>setExpanded(expanded === String(client.id) ? '' : String(client.id))}>
            <td className="budget-expand-col">{expanded === String(client.id) ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}</td>
            <td className="budget-client-cell"><strong>{client.nom || 'Client sans nom'}</strong><small>{client.siren ? `SIREN ${client.siren}` : 'SIREN non renseigné'} · {isArchivedNovacabClient(client) ? 'Archivé' : isActiveNovacabClient(client) ? (isBudgetSuspended(client) ? 'Actif · Budget suspendu' : 'Actif') : novacabClientStatusLabel(client.statutDossier)}</small></td>
            <td>{cdmOf(client)}</td><td>{collaboratorOf(client)}</td><td>{budget?.billing_mode || '—'}</td><td className="numeric budget-total-cell">{euro(budget?.annual_total_ht)}</td>
            <td><span className={`budget-match-tag ${budget ? 'matched' : 'missing'}`}>{isBudgetSuspended(client) ? 'Budget suspendu' : budget ? 'Budget renseigné' : 'Sans budget'}</span></td>
          </tr>
          {expanded === String(client.id) && <tr className="budget-expanded-row"><td colSpan="7"><div className="budget-expanded-content">
            <div className="budget-expanded-head"><div><strong>{client.nom || 'Client sans nom'}</strong><span>{budget ? `Budget 2026 · ${budget.dossier_status || 'Statut non précisé'}` : 'Aucun budget créé pour ce dossier'}</span></div><span className={`budget-match-tag ${budget ? 'matched' : 'missing'}`}>{budget ? 'Budget disponible' : 'Budget non renseigné'}</span></div>
            {canEditBudgets && <div style={{marginTop:10}}><button type="button" className="secondary-button" onClick={()=>setServiceManagerClientId(serviceManagerClientId===String(client.id)?'':String(client.id))}><CalendarDays size={14}/>{serviceManagerClientId===String(client.id)?'Masquer les prestations versionnées':'Gérer les prestations et tarifs versionnés'}</button></div>}
            {serviceManagerClientId===String(client.id) && <BudgetServicesManager client={client} portfolioId={workspace?.member?.portefeuilleId} canManage={canEditBudgets} onClose={()=>setServiceManagerClientId('')}/> }
            {budget ? <div className="budget-detail-groups">
              {budget.budget_source === 'versioned_services' ? <><section><h4>Prestations versionnées — exercice {budget.budget_year}</h4><div className="budget-detail-grid">{detail(budget,'Comptabilité HT / an',null,euro(budget.service_breakdown?.comptabilite))}{detail(budget,'BOX HT / an',null,euro(budget.service_breakdown?.box))}{detail(budget,'Paie HT / an',null,euro(budget.service_breakdown?.paie))}{detail(budget,'Bilan HT / an',null,euro(budget.service_breakdown?.bilan))}{detail(budget,'AG / AGO HT / an',null,euro(budget.service_breakdown?.ag_ago))}{detail(budget,'Total annuel HT',null,euro(budget.annual_total_ht))}{detail(budget,'Total annuel TTC estimé',null,euro(budget.annual_total_ttc),`TVA appliquée : ${budget.vat_billing_rate} %`)}</div></section><p className="budget-hierarchy-note">Montants calculés à partir des prestations réellement actives sur l’exercice, au prorata des dates d’effet. La paie est calculée selon le nombre mensuel de bulletins × le prix unitaire HT. Bilan et AG/AGO restent indépendants. L’ancien budget importé n’est pas additionné afin d’éviter tout doublon.</p></> : <>
              <section><h4>Facturation</h4><div className="budget-detail-grid">{detail(budget,'Périodicité de facturation','billing_mode',budget?.billing_mode || 'Non renseignée','Mensuel : 12/an · Annuel : 1/an. Prix annuel conservé.')}</div></section>
              <section><h4>Comptabilité — montants mensuels</h4><div className="budget-detail-grid">{detail(budget,'Comptabilité HT / mois','accounting_ht',euro(budget?.accounting_ht))}{detail(budget,'Total comptabilité avec AGO inclus HT / mois','total_accounting_monthly_ht',euro(monthlyBudgetDisplayValue(budget,'total_accounting_monthly_ht')))}{detail(budget,'BOX HT','box_ht',euro(budget?.box_ht))}</div></section>
              <section><h4>Paie — montants mensuels et annuels</h4><div className="budget-detail-grid">{detail(budget,'Nombre de paies','payroll_count',qty(budget?.payroll_count))}{detail(budget,'Prix unitaire HT','unit_price_ht',euro(budget?.unit_price_ht))}{detail(budget,'Paie HT / mois','payroll_ht',euro(budget?.payroll_ht))}{detail(budget,'Paie HT / an','annual_payroll_ht',euro(budget?.annual_payroll_ht))}</div></section>
              <section><h4>Bilan, AG & BOX</h4><div className="budget-detail-grid">{detail(budget,'Bilan + AG HT / an','bilan_ag_ht',euro(budget?.bilan_ag_ht))}{detail(budget,'Bilan + AG HT / mois','bilan_ag_monthly_ht',euro(budget?.bilan_ag_monthly_ht))}{detail(budget,'Nombre de factures',null,qty(budget?.invoice_count))}</div></section>
              <section className="budget-detail-total"><h4>Récapitulatif annuel</h4><div className="budget-detail-grid">{detail(budget,'Total paie + comptabilité HT / mois','total_monthly_ht',euro(monthlyBudgetDisplayValue(budget,'total_monthly_ht')))}{detail(budget,'Total annuel HT','annual_total_ht',euro(budget?.annual_total_ht))}{detail(budget,'BUDGET ANNUEL TTC','annual_total_ttc',euro(budget?.annual_total_ttc))}{detail(budget,'Taux de TVA facturé (%)','vat_billing_rate',budget?.vat_billing_rate == null ? '20 % par défaut — à confirmer' : `${budget.vat_billing_rate} %`)}</div></section>
              </>}
              {budget.budget_source !== 'versioned_services' && isEmptyBudget(budget) && canEditBudgets && <div className="budget-cancel-create"><button type="button" className="secondary-button" onClick={()=>cancelBudgetCreation(budget)} disabled={savingField===`delete:${budget.id}`}><Trash2 size={14}/>{savingField===`delete:${budget.id}`?'Annulation…':'Annuler la création du budget'}</button><small>Disponible tant qu’aucun montant n’a été saisi.</small></div>}
            </div> : <div className="budget-no-detail"><p>Ce dossier est prêt à recevoir son budget. À renseigner : créez-le ici, puis saisissez les prestations et leurs montants dans Novacab Process.</p>{canEditBudgets && <button type="button" className="primary-button" onClick={()=>createBudget(client)} disabled={savingField===`new:${client.id}`}><Plus size={14}/>{savingField===`new:${client.id}`?'Création…':'Créer le budget du dossier'}</button>}</div>}
            {editError && <p className="budget-edit-error" role="alert">{editError}</p>}
          </div></td></tr>}
        </React.Fragment>)}</tbody>
      </table></div> : <div className="empty-state"><Building2 size={24}/><strong>Aucun client trouvé</strong><span>Modifiez votre recherche ou vos filtres.</span></div>}
      <div className="budget-table-footnote">Les montants sont saisis et modifiés directement dans Novacab Process. Les champs non renseignés restent distincts d’un montant égal à 0 €.</div>
    </section>

    <section className="panel budget-comparison-panel inactive-budget-panel">
      <div className="budget-table-heading">
        <div><div className="eyebrow">PORTEFEUILLE À PART</div><h2>Budgets des dossiers inactifs</h2><p>Ces dossiers restent consultables dans Novacab, mais ne sont pas intégrés aux indicateurs ni aux totaux du budget actif.</p></div>
        <button type="button" className="secondary-button" onClick={()=>setShowInactiveBudgets(v=>!v)}>{showInactiveBudgets?'Masquer':'Afficher'} ({inactiveComparison.length})</button>
      </div>
      {showInactiveBudgets && (inactiveComparison.length ? <div className="table-wrap budget-table-wrap"><table className="budget-detail-table budget-compact-table"><thead><tr><th>CLIENT NOVACAB</th><th>CDM</th><th>COLLABORATEUR</th><th>FACTURATION</th><th className="numeric">BUDGET ANNUEL HT</th><th>ÉTAT</th></tr></thead><tbody>{inactiveComparison.map(({client,budget})=><tr key={client.id}><td className="budget-client-cell"><strong>{client.nom||'Client sans nom'}</strong><small>{client.siren?`SIREN ${client.siren}`:'SIREN non renseigné'}</small></td><td>{cdmOf(client)}</td><td>{collaboratorOf(client)}</td><td>{budget?.billing_mode||'—'}</td><td className="numeric">{euro(budget?.annual_total_ht)}</td><td><span className="budget-match-tag missing">Inactif · hors total</span></td></tr>)}</tbody></table></div> : <div className="empty-state"><Building2 size={22}/><strong>Aucun dossier inactif</strong></div>)}
    </section>
    </>}
  </div>;
}
