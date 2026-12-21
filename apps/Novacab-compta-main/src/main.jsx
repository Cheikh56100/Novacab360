import React, { useEffect, useMemo, useRef, useState } from 'react';
import { filterOperationalNovacabClients } from './clientStatus';
import { createRoot } from 'react-dom/client';
import {
  Activity, AlertTriangle, RefreshCw, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpenCheck, Archive,
  BriefcaseBusiness, CalendarDays, Calculator, CheckCircle2, ChevronDown, ChevronRight,
  ClipboardCheck, Clock3, FileArchive, FileChartColumn, FileText, FolderOpen, House,
  Landmark, LayoutDashboard, LogOut, Search, Settings2, ShieldCheck,
  Users, Wallet, X, Scale, Truck, Zap, ReceiptText, ChartNoAxesCombined, PanelLeftClose, UserRound, LockKeyhole, SlidersHorizontal, Monitor, Info,
  CalendarRange, History, FileCheck2, Download, ShieldAlert, UserRoundCog, BookOpen, Folder, Save, Pencil, LoaderCircle, Plus, Trash2, ListChecks, KeyRound, Lock, Unlock, Eye, EyeOff, Copy, LifeBuoy
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from './supabase';
import MissionsPage from './MissionsPage';
import SocialHubPage from './SocialHubPage';
import LegalHubPage from './LegalHubPage';
import TimePage from './TimePage';
import SuiviDossiersAlertesPage from './suivi/SuiviDossiersAlertesPage';
import NotificationsPopover from './NotificationsPopover';
import PopsCenter from './PopsCenter';
import { ClientFollowTab } from './FollowPage';
import RevisionPage from './revision/RevisionPage';
import { loadNovacabReferenceData } from './novacabBridge';
import { filterDossiersForMember, canSwitchDossierMode, isMarked } from './dossierAccess';
import AdministrationHubPage from './administration/AdministrationHubPage';
import DocumentaryChecklistPage from './documentary/DocumentaryChecklistPage';
import ClientProfilePage from './clients/ClientProfilePage';
import ClientCreationPage from './clients/ClientCreationPage';
import { downloadClientPortfolioXlsx } from './clients/clientPortfolioExport';
import { filterClientsByAccountingSoftware, summarizeAccountingSoftware, UNREPORTED_ACCOUNTING_SOFTWARE, UNREPORTED_ACCOUNTING_SOFTWARE_LABEL } from './clients/accountingSoftware';
import { completeness } from './clients/clientProfile';
import SuiviBilansPage from './bilans/SuiviBilansPage';
import StrategicDashboard from './strategic/StrategicDashboard';
import TakeoverPage from './takeover/TakeoverPage';
import TransitionPage from './transitions/TransitionPage';
import FinMissionPage from './closure/FinMissionPage';
import { computeDistribution } from './portfolioDistribution';
import { VAT_MONTHS, VAT_QUARTER_END_MONTHS, vatIsoDate, vatDueDate, vatDeclarationExercise, vatDeclarationMonth, vatYearScopedLegacyStatus, vatLocalDateKey, vatCancellationPatch } from './tax/vatCalendar';
import FiscalTaxTables from './tax/FiscalTaxTables';
import { readFiscalTracking, updateFiscalModuleState } from './tax/fiscalTracking';
import { buildVatCollaboratorOptions, filterVatRowsByCollaborator } from './vatCollaboratorFilter';
import { resolveSuiviAnnuelRoute, readSuiviAnnuelTab, writeSuiviAnnuelTab, SUIVI_ANNUEL_LABEL } from './suiviAnnuelRoutes';
import './suivi-annuel.css';
import { fetchSharedTasks, saveSharedTask, updateSharedTaskStatus, archiveSharedTask } from './sharedTasksRepository';
import '../../../packages/ui/src/novacab-app/base.css';
import '../../../packages/ui/src/novacab-app/tokens.css';
import './visual-dark-fixes.css';
import '../../../packages/ui/src/novacab-app/design-system.css';
import '../../../packages/ui/src/novacab-app/brand.css';
import '../../../packages/ui/src/novacab-app/layout.css';
import './compta-final-overrides.css';

const NAV = [
  { id:'home', label:'Mon espace', icon:House, group:'ESPACE' },
  { id:'portfolio', label:'Clients Novacab', icon:Users },
  { id:'client-creation', label:'Prospects & création de clients', icon:Users },
  { id:'planning', label:'Planning & Échéances', icon:CalendarDays, group:'PRODUCTION COMPTABLE' },
  { id:'review', label:'Révision comptable', icon:ClipboardCheck },
  { id:'suivi-annuel', label:SUIVI_ANNUEL_LABEL, icon:ReceiptText },
  { id:'social', label:'Social', icon:BriefcaseBusiness },
  { id:'legal', label:'Juridique', icon:Scale },
  { id:'time', label:'Temps & Activité', icon:Clock3 },
  { id:'follow', label:'Suivi des dossiers et alertes', icon:ShieldAlert },
  { id:'process-admin-hub', label:'Outils administratifs', icon:FolderOpen, group:'PASSERELLES MÉTIERS' },
  { id:'process-documentary', label:'Contrôle qualité', icon:ClipboardCheck },
  { id:'process-lifecycle', label:'Cycle de vie des dossiers', icon:FolderOpen },
];
// Anciennes entrées de menu supprimées : redirigées vers l'espace qui reprend leur usage.
// Aucune table Supabase n'est supprimée ; seules les interfaces disparaissent.
const LEGACY_ROUTES = { 'process-age-ago':'legal', 'age-ago':'legal', 'suivi-ago':'legal', entry:'planning', documents:'process-documentary', alerts:'follow', 'process-takeover':'process-lifecycle', 'process-closure':'process-lifecycle' };
const PAGE_INFO = {
  planning:['Planning & Échéances','Organisez les travaux et suivez les échéances de vos dossiers.'],
  'suivi-annuel':[SUIVI_ANNUEL_LABEL,'Retrouvez dans un même espace les budgets clients, les dépôts de bilans et le suivi fiscal annuel.'],
  social:['Social','Suivez les missions sociales : qui est responsable, pour quand, où en est la mission et si elle a été contrôlée.'],
  legal:['Juridique','Suivez les formalités et dossiers juridiques, leurs échéances et leur validation.'],
  time:['Temps & Activité','Mesurez le temps consacré aux missions et aux dossiers.'],
};

function initials(value='') { return value.split(/[\s.@_-]+/).filter(Boolean).slice(0,2).map(x=>x[0]?.toUpperCase()).join('') || 'NC'; }
function formatDate(value){if(!value)return '—';const d=new Date(`${String(value).slice(0,10)}T12:00:00`);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('fr-FR').format(d)}
function nextClosingDate(value, now=new Date()){
  if(!value)return null;const match=String(value).slice(0,10).match(/^\d{4}-(\d{2})-(\d{2})$/);if(!match)return null;
  const month=Number(match[1])-1,day=Number(match[2]);let year=now.getFullYear();let candidate=new Date(year,month,day,12);
  if(candidate<new Date(now.getFullYear(),now.getMonth(),now.getDate(),0))candidate=new Date(year+1,month,day,12);
  return candidate;
}
function statusLabel(value='actif'){const v=String(value||'actif').trim().toLowerCase();return ({actif:'Actif',active:'Actif',inactif:'Inactif',suspendu:'Suspendu',en_transfert:'En transfert',transfert:'En transfert',en_cours:'En cours',a_traiter:'À traiter'})[v]||v.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())}
function App() {
  const [session,setSession] = useState(null);
  const [authReady,setAuthReady] = useState(!isSupabaseConfigured);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [authError,setAuthError] = useState('');
  const [busy,setBusy] = useState(false);
  const [authMode,setAuthMode]=useState('login');
  const [signupName,setSignupName]=useState('');
  const [signupEmail,setSignupEmail]=useState('');
  const [signupPassword,setSignupPassword]=useState('');
  const [signupConfirm,setSignupConfirm]=useState('');
  const [authNotice,setAuthNotice]=useState('');
  // Novacab Compta utilise exclusivement le mode clair.
  const theme = 'light';
  const setTheme = () => {}; // Conservé pour compatibilité avec les composants de préférences.
  const [suiviAnnuelTab,setSuiviAnnuelTabState] = useState(()=>{const route=decodeURIComponent(window.location.hash.replace(/^#\/?/,''));return resolveSuiviAnnuelRoute(route,readSuiviAnnuelTab()).tab||readSuiviAnnuelTab()});
  const [active,setActiveRaw] = useState(()=>{const route=decodeURIComponent(window.location.hash.replace(/^#\/?/,''));return resolveSuiviAnnuelRoute(route,readSuiviAnnuelTab()).page});
  const setSuiviAnnuelTab = tab => setSuiviAnnuelTabState(tab);
  useEffect(()=>{writeSuiviAnnuelTab(suiviAnnuelTab)},[suiviAnnuelTab]);
  const [profileOpen,setProfileOpen]=useState(false);
  const [navExpanded,setNavExpanded]=useState(false);
  const profileMenuRef = useRef(null);
  const [profileSection,setProfileSection]=useState('profile');
  const [globalSearch,setGlobalSearch]=useState('');
  const setActive = id => { const resolved=resolveSuiviAnnuelRoute(id,suiviAnnuelTab); const next=LEGACY_ROUTES[resolved.page] || resolved.page; if(resolved.tab)setSuiviAnnuelTab(resolved.tab); if(id==='process-documentary') { setPermanentDocsOnly(false); setPermanentDocsClientId(''); } if(next!==active)window.history.pushState({route:next,tab:resolved.tab||undefined},'',`${window.location.pathname}${window.location.search}#/${encodeURIComponent(next)}`);setActiveRaw(next);setProfileOpen(false); };
  useEffect(()=>{const onPop=()=>{const route=decodeURIComponent(window.location.hash.replace(/^#\/?/,''));const resolved=resolveSuiviAnnuelRoute(route,suiviAnnuelTab);if(resolved.tab)setSuiviAnnuelTab(resolved.tab);setActiveRaw(resolved.page||'home');setProfileOpen(false)};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[suiviAnnuelTab]);
  // Ferme le menu du profil/paramètres au clic extérieur, comme le centre de notifications.
  useEffect(()=>{
    if(!profileOpen) return undefined;
    const handlePointerDown = event => { if(!profileMenuRef.current?.contains(event.target)) setProfileOpen(false); };
    const handleKeyDown = event => { if(event.key==='Escape') setProfileOpen(false); };
    document.addEventListener('pointerdown',handlePointerDown);
    document.addEventListener('keydown',handleKeyDown);
    return ()=>{document.removeEventListener('pointerdown',handlePointerDown);document.removeEventListener('keydown',handleKeyDown)};
  },[profileOpen]);
  const [member,setMember] = useState(null);
  const [allClients,setAllClients] = useState([]);
  const [dossierMode,setDossierMode] = useState(()=>{try{return localStorage.getItem('novacab-compta-dossier-mode')==='mes_dossiers'?'mes_dossiers':'direction'}catch{return 'direction'}});
  const clients = useMemo(()=>filterDossiersForMember(allClients,member,dossierMode),[allClients,member,dossierMode]);
  useEffect(()=>{ window.NovacabShell?.setClients('compta',clients.map(c=>({id:c.id,nom:c.nom||c.name||c.raison_sociale,siren:c.siren}))); },[clients]);
  const operationalClients = useMemo(()=>filterOperationalNovacabClients(clients),[clients]);
  useEffect(()=>{const id=new URLSearchParams(window.location.search).get('client_id');const route=decodeURIComponent(window.location.hash.replace(/^#\/?/,''));if(id&&(!route||route==='client-detail')&&clients.length){const found=clients.find(c=>String(c.id)===String(id));if(found){setSelectedClient(found);setActiveRaw('client-detail')}}},[clients]);
  const [teamMembers,setTeamMembers] = useState([]);
  const [loadingData,setLoadingData] = useState(false);
  const [dataError,setDataError] = useState('');
  const [search,setSearch] = useState('');
  const [statusFilter,setStatusFilter] = useState('actif');
  const [selectedClient,setSelectedClient] = useState(null);
  const [showProfile,setShowProfile] = useState(false);
  const [processWorkspace,setProcessWorkspace] = useState(null);
  const [processWorkspaceLoading,setProcessWorkspaceLoading] = useState(false);
  const [processWorkspaceError,setProcessWorkspaceError] = useState('');
  const scopedProcessWorkspace = useMemo(()=>processWorkspace?({...processWorkspace,clients:filterDossiersForMember(processWorkspace.clients||[],processWorkspace.member||member,dossierMode)}):processWorkspace,[processWorkspace,member,dossierMode]);
  const [productionRevision,setProductionRevision] = useState(0);
  const [permanentDocsOnly,setPermanentDocsOnly] = useState(false);
  const [permanentDocsClientId,setPermanentDocsClientId] = useState('');
  const openPermanentDocs = clientId => { setPermanentDocsOnly(true); setPermanentDocsClientId(String(clientId||'')); window.history.pushState({route:'process-documentary'},'',`${window.location.pathname}${window.location.search}#/process-documentary`); setActiveRaw('process-documentary'); };

  useEffect(()=>{document.documentElement.dataset.theme='light';try{localStorage.removeItem('novacab-compta-theme')}catch{}},[]);
  useEffect(()=>{try{localStorage.setItem('novacab-compta-dossier-mode',dossierMode)}catch{}},[dossierMode]);
  useEffect(()=>{if(selectedClient&&!clients.some(client=>String(client.id)===String(selectedClient.id))){setSelectedClient(null);if(active==='client-detail')setActive('portfolio')}},[clients,selectedClient,dossierMode]);
  useEffect(()=>{if(!selectedClient)return;const fresh=clients.find(client=>String(client.id)===String(selectedClient.id));if(fresh&&fresh!==selectedClient)setSelectedClient(fresh)},[clients,selectedClient]);
  useEffect(()=>{
    if(!supabase) return;
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setAuthReady(true)}).catch(()=>setAuthReady(true));
    const {data:listener}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
    return ()=>listener.subscription.unsubscribe();
  },[]);
  useEffect(()=>{
    if(!session?.user?.id || !supabase){setMember(null);setAllClients([]);return}
    let cancelled=false;
    async function load(){
      setLoadingData(true);setDataError('');
      try{
        const {data:team,error:teamError}=await supabase.from('team').select('id,nom,email,role,roles,statut,portefeuille_id,auth_user_id,cabinet_nom').eq('auth_user_id',session.user.id).limit(1).maybeSingle();
        if(teamError) throw new Error(`Lecture du profil Novacab impossible : ${teamError.message}`);
        const clientRows=[];
        for(let from=0;;from+=500){
          const {data:page,error:clientError}=await supabase.from('clients').select('id,portefeuille_id,sync_version,raw_data:data,nom:data->>nom,raison_sociale:data->>raisonSociale,siren:data->>siren,siret:data->>siret,logiciel:data->>logiciel,date_cloture:data->>dateCloture,statut_dossier:data->>statutDossier,archive_dossier:data->archiveDossier,corbeille_dossier:data->corbeilleDossier,collaborateur_id:data->>collaborateur_id,collab:data->>collab,expert_id:data->>expert_id,expert:data->>expert,directeurMission_id:data->>directeurMission_id,directeurMission:data->>directeurMission,chefMission_id:data->>chefMission_id,chefMission:data->>chefMission,collaborateurAssistant_id:data->>collaborateurAssistant_id,collaborateurAssistant:data->>collaborateurAssistant,responsable_id:data->>responsable_id,responsable_id_camel:data->>responsableId').order('id',{ascending:true}).range(from,from+499);
          if(clientError) throw new Error(`Lecture du portefeuille impossible : ${clientError.message}`);
          clientRows.push(...(page||[]));
          if((page||[]).length<500)break;
        }
        const {data:teamRows}=await supabase.from('team').select('id,nom,email,role,roles,statut,auth_user_id').order('nom',{ascending:true});
        // Le lien SharePoint de référence est relationship.sharepoint_url dans le profil partagé.
        // Les anciennes clés de clients.data restent des replis de compatibilité.
        let profileByClient = new Map();
        if (team?.portefeuille_id) {
          const {data:clientProfiles,error:profilesError}=await supabase.from('pilotage_client_profiles')
            .select('client_id,relationship,legal,activity,leaders,contacts').eq('portefeuille_id',String(team.portefeuille_id));
          if (!profilesError) profileByClient = new Map((clientProfiles||[]).map(row=>[String(row.client_id),{relationship:row.relationship||{},legal:row.legal||{},activity:row.activity||{},leaders:row.leaders||[],contacts:row.contacts||[]}]));
          else console.warn('Lecture des liens SharePoint du profil client indisponible :',profilesError.message);
        }
        // Compléter systématiquement les profils manquants : certains portefeuilles historiques
        // ont un portefeuille_id absent/incohérent ou des profils répartis sur plusieurs scopes.
        const missingProfileIds=clientRows.map(row=>String(row.id)).filter(id=>!profileByClient.has(id));
        for(let offset=0;offset<missingProfileIds.length;offset+=100){
          const {data:profiles,error:profilesError}=await supabase.from('pilotage_client_profiles')
            .select('client_id,relationship,legal,activity,leaders,contacts').in('client_id',missingProfileIds.slice(offset,offset+100));
          if(!profilesError)for(const row of profiles||[])profileByClient.set(String(row.client_id),{relationship:row.relationship||{},legal:row.legal||{},activity:row.activity||{},leaders:row.leaders||[],contacts:row.contacts||[]});
          else console.warn('Lecture complémentaire des profils clients indisponible :',profilesError.message);
        }
        if(!cancelled){
          const activeTeam=(teamRows||[]).filter(t=>!t.statut||String(t.statut).trim().toLowerCase()==='actif')
            .map(t=>({...t,id:String(t.id),nom:String(t.nom||'').trim()}));
          const profile=team?{...team,id:String(team.id),nom:String(team.nom||'').trim()}:null;
          const accessible=clientRows;
          setTeamMembers(activeTeam);
          setMember(profile);
          setAllClients(accessible.map(c=>{
            const raw=c.raw_data&&typeof c.raw_data==='object'?c.raw_data:{};
            const profileData=profileByClient.get(String(c.id))||{};
            const relationship=profileData.relationship||{};
            const dataTracking=raw.fiscaliteSuivi&&typeof raw.fiscaliteSuivi==='object'?raw.fiscaliteSuivi:{};
            const profileTracking=profileData.legal?.fiscal_tracking&&typeof profileData.legal.fiscal_tracking==='object'?profileData.legal.fiscal_tracking:{};
            const fiscalTracking={...dataTracking,...profileTracking};
            for(const key of ['IS','IR','CFE','CVAE'])if(dataTracking[key]||profileTracking[key])fiscalTracking[key]={...(dataTracking[key]||{}),...(profileTracking[key]||{})};
            const sharepointUrl=String(relationship.sharepoint_url||raw.sharepointUrl||raw.sharepoint_url||raw.lienSharepoint||raw.lien_sharepoint||'').trim();
            const pickConfigured=(...values)=>values.find(value=>{
              if(value===null||value===undefined)return false;
              const text=String(value).trim();
              if(!text)return false;
              const normalized=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[—–-]/g,' ').replace(/\s+/g,' ').trim();
              return !['a renseigner','non renseigne','non renseignee','aucun',''].includes(normalized);
            })??'';
            return {...c,clientProfile:profileData,fiscal_tracking:fiscalTracking,raw_data:{...raw,sharepointUrl,fiscaliteSuivi:fiscalTracking,
              tvaRegime:pickConfigured(profileData.legal?.vat_regime,profileData.legal?.vatRegime,raw.tvaRegime,raw.vat_regime,raw.vatRegime,raw.vatRegimeLabel),
              tvaPeriodicite:pickConfigured(profileData.legal?.vat_periodicity,profileData.legal?.vatPeriodicity,raw.tvaPeriodicite,raw.vat_periodicity,raw.vatPeriodicity),
              tvaExig:pickConfigured(profileData.legal?.vat_due_day,profileData.legal?.vatDueDay,raw.tvaExig,raw.vat_due_day,raw.vatDueDay)},sharepointUrl,nom:String(c.nom||c.raison_sociale||'Dossier sans dénomination').trim(),logiciel:String(c.logiciel||'').trim(),date_cloture:String(c.date_cloture||'').trim(),isArchived:isMarked(c.archive_dossier)||['archive','archivé','archivee','archivée'].includes(String(c.statut_dossier||'').trim().toLowerCase())};
          }).sort((a,b)=>String(a.nom||a.raison_sociale||'').localeCompare(String(b.nom||b.raison_sociale||''),'fr',{sensitivity:'base',numeric:true})));
        }
      }catch(e){if(!cancelled)setDataError(e.message||'Chargement des données impossible.')}finally{if(!cancelled)setLoadingData(false)}
    }
    load();return()=>{cancelled=true};
  },[session?.user?.id,productionRevision]);

  useEffect(()=>{
    const portefeuilleId=member?.portefeuille_id;
    const userId=session?.user?.id;
    if(!userId || !portefeuilleId || !supabase)return undefined;

    let timer;
    const handleRefresh=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>setProductionRevision(value=>value+1),400);
    };

    const channel=supabase.channel(`novacab-compta-client-sync-${portefeuilleId}`)
      .on('postgres_changes',
        {event:'*',schema:'public',table:'pilotage_client_profiles',filter:`portefeuille_id=eq.${String(portefeuilleId)}`},
        handleRefresh)
      .on('postgres_changes',
        {event:'*',schema:'public',table:'clients',filter:`portefeuille_id=eq.${String(portefeuilleId)}`},
        handleRefresh)
      // DELETE ne peut pas être filtré par portefeuille dans Supabase Realtime.
      .on('postgres_changes',
        {event:'DELETE',schema:'public',table:'clients'},
        handleRefresh)
      .subscribe();

    return ()=>{
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  },[session?.user?.id,member?.portefeuille_id]);

  useEffect(()=>{if(active==='suivi-annuel'&&suiviAnnuelTab==='fiscalite')setProductionRevision(value=>value+1);},[active,suiviAnnuelTab]);

  useEffect(()=>{
    if(!session?.user?.id || !supabase){setProcessWorkspace(null);setProcessWorkspaceError('');return}
    let cancelled=false;
    setProcessWorkspaceLoading(true);setProcessWorkspaceError('');
    loadNovacabReferenceData(session.user.id)
      .then(data=>{if(!cancelled)setProcessWorkspace(data)})
      .catch(error=>{if(!cancelled)setProcessWorkspaceError(error?.message||'Chargement des passerelles métiers impossible.')})
      .finally(()=>{if(!cancelled)setProcessWorkspaceLoading(false)});
    return ()=>{cancelled=true};
  },[session?.user?.id]);
  const refreshProcessWorkspace=async()=>{
    if(!session?.user?.id)return null;
    const data=await loadNovacabReferenceData(session.user.id);
    setProcessWorkspace(data);
    setProcessWorkspaceError('');
    return data;
  };

  async function saveClientDataPatch(clientId,patch){
    if(!supabase) throw new Error('La connexion Supabase n’est pas configurée.');
    const current=clients.find(c=>String(c.id)===String(clientId));
    if(!current) throw new Error('Ce dossier n’est plus disponible dans votre portefeuille.');
    const profileScope=String(current.portefeuille_id||member?.portefeuille_id||'');
    if(!profileScope) throw new Error('Portefeuille du dossier introuvable : synchronisation sécurisée impossible.');
    const relationship={};
    if(Object.prototype.hasOwnProperty.call(patch,'sharepointUrl')) relationship.sharepoint_url=patch.sharepointUrl;
    const legal={};
    if(Object.prototype.hasOwnProperty.call(patch,'fiscaliteSuivi'))legal.fiscal_tracking=patch.fiscaliteSuivi;
    if(Object.prototype.hasOwnProperty.call(patch,'taxRegime'))legal.tax_regime=patch.taxRegime;
    if(Object.prototype.hasOwnProperty.call(patch,'taxImposition'))legal.tax_imposition=patch.taxImposition;
    if(Object.prototype.hasOwnProperty.call(patch,'taxCategory'))legal.tax_category=patch.taxCategory;
    if(Object.prototype.hasOwnProperty.call(patch,'tvaRegime'))legal.vat_regime=patch.tvaRegime;
    if(Object.prototype.hasOwnProperty.call(patch,'tvaPeriodicite'))legal.vat_periodicity=patch.tvaPeriodicite;
    if(Object.prototype.hasOwnProperty.call(patch,'tvaExig'))legal.vat_due_day=patch.tvaExig;
    if(Object.prototype.hasOwnProperty.call(patch,'regimeBilan'))legal.accounting_regime=patch.regimeBilan;
    const profilePatch={};
    if(Object.keys(relationship).length)profilePatch.relationship=relationship;
    if(Object.keys(legal).length)profilePatch.legal=legal;
    const {data:syncResult,error:syncError}=await supabase.rpc('novacab_sync_client_profile',{
      p_client_id:String(clientId),p_portefeuille_id:profileScope,
      p_expected_version:Number(current.sync_version ?? 1),p_client_data_patch:patch,
      p_profile_patch:profilePatch
    });
    if(syncError) throw new Error(syncError.code==='40001'?'Ce dossier a été modifié dans un autre espace depuis son chargement. Actualisez-le avant de réessayer.':`Enregistrement synchronisé impossible : ${syncError.message}`);
    const savedData=syncResult?.client_data||{...(current.raw_data||{}),...patch};
    const updatedClient={...current,raw_data:savedData,sync_version:Number(syncResult?.sync_version ?? current.sync_version ?? 1),statut_dossier:savedData.statutDossier??current.statut_dossier,isArchived:Boolean(savedData.archiveDossier??current.isArchived)};
    setAllClients(prev=>prev.map(c=>String(c.id)===String(clientId)?updatedClient:c));
    setSelectedClient(updatedClient);
    return updatedClient;
  }

  async function signIn(e){e.preventDefault();setAuthError('');setAuthNotice('');setBusy(true);if(!supabase){setAuthError('La connexion commune n’est pas configurée. Ajoutez les variables Supabase dans .env.local.');setBusy(false);return}try{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setAuthError(error.message==='Invalid login credentials'?'Identifiants incorrects.':error.message)}catch(e){setAuthError(e.message||'Connexion indisponible.')}finally{setBusy(false)}}
  async function requestPasswordReset(e){e.preventDefault();setAuthError('');setAuthNotice('');if(!supabase){setAuthError('Service de réinitialisation indisponible.');return}setBusy(true);try{const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/`});if(error)throw error;setAuthNotice('Si cette adresse correspond à un compte, un lien de réinitialisation lui sera envoyé.')}catch(e){setAuthError(e.message||'Envoi impossible.')}finally{setBusy(false)}}
  async function requestSignup(e){e.preventDefault();setAuthError('');setAuthNotice('');if(signupPassword!==signupConfirm){setAuthError('Les deux mots de passe ne correspondent pas.');return}if(signupPassword.length<8){setAuthError('Le mot de passe doit contenir au moins 8 caractères.');return}if(!supabase){setAuthError('Service d’inscription indisponible.');return}setBusy(true);try{const {data,error}=await supabase.auth.signUp({email:signupEmail,password:signupPassword,options:{data:{full_name:signupName.trim(),access_status:'pending',signup_source:'novacab_compta'}}});if(error)throw error;if(data?.session)await supabase.auth.signOut();setAuthNotice('Demande d’inscription enregistrée. Après vérification de votre adresse e-mail, un administrateur devra valider votre accès.');setAuthMode('login');setEmail(signupEmail)}catch(e){setAuthError(e.message||'Inscription impossible.')}finally{setBusy(false)}}
  async function signOut(){if(supabase)await supabase.auth.signOut();setSession(null);setMember(null);setAllClients([]);setTeamMembers([])}
  async function saveClientChanges(clientId,draft){
    if(!supabase) throw new Error('La connexion Supabase n’est pas configurée.');
    const current=clients.find(c=>String(c.id)===String(clientId));
    if(!current) throw new Error('Ce dossier n’est plus disponible dans votre portefeuille.');
    const data={...(current.raw_data&&typeof current.raw_data==='object'?current.raw_data:{})};
    data.nom=draft.nom.trim();data.sharepointUrl=(draft.sharepointUrl||'').trim();data.raisonSociale=draft.nom.trim();data.siren=draft.siren.trim();data.siret=draft.siret.trim();data.logiciel=draft.logiciel.trim();data.dateCloture=draft.date_cloture||'';data.statutDossier=draft.statut_dossier;data.formeJuridique=draft.formeJuridique||'';data.legalForm=draft.formeJuridique||'';data.capital=draft.capital||'';data.nafCode=draft.nafCode||'';data.activity=draft.activity||'';data.sector=draft.sector||'';data.taxRegime=draft.taxRegime||'';data.taxImposition=draft.taxImposition||'';data.taxCategory=draft.taxCategory||'Auto-détection';data.companyCreationDate=draft.companyCreationDate||'';data.firstFiscalYearType=draft.firstFiscalYearType||'court_31_12';data.firstFiscalYearEnd=draft.firstFiscalYearEnd||'';
    if(draft.chefMissionId!=='__keep__'){const selected=teamMembers.find(t=>String(t.id)===String(draft.chefMissionId));data.chefMission_id=selected?.id||null;data.chefMission=selected?.nom||'';}
    if(draft.collaborateurId!=='__keep__'){const selected=teamMembers.find(t=>String(t.id)===String(draft.collaborateurId));data.collaborateur_id=selected?.id||null;data.collab=selected?.nom||'';}
    const profileScope=String(current.portefeuille_id||member?.portefeuille_id||'');
    if(!profileScope) throw new Error('Portefeuille du dossier introuvable : synchronisation sécurisée impossible.');
    const clientDataPatch=Object.fromEntries(Object.entries(data).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify((current.raw_data||{})[key])));
    const {data:syncResult,error:syncError}=await supabase.rpc('novacab_sync_client_profile',{
      p_client_id:String(clientId),p_portefeuille_id:profileScope,
      p_expected_version:Number(current.sync_version ?? 1),p_client_data_patch:clientDataPatch,
      p_profile_patch:{
        relationship:{sharepoint_url:data.sharepointUrl},
        legal:{legal_form:data.formeJuridique,capital:data.capital,tax_regime:data.taxRegime,tax_imposition:data.taxImposition,tax_category:data.taxCategory},
        activity:{naf_code:data.nafCode,main_activity:data.activity,sector:data.sector}
      }
    });
    if(syncError) throw new Error(syncError.code==='40001'?'Ce dossier a été modifié dans un autre espace depuis son chargement. Actualisez-le avant de réessayer.':`Enregistrement synchronisé impossible : ${syncError.message}`);
    const savedData=syncResult?.client_data||data;
    const updatedClient={...current,raw_data:savedData,sync_version:Number(syncResult?.sync_version ?? current.sync_version ?? 1),nom:savedData.nom,raison_sociale:savedData.raisonSociale,siren:savedData.siren,siret:savedData.siret,logiciel:savedData.logiciel,date_cloture:savedData.dateCloture,statut_dossier:savedData.statutDossier,chefMission:savedData.chefMission,chefMission_id:savedData.chefMission_id,collab:savedData.collab,collaborateur_id:savedData.collaborateur_id,isArchived:current.isArchived};
    setAllClients(prev=>prev.map(c=>String(c.id)===String(clientId)?updatedClient:c));setSelectedClient(updatedClient);return updatedClient;
  }
  const userName=member?.nom || session?.user?.user_metadata?.full_name || session?.user?.email || 'Utilisateur Novacab';
  const roleLabel=member?.role || (member?.roles||[]).join(' · ') || 'Collaborateur';
  const filteredClients=useMemo(()=>clients.filter(c=>`${c.nom||''} ${c.raison_sociale||''} ${c.siren||''} ${c.siret||''} ${c.logiciel||''} ${c.chefMission||''} ${c.collab||''}`.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>String(a.nom||a.raison_sociale||'').localeCompare(String(b.nom||b.raison_sociale||''),'fr',{sensitivity:'base',numeric:true})),[clients,search]);
  const current= active==='client-detail'?{label:selectedClient?.nom||'Fiche client'}:(NAV.find(n=>n.id===active)||NAV[0]);
  const openClient=(client)=>{setSelectedClient(client);window.history.pushState({route:'client-detail',client_id:String(client.id)},'',`${window.location.pathname}?client_id=${encodeURIComponent(client.id)}#/client-detail`);setActiveRaw('client-detail')};

  if(!authReady)return <div className="boot-screen"><div className="brand-mark brand-logo"><img src="/novacab-mark.svg" alt="NOVACAB" /></div><span>Préparation de Novacab Compta…</span></div>;
  if(!session)return <div className="auth-screen auth-screen-branded"><section className="auth-brand-panel"><div className="auth-brand-lockup"><img src="/novacab-mark.svg" alt="NOVACAB"/><div><strong>NOVACAB</strong><small>TOUT VOTRE CABINET. UN SEUL PILOTE. ⭐</small></div></div><div className="auth-brand-copy"><span className="auth-kicker">ESPACE DE PRODUCTION</span><h1>Bienvenue sur <em>Novacab Compta</em></h1><p>Votre plateforme de gestion, de comptabilité et de pilotage du cabinet.</p><ul><li><Calculator size={18}/> Comptabilité & fiscalité</li><li><LayoutDashboard size={18}/> Gestion des processus</li><li><ChartNoAxesCombined size={18}/> Suivi de la performance</li><li><ShieldCheck size={18}/> Collaboration sécurisée</li></ul></div><div className="auth-brand-foot">NOVACAB · COMPTABILITÉ</div></section><section className="auth-form-side"><div className="auth-card auth-card-branded"><div className="auth-card-logo"><img src="/novacab-mark.svg" alt=""/><strong>NOVACAB</strong></div><div className="auth-mode-tabs"><button type="button" className={authMode==='login'?'active':''} onClick={()=>{setAuthMode('login');setAuthError('');setAuthNotice('')}}>Connexion</button><button type="button" className={authMode==='signup'?'active':''} onClick={()=>{setAuthMode('signup');setAuthError('');setAuthNotice('')}}>Inscription</button></div>{authMode==='login'?<><div className="auth-intro"><h2>{'Connexion'}</h2><p>Accédez à votre espace Novacab</p></div><form onSubmit={signIn} className="auth-form"><label>Identifiant (email)<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nom@cabinet.fr" required autoComplete="username"/></label><label>Mot de passe<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Votre mot de passe" required autoComplete="current-password"/></label><div className="auth-form-options"><label><input type="checkbox"/> Se souvenir de moi</label><button type="button" onClick={()=>setAuthMode('reset')}>Mot de passe oublié ?</button></div><button className="primary-button auth-submit" disabled={busy}>{busy?'Connexion…':'Se connecter'}<ArrowRight size={17}/></button></form></>:authMode==='signup'?<><div className="auth-intro"><h2>Créer une demande d’accès</h2><p>Votre compte sera activé après validation par un administrateur.</p></div><form onSubmit={requestSignup} className="auth-form"><label>Nom et prénom<input value={signupName} onChange={e=>setSignupName(e.target.value)} required autoComplete="name"/></label><label>Adresse e-mail professionnelle<input type="email" value={signupEmail} onChange={e=>setSignupEmail(e.target.value)} required autoComplete="email"/></label><label>Mot de passe<input type="password" value={signupPassword} onChange={e=>setSignupPassword(e.target.value)} required minLength={8} autoComplete="new-password"/></label><label>Confirmer le mot de passe<input type="password" value={signupConfirm} onChange={e=>setSignupConfirm(e.target.value)} required minLength={8} autoComplete="new-password"/></label><button className="primary-button auth-submit" disabled={busy}>{busy?'Envoi…':'Envoyer ma demande'}<ArrowRight size={17}/></button></form></>:<><div className="auth-intro"><h2>Mot de passe oublié</h2><p>Recevez un lien sécurisé pour réinitialiser votre mot de passe.</p></div><form onSubmit={requestPasswordReset} className="auth-form"><label>Adresse e-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label><button className="primary-button auth-submit" disabled={busy}>{busy?'Envoi…':'Envoyer le lien'}</button><button type="button" className="auth-back-link" onClick={()=>setAuthMode('login')}>Retour à la connexion</button></form></>}{authError&&<div className="error-message"><AlertTriangle size={15}/>{authError}</div>}{authNotice&&<div className="auth-notice"><CheckCircle2 size={15}/>{authNotice}</div>}<div className="auth-foot"><ShieldCheck size={14}/> Connexion sécurisée · Novacab Compta</div></div></section></div>;

  return <div className="app-shell">
    <aside className={`sidebar novacab-nav-rail ${navExpanded ? 'nav-expanded' : 'nav-collapsed'}`}>
      <button type="button" className="nav-rail-toggle" aria-label={navExpanded ? "Réduire la navigation" : "Ouvrir la navigation"} aria-expanded={navExpanded} onClick={()=>setNavExpanded(value=>!value)}><PanelLeftClose size={18}/></button>
      <div className="brand brand-clean"><img className="brand-n-mark" src="/novacab-mark.svg" alt=""/><div className="brand-wordmark"><strong>NOVACAB</strong><small>TOUT VOTRE CABINET. UN SEUL PILOTE. <span>⭐</span></small></div></div><div className="product-tag"><Calculator size={14}/><b>Comptabilité</b></div>
      <div className="workspace-switch"><div className="workspace-avatar"><Landmark size={15}/></div><div><strong>{member?.cabinet_nom||'Espace cabinet'}</strong><small>Production comptable</small></div><ChevronDown size={14}/></div>
      <div className="nav-label">MENU PRINCIPAL</div>
      <nav>{NAV.map((item,i)=><React.Fragment key={item.id}>{item.group&&item.id!=='home'&&<div className="nav-label nav-group-label">{item.group}</div>}<button className={`nav-item ${active===item.id?'selected':''}`} onClick={()=>{setActive(item.id);setNavExpanded(false);}}><item.icon size={17} strokeWidth={1.8}/><span>{item.label}</span>{item.badge&&<b className="nav-count">{item.badge}</b>}</button></React.Fragment>)}</nav>
      <div className="sidebar-bottom"><button className="nav-item settings-link" onClick={()=>{setActive('settings');setNavExpanded(false);}}><Settings2 size={17}/><span>Préférences</span></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><div className="breadcrumbs page-context" aria-label="Page actuelle"><strong>{current.label}</strong></div></div><div className="top-actions">{canSwitchDossierMode(member)&&<div className="dossier-mode-switch" role="group" aria-label="Périmètre des dossiers"><button type="button" className={dossierMode==='direction'?'selected':''} aria-pressed={dossierMode==='direction'} onClick={()=>setDossierMode('direction')}>Direction · cabinet</button><button type="button" className={dossierMode==='mes_dossiers'?'selected':''} aria-pressed={dossierMode==='mes_dossiers'} onClick={()=>setDossierMode('mes_dossiers')}>Mes dossiers</button></div>}<PopsCenter supabase={supabase} userId={session?.user?.id} /><NotificationsPopover supabase={supabase} userId={session?.user?.id} visibleClientIds={clients.map(client=>String(client.id))} /><button className="suite-icon-button" onClick={()=>setActive('planning')} title="Calendrier"><CalendarDays size={18}/></button><div className="profile-menu-wrap" ref={profileMenuRef}><button className="profile-trigger" onClick={()=>setProfileOpen(v=>!v)} aria-expanded={profileOpen}><span className="top-avatar">{initials(userName)}</span><span className="profile-trigger-copy"><strong>{userName}</strong><small>{roleLabel}</small></span><ChevronDown size={14}/></button>{profileOpen&&<div className="suite-profile-popover"><div className="suite-profile-head"><span className="top-avatar">{initials(userName)}</span><div><strong>{userName}</strong><small>Collaborateur · {member?.cabinet_nom||'Axe experts'}</small><em>En ligne</em></div></div>{[['Mon profil','profile',UserRound,'Informations personnelles'],['Sécurité','security',LockKeyhole,'Mot de passe, 2FA, sessions'],['Préférences','preferences',SlidersHorizontal,'Interface, notifications, langue'],['Notifications','notifications',Bell,'Gérer vos notifications'],['Sessions actives','sessions',Monitor,'Voir et gérer vos sessions'],['Aide & support','help',LifeBuoy,'Centre d’aide, contact'],['À propos','about',Info,'NOVACAB · Version 0.6.155']].map(([label,key,Icon,desc])=><button key={label} onClick={()=>{setProfileSection(key);setProfileOpen(false);setActive('settings')}}><Icon size={16}/><span>{label}</span><small>{desc}</small></button>)}<button className="suite-logout" onClick={signOut}><LogOut size={16}/>Déconnexion</button></div>}</div></div></header>
      <div className="content-wrap">
        {active==='home'?<HomePage userName={userName} member={member} clients={clients} loading={loadingData} error={dataError} onNavigate={setActive} onOpenClient={openClient}/>:active==='portfolio'?<PortfolioPage clients={filteredClients} allClients={clients} member={member} teamMembers={teamMembers} loading={loadingData} error={dataError} search={search} setSearch={setSearch} statusFilter={statusFilter} setStatusFilter={setStatusFilter} onOpenClient={openClient} onRefresh={()=>setProductionRevision(value=>value+1)}/>:active==='client-creation'?<ClientCreationPage userId={session?.user?.id} member={member} onRefreshWorkspace={()=>setProductionRevision(value=>value+1)} onOpenClient={()=>{setProductionRevision(value=>value+1);setActive('portfolio')}} onOpenPermanentDocs={openPermanentDocs}/>:active==='client-detail'&&selectedClient?<ClientProfilePage key={selectedClient.id} client={selectedClient} member={member} userId={session?.user?.id} onBack={()=>setActive('portfolio')} onClientUpdated={()=>setProductionRevision(value=>value+1)} onOpenDocumentary={()=>openPermanentDocs(selectedClient.id)} renderVault={()=> <ClientAccessVault client={selectedClient} member={member} session={session} teamMembers={teamMembers}/>}/>:active==='process-admin-hub'?(scopedProcessWorkspace?<AdministrationHubPage appMode="compta" workspace={scopedProcessWorkspace ? {...scopedProcessWorkspace, clients: filterOperationalNovacabClients(scopedProcessWorkspace.clients||[])} : scopedProcessWorkspace} session={session} onRefreshWorkspace={refreshProcessWorkspace}/>:<ProcessBridgeStatus loading={processWorkspaceLoading} error={processWorkspaceError}/>):active==='process-documentary'?(scopedProcessWorkspace?<DocumentaryChecklistPage workspace={scopedProcessWorkspace ? {...scopedProcessWorkspace, clients: filterOperationalNovacabClients(scopedProcessWorkspace.clients||[])} : scopedProcessWorkspace} session={session} initialClientId={permanentDocsClientId} permanentOnly={permanentDocsOnly}/>:<ProcessBridgeStatus loading={processWorkspaceLoading} error={processWorkspaceError}/>):active==='process-lifecycle'?(scopedProcessWorkspace?<LifecycleHub workspace={scopedProcessWorkspace ? {...scopedProcessWorkspace, clients: filterOperationalNovacabClients(scopedProcessWorkspace.clients||[])} : scopedProcessWorkspace} session={session} onRefreshWorkspace={async()=>{setProductionRevision(value=>value+1);await refreshProcessWorkspace();}}/>:<ProcessBridgeStatus loading={processWorkspaceLoading} error={processWorkspaceError}/>):active==='settings'?<SettingsPage section={profileSection} theme={theme} setTheme={setTheme} email={session.user.email} member={member} session={session}/>:active==='planning'?<PlanningPage clients={operationalClients} teamMembers={teamMembers} member={member} session={session}/>:active==='review'?<RevisionPage clients={operationalClients} teamMembers={teamMembers} member={member} session={session}/>:active==='suivi-annuel'?<SuiviAnnuelPage activeTab={suiviAnnuelTab} onTabChange={setSuiviAnnuelTab} onRefresh={refreshProcessWorkspace} processWorkspace={scopedProcessWorkspace ? {...scopedProcessWorkspace, clients: filterOperationalNovacabClients(scopedProcessWorkspace.clients||[])} : scopedProcessWorkspace} processWorkspaceLoading={processWorkspaceLoading} processWorkspaceError={processWorkspaceError} clients={operationalClients} member={member} session={session} teamMembers={teamMembers} userId={session?.user?.id} onSaveDataPatch={saveClientDataPatch} onOpenClient={openClient}/>:active==='social'?<SocialHubPage clients={operationalClients} teamMembers={teamMembers} member={member} session={session} onSaveClientDataPatch={saveClientDataPatch} onOpenClient={openClient}/>:active==='legal'?<LegalHubPage clients={operationalClients} teamMembers={teamMembers} member={member} session={session} processWorkspace={processWorkspace} onSaveClientDataPatch={saveClientDataPatch} onOpenClient={openClient}/>:active==='time'?<TimePage clients={operationalClients} teamMembers={teamMembers} member={member} session={session}/>:active==='follow'?<SuiviDossiersAlertesPage clients={operationalClients} teamMembers={teamMembers} member={member} session={session} onNavigate={setActive}/>:<ModulePage id={active} onNavigate={setActive}/>}
        <footer className="page-footer"><span>Novacab Compta <b>·</b> Version 0.6.155</span><span>Un espace de production de la suite Novacab</span></footer>
      </div>
    </main>
  </div>;
}

function SuiviAnnuelPage({activeTab,onTabChange,onRefresh,processWorkspace,processWorkspaceLoading,processWorkspaceError,clients,operationalClients=clients,member,session,teamMembers,userId,onSaveDataPatch,onOpenClient}){
  const tabs=[{id:'budgets',label:'Budgets',description:'Budgets clients et suivi des prévisions.',icon:Wallet},{id:'bilans',label:'Bilans',description:'Suivi des dépôts de bilans.',icon:FileChartColumn},{id:'fiscalite',label:'Fiscalité',description:'TVA, IS, IR, CFE et CVAE.',icon:ReceiptText}];
  const current=tabs.find(tab=>tab.id===activeTab)||tabs[2];
  return <section className="suivi-annuel-page">
    <PageHeading eyebrow="PILOTAGE ANNUEL" title={SUIVI_ANNUEL_LABEL} description="Budgets clients, dépôts de bilans et obligations fiscales réunis dans un même espace."/>
    <div className="suivi-annuel-tabs" role="tablist" aria-label="Rubriques du suivi annuel">
      {tabs.map(tab=><button key={tab.id} type="button" role="tab" id={`suivi-annuel-tab-${tab.id}`} aria-selected={activeTab===tab.id} aria-controls="suivi-annuel-panel" className={`suivi-annuel-tab ${activeTab===tab.id?'is-active':''}`} onClick={()=>onTabChange(tab.id)}><tab.icon size={16}/><span>{tab.label}</span></button>)}
    </div>
    <div className="suivi-annuel-panel" id="suivi-annuel-panel" role="tabpanel" aria-labelledby={`suivi-annuel-tab-${current.id}`}>
      {activeTab==='budgets'?(processWorkspace?<StrategicDashboard workspace={processWorkspace ? {...processWorkspace, clients: filterOperationalNovacabClients(processWorkspace.clients||[])} : processWorkspace} onRefresh={onRefresh} loading={processWorkspaceLoading}/>:<ProcessBridgeStatus loading={processWorkspaceLoading} error={processWorkspaceError}/>):activeTab==='bilans'?(processWorkspace?<SuiviBilansPage workspace={processWorkspace ? {...processWorkspace, clients: filterOperationalNovacabClients(processWorkspace.clients||[])} : processWorkspace} session={session}/>:<ProcessBridgeStatus loading={processWorkspaceLoading} error={processWorkspaceError}/>):<TaxPage clients={operationalClients} teamMembers={teamMembers} member={member} session={session} onSaveDataPatch={onSaveDataPatch} onOpenClient={onOpenClient}/>}
    </div>
  </section>;
}

function ProcessBridgeStatus({loading,error}){return <section className="panel" style={{padding:28,textAlign:'center'}}><div className="eyebrow">PASSERELLES MÉTIERS · RÉFÉRENTIEL COMMUN</div><h2 style={{margin:'10px 0'}}>{loading?'Connexion au référentiel Novacab…':'Passerelle indisponible'}</h2><p style={{color:'var(--muted,#8b857c)'}}>{loading?'Chargement des clients et du profil depuis Supabase.':error||'Le référentiel partagé n’a pas pu être chargé.'}</p></section>;}

function PageHeading({eyebrow,title,description,action}){return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>}
function Stat({icon:Icon,label,value,detail,tone='blue',onClick}){const Tag=onClick?'button':'div';return <Tag className={`stat-card ${onClick?'stat-card-clickable':''}`} onClick={onClick}><div className={`stat-icon ${tone}`}><Icon size={17}/></div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-delta">{detail}</span></Tag>}
function HomePage({userName,member,clients,loading,error,onNavigate,onOpenClient}){
 const firstName=userName.split(/[ .@_-]/)[0];
 const now=new Date();
 const withClosing=clients.filter(c=>c.date_cloture);
 const completeAssignments=clients.filter(c=>(c.chefMission||'').trim()&&(c.collab||'').trim());
 const missingInfo=clients.filter(c=>!c.siren||!c.logiciel||!c.chefMission&&!c.collab||!c.date_cloture);
 const upcoming=clients.map(c=>({...c,nextClosing:nextClosingDate(c.date_cloture,now)})).filter(c=>c.nextClosing).sort((a,b)=>a.nextClosing-b.nextClosing).slice(0,5);
 const today=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
 return <><PageHeading eyebrow="VOTRE ESPACE DE TRAVAIL" title={<>Bonjour {firstName} <span className="wave">✦</span></>} description="Votre activité comptable, vos dossiers et les prochaines échéances." action={<button className="primary-button" onClick={()=>onNavigate('portfolio')}><Users size={15}/> Voir mes clients</button>}/>
 {error&&<div className="inline-error"><AlertTriangle size={16}/>{error}</div>}
 <div className="dashboard-date"><CalendarDays size={15}/><span>{today}</span><span className="dashboard-date-separator">·</span><span>{member?.cabinet_nom||'Votre cabinet'}</span></div>
 <div className="welcome-banner"><div className="welcome-symbol"><ChartNoAxesCombined size={21}/></div><div><strong>Bienvenue dans votre espace de production.</strong><span>Retrouvez en un coup d’œil votre portefeuille et les points qui nécessitent votre attention.</span></div><div className="welcome-tag"><CheckCircle2 size={13}/> Espace personnel</div></div>
 <section className="stats-grid"><Stat icon={Users} label="Dossiers accessibles" value={loading?'…':clients.length} detail="Ouvrir le portefeuille" tone="blue" onClick={()=>onNavigate('portfolio')}/><Stat icon={CalendarDays} label="Clôtures renseignées" value={loading?'…':`${withClosing.length} / ${clients.length}`} detail="Voir les dossiers concernés" tone="violet" onClick={()=>onNavigate('portfolio')}/><Stat icon={ClipboardCheck} label="Affectations complètes" value={loading?'…':completeAssignments.length} detail="Voir les dossiers concernés" tone="green" onClick={()=>onNavigate('portfolio')}/><Stat icon={AlertTriangle} label="Dossiers à compléter" value={loading?'…':missingInfo.length} detail="Voir les dossiers concernés" tone="rose" onClick={()=>onNavigate('portfolio')}/></section>
 <div className="dashboard-grid"><section className="panel home-panel"><div className="panel-heading"><div><h3>Priorités du portefeuille</h3><p>Les actions utiles à traiter dans votre activité.</p></div><span className="panel-caption">SUIVI OPÉRATIONNEL</span></div><div className="quick-grid"><button className="quick-card" onClick={()=>onNavigate('follow')}><span className="quick-icon"><ShieldAlert size={17}/></span><span><strong>Dossiers à suivre</strong><small>Alertes et actions en attente</small></span><ArrowRight size={15}/></button><button className="quick-card" onClick={()=>onNavigate('portfolio')}><span className="quick-icon"><Users size={17}/></span><span><strong>Qualité des fiches clients</strong><small>{missingInfo.length} dossier(s) avec informations à compléter</small></span><ArrowRight size={15}/></button><button className="quick-card" onClick={()=>onNavigate('planning')}><span className="quick-icon"><CalendarDays size={17}/></span><span><strong>Travaux planifiés</strong><small>Consulter le planning et les échéances</small></span><ArrowRight size={15}/></button><button className="quick-card" onClick={()=>onNavigate('time')}><span className="quick-icon"><Clock3 size={17}/></span><span><strong>Temps & activité</strong><small>Suivre le temps consacré aux missions</small></span><ArrowRight size={15}/></button></div></section>
 <section className="panel attention-panel"><div className="panel-heading"><div><h3>Prochaines clôtures</h3><p>Dates de clôture des exercices de votre portefeuille</p></div><span className="attention-icon"><CalendarDays size={16}/></span></div>{loading?<div className="attention-empty"><span>Chargement des dossiers…</span></div>:upcoming.length===0?<div className="attention-empty"><div className="empty-icon"><CalendarDays size={19}/></div><strong>Aucune date de clôture renseignée</strong><span>Les dates apparaîtront ici dès qu’elles seront disponibles dans les fiches clients.</span><button className="text-button" onClick={()=>onNavigate('portfolio')}>Consulter le portefeuille <ArrowRight size={13}/></button></div>:<div className="closing-list">{upcoming.map(c=><button className="closing-row closing-row-button" key={c.id} onClick={()=>onOpenClient(c)}><span className="closing-date"><strong>{String(c.nextClosing.getDate()).padStart(2,'0')}</strong><small>{new Intl.DateTimeFormat('fr-FR',{month:'short'}).format(c.nextClosing).replace('.','')}</small></span><span className="closing-client"><strong>{c.nom}</strong><small>{c.siren||'SIREN non renseigné'}</small></span><span className="closing-year">{c.nextClosing.getFullYear()}</span><ChevronRight size={14}/></button>)}<button className="text-button closing-link" onClick={()=>onNavigate('portfolio')}>Voir tout le portefeuille <ArrowRight size={13}/></button></div>}</section></div>
 <div className="dashboard-bottom-grid"><section className="panel dashboard-info-panel"><div className="panel-heading"><div><h3>Qualité du portefeuille</h3><p>Informations essentielles présentes dans les dossiers</p></div><span className="panel-caption">RÉFÉRENTIEL CLIENTS</span></div><div className="quality-list"><button className="quality-line" onClick={()=>onNavigate('portfolio')}><span>SIREN renseigné</span><strong>{clients.filter(c=>c.siren).length} / {clients.length}</strong></button><div className="quality-track"><i style={{width:`${clients.length?clients.filter(c=>c.siren).length/clients.length*100:0}%`}}/></div><button className="quality-line" onClick={()=>onNavigate('portfolio')}><span>Logiciel comptable renseigné</span><strong>{clients.filter(c=>c.logiciel).length} / {clients.length}</strong></button><div className="quality-track"><i style={{width:`${clients.length?clients.filter(c=>c.logiciel).length/clients.length*100:0}%`}}/></div><button className="quality-line" onClick={()=>onNavigate('portfolio')}><span>Chef de mission renseigné</span><strong>{clients.filter(c=>c.chefMission).length} / {clients.length}</strong></button><div className="quality-track"><i style={{width:`${clients.length?clients.filter(c=>c.chefMission).length/clients.length*100:0}%`}}/></div><button className="quality-line" onClick={()=>onNavigate('portfolio')}><span>Collaborateur renseigné</span><strong>{clients.filter(c=>c.collab).length} / {clients.length}</strong></button><div className="quality-track"><i style={{width:`${clients.length?clients.filter(c=>c.collab).length/clients.length*100:0}%`}}/></div></div></section><section className="panel dashboard-info-panel"><div className="panel-heading"><div><h3>À surveiller</h3><p>Les premiers contrôles de votre portefeuille</p></div><span className="attention-icon"><AlertTriangle size={16}/></span></div><button className="watch-item watch-item-button" onClick={()=>onNavigate('portfolio')}><span className="watch-icon"><AlertTriangle size={15}/></span><span><strong>{missingInfo.length} dossier(s) à compléter</strong><small>SIREN, logiciel, affectations ou date de clôture manquants.</small></span><span className="text-button">Voir <ArrowRight size={12}/></span></button><button className="watch-item watch-item-button" onClick={()=>onNavigate('portfolio')}><span className="watch-icon"><Users size={15}/></span><span><strong>{clients.filter(c=>!c.chefMission||!c.collab).length} affectation(s) incomplète(s)</strong><small>Chef de mission ou collaborateur non renseigné.</small></span><span className="text-button">Voir <ArrowRight size={12}/></span></button></section></div>
 <section className="panel profile-summary"><div><div className="eyebrow">VOTRE PROFIL</div><h3>{member?.nom||userName}</h3><p>{member?.role||'Profil Novacab'} · {member?.cabinet_nom||'Cabinet'}</p></div><div className="profile-meta"><span><ShieldCheck size={15}/> Droits pilotés par Novacab</span><span><CheckCircle2 size={15}/> Authentification commune</span></div></section>
 </>;
}
function CompletenessIndicator({value=0}) { const pct=Math.max(0,Math.min(100,Number(value)||0)); const tone=pct>=80?'good':pct>=40?'mid':'low'; return <div className={`client-completeness ${tone}`} aria-label={`Fiche complétée à ${pct} %`}><span className="client-completeness-track"><i style={{width:`${pct}%`}}/></span><strong>{pct} %</strong></div>; }
function PortfolioPage({clients,allClients,member,teamMembers,loading,error,search,setSearch,statusFilter,setStatusFilter,onOpenClient,onRefresh}){
 const [respFilter,setRespFilter]=useState(null);
 const [softwareFilter,setSoftwareFilter]=useState('all');
 const archived=clients.filter(c=>c.isArchived);
 const nonArchived=clients.filter(c=>!c.isArchived);
 const transfer=nonArchived.filter(c=>['en_transfert','en transfert','transfert','transfer','transferring'].includes(String(c.statut_dossier||'').trim().toLowerCase()));
 const inactive=nonArchived.filter(c=>['inactif','suspendu','inactive','suspended'].includes(String(c.statut_dossier||'').trim().toLowerCase()));
 const active=nonArchived.filter(c=>!['en_transfert','transfert','transfer','transferring','inactif','suspendu','inactive','suspended'].includes(String(c.statut_dossier||'').trim().toLowerCase()));
 const baseVisible=statusFilter==='archive'?archived:statusFilter==='inactif'?inactive:statusFilter==='transfert'?transfer:statusFilter==='perimetre'?nonArchived:active;
 const visible=respFilter?baseVisible.filter(c=>respFilter.ids.has(String(c.id))):baseVisible;
 const softwareSummary=summarizeAccountingSoftware(visible);
 const softwareFilteredVisible=filterClientsByAccountingSoftware(visible,softwareFilter);
 const cards=[{id:'actif',label:'Dossiers actifs',count:active.length,icon:Users,tone:'green'},{id:'inactif',label:'Dossiers inactifs',count:inactive.length,icon:Clock3,tone:'amber'},{id:'transfert',label:'Dossiers en transfert',count:transfer.length,icon:ArrowRight,tone:'blue'},{id:'archive',label:'Dossiers archivés',count:archived.length,icon:FileArchive,tone:'slate'}];
 const heading=respFilter?`Dossiers attribués à ${respFilter.nom}`:statusFilter==='perimetre'?'Dossiers de mon périmètre':statusFilter==='archive'?'Dossiers archivés':statusFilter==='inactif'?'Dossiers inactifs':statusFilter==='transfert'?'Dossiers en transfert':'Dossiers actifs';
 const exportPortfolio=async()=>{try{const profiles=new Map();const portefeuilleId=member?.portefeuille_id||member?.portefeuilleId;if(portefeuilleId){const {data,error}=await supabase.from('pilotage_client_profiles').select('*').eq('portefeuille_id',String(portefeuilleId));if(error)throw error;(data||[]).forEach(row=>profiles.set(String(row.client_id),row));}downloadClientPortfolioXlsx(allClients||clients,profiles,'Novacab-Compta');}catch(e){window.alert(`Export impossible : ${e.message||e}`);}};
 return <><PageHeading eyebrow="VOS DOSSIERS" title="Clients Novacab" description="Retrouvez les dossiers auxquels votre profil Novacab vous donne accès." action={<div className="portfolio-refresh-actions"><span className="result-count">{loading?'Chargement…':`${softwareFilteredVisible.length} dossier${softwareFilteredVisible.length>1?'s':''}`}</span><button className="secondary-button" onClick={onRefresh} disabled={loading}><RefreshCw size={15} className={loading?'spin-icon':''}/> Actualiser les données</button></div>}/>{error&&<div className="inline-error"><AlertTriangle size={16}/>{error}</div>}<div className="portfolio-status-grid">{cards.map(card=><button key={card.id} className={`portfolio-status-card ${statusFilter===card.id?'selected':''}`} onClick={()=>{setStatusFilter(card.id);setRespFilter(null);setSoftwareFilter('all')}} aria-pressed={statusFilter===card.id}><span className={`portfolio-status-icon ${card.tone}`}><card.icon size={18}/></span><span className="portfolio-status-copy"><strong>{card.label}</strong><small>{statusFilter===card.id?'Liste affichée':'Afficher les dossiers'}</small></span><b>{loading?'…':card.count}</b><ChevronRight size={15}/></button>)}</div><PortfolioDistribution scope={(allClients||clients).filter(c=>!c.isArchived)} teamMembers={teamMembers||[]} loading={loading} selectedKey={respFilter?.key} onSelect={r=>{setRespFilter({key:r.key,nom:r.nom,ids:r.ids});setStatusFilter('perimetre');setTimeout(()=>document.getElementById('portfolio-list')?.scrollIntoView({behavior:'smooth',block:'start'}),50)}}/><section id="portfolio-list" className="panel portfolio-panel"><div className="portfolio-toolbar"><label className="software-filter-control"><span>Logiciel comptable</span><select aria-label="Filtrer par logiciel comptable" value={softwareFilter} onChange={e=>setSoftwareFilter(e.target.value)}><option value="all">Tous les logiciels</option>{softwareSummary.filter(row=>row.software!==UNREPORTED_ACCOUNTING_SOFTWARE).map(row=><option key={row.software} value={row.software}>{row.label} ({row.count} - {row.percentage}%)</option>)}<option value={UNREPORTED_ACCOUNTING_SOFTWARE}>{UNREPORTED_ACCOUNTING_SOFTWARE_LABEL} ({softwareSummary.find(row=>row.software===UNREPORTED_ACCOUNTING_SOFTWARE)?.count} - {softwareSummary.find(row=>row.software===UNREPORTED_ACCOUNTING_SOFTWARE)?.percentage}%)</option></select></label><div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un client, SIREN, logiciel, responsable…"/></div><button className="secondary-button" onClick={exportPortfolio} disabled={loading||!(allClients||clients).length}><Download size={15}/> Exporter les fiches clients</button><span className="table-hint">{heading} · Données soumises aux permissions Supabase</span>{respFilter&&<button className="text-button" onClick={()=>setRespFilter(null)}><X size={13}/> Effacer le filtre responsable</button>}</div><div className="software-summary" aria-label="Répartition par logiciel comptable"><p className="software-summary-hint">Cliquez sur un logiciel pour filtrer les dossiers. Cliquez à nouveau pour tout afficher.</p>{softwareSummary.map(row=><button type="button" key={row.software} aria-pressed={softwareFilter===row.software} aria-label={`Filtrer les dossiers ${row.label} : ${row.count} (${row.percentage}%)`} title={`Filtrer par ${row.label}`} className={softwareFilter===row.software?'selected':''} onClick={()=>setSoftwareFilter(current=>current===row.software?'all':row.software)}><strong>{row.label}</strong><span>{row.count} dossier(s) - {row.percentage}%</span></button>)}</div><div className="client-table-wrap"><table className="client-table"><thead><tr><th>CLIENT</th><th>LOGICIEL COMPTABLE</th><th>CHEF DE MISSION</th><th>COLLABORATEUR</th><th>CLÔTURE DE L’EXERCICE</th><th>STATUT</th><th>FICHE COMPLÉTÉE</th><th>SHAREPOINT</th></tr></thead><tbody>{loading?<tr><td colSpan="8" className="table-empty">Chargement des dossiers…</td></tr>:softwareFilteredVisible.length===0?<tr><td colSpan="8" className="table-empty">{search?'Aucun dossier ne correspond à votre recherche.':'Aucun dossier dans cette catégorie.'}</td></tr>:softwareFilteredVisible.map(c=><tr key={c.id} className="client-row-clickable" onClick={()=>onOpenClient(c)} tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onOpenClient(c)}}}><td><div className="client-cell"><span className="client-avatar">{initials(c.nom||c.raison_sociale||'Client')}</span><span><strong>{c.nom||c.raison_sociale||'Dossier sans nom'}</strong><small>{c.siren?`SIREN ${c.siren}`:'SIREN non renseigné'}</small></span></div></td><td><span className="software-label">{c.logiciel||'—'}</span></td><td>{c.chefMission||'—'}</td><td>{c.collab||'—'}</td><td>{formatDate(c.date_cloture)}</td><td><span className={`status-pill ${['actif','active'].includes(String(c.statut_dossier||'actif').toLowerCase())?'':'status-neutral'}`}><i/>{c.isArchived?'Archivé':statusLabel(c.statut_dossier)}</span></td><td><CompletenessIndicator value={completeness(c.clientProfile||{},c)} /></td><td>{(c.raw_data?.sharepointUrl||c.raw_data?.sharepoint_url)?<a href={c.raw_data.sharepointUrl||c.raw_data.sharepoint_url} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="secondary-button">Ouvrir SharePoint</a>:<span className="table-hint">À renseigner</span>}</td></tr>)}</tbody></table></div></section></>}
function LifecycleHub({workspace,session,onRefreshWorkspace}){const [view,setView]=useState('takeover');return <><PageHeading eyebrow="CYCLE DE VIE DES DOSSIERS" title="Cycle de vie des dossiers" description="Centralisez les entrées, les transferts et les sorties de dossiers dans un même espace."/><div className="client-detail-tabs" role="tablist" aria-label="Cycle de vie des dossiers"><button className={`client-detail-tab ${view==='takeover'?'selected':''}`} onClick={()=>setView('takeover')}><FolderOpen size={15}/> Reprises de dossiers</button><button className={`client-detail-tab ${view==='transitions'?'selected':''}`} onClick={()=>setView('transitions')}><ArrowRight size={15}/> Transitions</button><button className={`client-detail-tab ${view==='closure'?'selected':''}`} onClick={()=>setView('closure')}><Archive size={15}/> Fin de mission</button></div>{view==='takeover'?<TakeoverPage workspace={workspace} session={session}/>:view==='transitions'?<TransitionPage workspace={workspace} session={session}/>:<FinMissionPage workspace={workspace} session={session} onRefreshWorkspace={onRefreshWorkspace}/>}</>}
function PortfolioDistribution({scope,teamMembers,loading,selectedKey,onSelect}){
 const [open,setOpen]=useState(false);
 const dist=useMemo(()=>computeDistribution(scope,teamMembers),[scope,teamMembers]);
 return <section className="panel dist-panel"><div className="panel-heading"><div><h3>Répartition de mes dossiers</h3><p>Le total du périmètre compte chaque dossier une seule fois. Les affectations restent détaillées par responsable ; les parts peuvent se chevaucher lorsqu’un dossier est partagé.</p></div><button className="text-button" onClick={()=>setOpen(!open)} aria-expanded={open}>{open?'Masquer':'Afficher'}</button></div>
 {open&&<><div className="dist-summary"><div><span>Dossiers dans mon périmètre</span><strong>{loading?'…':dist.total}</strong></div><div><span>Responsables visibles</span><strong>{loading?'…':dist.rows.length}</strong></div><div className="dist-rule"><span>Règle</span><strong>Un dossier partagé CDM / collaborateur n’est compté qu’une seule fois dans le périmètre.</strong></div></div>
 {dist.rows.length===0?<div className="attention-empty">{loading?'Chargement de la répartition…':'Aucune affectation à afficher pour ce périmètre.'}</div>:<div className="client-table-wrap"><table className="client-table dist-table"><thead><tr><th>UTILISATEUR</th><th>FONCTION</th><th>DOSSIERS ATTRIBUÉS</th><th>PART DU PÉRIMÈTRE</th><th/></tr></thead><tbody>{dist.rows.map(r=><tr key={r.key} className={selectedKey===r.key?'dist-selected':''}><td><strong>{r.nom}</strong></td><td>{r.fonction}</td><td><strong>{r.count}</strong></td><td><div className="mi-bar dist-bar"><i style={{width:`${r.part}%`}}/></div><small className="mi-sub">{r.part}%</small></td><td><button className="secondary-button" onClick={()=>onSelect(r)}>Voir les dossiers <ChevronRight size={13}/></button></td></tr>)}</tbody></table></div>}
 {dist.unassigned>0&&<div className="detail-note"><AlertTriangle size={15}/> {dist.unassigned} dossier{dist.unassigned>1?'s':''} du périmètre {dist.unassigned>1?'n’ont':'n’a'} aucun responsable renseigné.</div>}</>}</section>;
}
function ClientDetailPage({client,teamMembers,member,session,onSave,onSaveDataPatch,onBack,onNavigate}){
 const [tab,setTab]=useState('general');
 const [editing,setEditing]=useState(false);
 const [saving,setSaving]=useState(false);
 const [saveError,setSaveError]=useState('');
 const [saveSuccess,setSaveSuccess]=useState('');
 const [draft,setDraft]=useState(()=>makeClientDraft(client,teamMembers));
 const [exerciseDraft,setExerciseDraft]=useState({annee:'',dateOuverture:'',dateCloture:'',statut:'en_cours',notes:''});
 const [editingExercise,setEditingExercise]=useState(null);
 const [exerciseBusy,setExerciseBusy]=useState(false);
 const [exerciseError,setExerciseError]=useState('');
 const [exerciseSuccess,setExerciseSuccess]=useState('');
 useEffect(()=>{setTab('general');setEditing(false);setSaveError('');setSaveSuccess('');setDraft(makeClientDraft(client,teamMembers));},[client.id]);
 useEffect(()=>{if(!editing)setDraft(makeClientDraft(client,teamMembers));},[client,editing,teamMembers]);
 const update=(key,value)=>setDraft(prev=>({...prev,[key]:value}));
 const exercises=Array.isArray(client.raw_data?.exercicesComptables)?client.raw_data.exercicesComptables:[];
 const resetExercise=()=>{setExerciseDraft({annee:'',dateOuverture:'',dateCloture:'',statut:'en_cours',notes:''});setEditingExercise(null);setExerciseError('')};
 const saveExercise=async()=>{setExerciseError('');setExerciseSuccess('');const year=String(exerciseDraft.annee||'').trim();if(!/^\d{4}$/.test(year)){setExerciseError('Renseignez une année sur quatre chiffres.');return}if(!exerciseDraft.dateOuverture||!exerciseDraft.dateCloture){setExerciseError('Les dates d’ouverture et de clôture sont obligatoires.');return}if(exerciseDraft.dateCloture<exerciseDraft.dateOuverture){setExerciseError('La date de clôture doit être postérieure à la date d’ouverture.');return}if(exercises.some(e=>String(e.annee)===year&&String(e.id)!==String(editingExercise||''))){setExerciseError('Un exercice existe déjà pour cette année.');return}setExerciseBusy(true);try{const now=new Date().toISOString();const next=editingExercise?exercises.map(e=>String(e.id)===String(editingExercise)?{...e,...exerciseDraft,annee:Number(year),updatedAt:now}:e):[...exercises,{id:globalThis.crypto?.randomUUID?.()||`ex-${Date.now()}`,...exerciseDraft,annee:Number(year),createdAt:now,updatedAt:now}];next.sort((a,b)=>Number(b.annee)-Number(a.annee));await onSaveDataPatch(client.id,{exercicesComptables:next});resetExercise();setExerciseSuccess('Exercice enregistré.')}catch(e){setExerciseError(e.message||'Enregistrement impossible.')}finally{setExerciseBusy(false)}};
 const editExercise=(exercise)=>{setEditingExercise(exercise.id);setExerciseDraft({annee:String(exercise.annee||''),dateOuverture:exercise.dateOuverture||'',dateCloture:exercise.dateCloture||'',statut:exercise.statut||'en_cours',notes:exercise.notes||''});setExerciseError('');setExerciseSuccess('')};
 const deleteExercise=async(id)=>{if(!window.confirm('Supprimer cet exercice du dossier ?'))return;setExerciseBusy(true);setExerciseError('');setExerciseSuccess('');try{await onSaveDataPatch(client.id,{exercicesComptables:exercises.filter(e=>String(e.id)!==String(id))});setExerciseSuccess('Exercice supprimé.')}catch(e){setExerciseError(e.message||'Suppression impossible.')}finally{setExerciseBusy(false)}};
 const beginEdit=()=>{setDraft(makeClientDraft(client,teamMembers));setSaveError('');setSaveSuccess('');setEditing(true)};
 const cancelEdit=()=>{setDraft(makeClientDraft(client,teamMembers));setEditing(false);setSaveError('');setSaveSuccess('')};
 const save=async()=>{setSaving(true);setSaveError('');setSaveSuccess('');try{await onSave(client.id,draft);setEditing(false);setSaveSuccess('Les modifications ont été enregistrées.')}catch(e){setSaveError(e.message||'Une erreur est survenue pendant l’enregistrement.')}finally{setSaving(false)}};
 const chefCurrentId=client.chefMission_id==null?'':String(client.chefMission_id);
 const collaboratorCurrentId=client.collaborateur_id==null?'':String(client.collaborateur_id);
 const chefExists=teamMembers.some(t=>String(t.id)===chefCurrentId);
 const collaboratorExists=teamMembers.some(t=>String(t.id)===collaboratorCurrentId);
 const fields=[['Dénomination',client.nom||client.raison_sociale],['Lien SharePoint',client.raw_data?.sharepointUrl||client.raw_data?.sharepoint_url],['Logiciel comptable',client.logiciel],['Chef de mission',client.chefMission||client.expert],['Collaborateur',client.collab||client.collaborateurAssistant],['Date de clôture',formatDate(client.date_cloture)],['Statut',client.isArchived?'Archivé':statusLabel(client.statut_dossier)]];
 const identityFields=[['SIREN',client.siren],['SIRET',client.siret],['Forme juridique',client.raw_data?.formeJuridique||client.raw_data?.legalForm],['Régime fiscal',client.raw_data?.taxRegime],['Régime d’imposition',client.raw_data?.taxImposition],['Catégorie fiscale',client.raw_data?.taxCategory],['Capital social',client.raw_data?.capital],['Code NAF / APE',client.raw_data?.nafCode],['Activité',client.raw_data?.activity],['Secteur',client.raw_data?.sector],['Date de création',formatDate(client.raw_data?.companyCreationDate)],['Premier exercice',client.raw_data?.firstFiscalYearType==='long_personnalise'?'Long':'Court'],['Clôture du premier exercice',formatDate(client.raw_data?.firstFiscalYearEnd)]];
 const tabs=[{id:'general',label:'Informations générales',icon:Landmark},{id:'identity',label:'Identité juridique & fiscale',icon:Scale},{id:'exercises',label:'Exercices comptables',icon:CalendarRange},{id:'assignments',label:'Affectations',icon:UserRoundCog},{id:'tax',label:'Fiscalité',icon:ReceiptText},{id:'documents',label:'Documents',icon:Folder},{id:'follow',label:'À suivre',icon:ShieldAlert},{id:'vault',label:'Coffre des accès',icon:KeyRound},{id:'history',label:'Historique',icon:History}];
 const EmptyState=({icon:Icon,title,description,action,actionLabel})=><div className="detail-empty-state"><span className="detail-empty-icon"><Icon size={21}/></span><strong>{title}</strong><p>{description}</p>{action&&<button className="secondary-button" onClick={action}>{actionLabel}<ArrowRight size={14}/></button>}</div>;
 const EditActions=()=> <div className="edit-actions">{saveError&&<div className="error-message"><AlertTriangle size={15}/>{saveError}</div>}{saveSuccess&&<div className="success-message"><CheckCircle2 size={15}/>{saveSuccess}</div>}<div className="edit-action-buttons"><button className="secondary-button" onClick={cancelEdit} disabled={saving}>Annuler</button><button className="primary-button" onClick={save} disabled={saving}>{saving?<LoaderCircle size={15} className="spin-icon"/>:<Save size={15}/>} {saving?'Enregistrement…':'Enregistrer les modifications'}</button></div></div>;
 return <>
  <PageHeading eyebrow="FICHE CLIENT" title={client.nom} description={client.siren?`SIREN ${client.siren}`:'Informations générales du dossier'} action={<div className="detail-header-actions">{!client.isArchived&&<button className="secondary-button" onClick={async()=>{if(!window.confirm('Passer ce dossier en inactif ? Le dossier restera conservé dans Novacab Process.'))return;try{await onSaveDataPatch(client.id,{statutDossier:'inactif'});window.alert('Dossier marqué inactif.');}catch(e){window.alert(e.message||'Modification impossible.');}}}><Archive size={14}/> Mettre en inactif</button>}<button className="secondary-button" onClick={onBack}><ArrowRight size={14} className="back-arrow"/> Retour au portefeuille</button></div>}/>
  <section className="client-detail-summary panel"><div className="client-detail-avatar">{initials(client.nom)}</div><div className="client-detail-identity"><span className="eyebrow">DOSSIER CLIENT</span><h2>{client.nom}</h2><p>{client.siren?`SIREN ${client.siren}`:'SIREN non renseigné'} · {client.isArchived?'Dossier archivé':statusLabel(client.statut_dossier)}</p></div><div className="client-detail-summary-meta"><span className="software-label">{client.logiciel||'Logiciel non renseigné'}</span>{(client.raw_data?.sharepointUrl||client.raw_data?.sharepoint_url)&&<a className="secondary-button" href={client.raw_data.sharepointUrl||client.raw_data.sharepoint_url} target="_blank" rel="noreferrer">Ouvrir SharePoint</a>}<span className={`status-pill ${client.isArchived?'status-neutral':''}`}><i/>{client.isArchived?'Archivé':statusLabel(client.statut_dossier)}</span></div></section>
  <section className="client-software-strip" aria-label="Logiciel comptable du dossier"><div className="client-software-strip-copy"><Calculator size={17}/><span><strong>Logiciel comptable utilisé</strong><small>Information du dossier, partagée avec Novacab Process</small></span></div><div className="client-software-strip-control"><input aria-label="Logiciel comptable utilisé" value={softwareDraft} onChange={e=>{setSoftwareDraft(e.target.value);setSoftwareMessage('')}} placeholder="Ex. Sage, Quadra, MyUnisoft, Cegid, ACD…" maxLength={100}/><button className="primary-button" disabled={softwareSaving||softwareDraft.trim()===(client.logiciel||'')} onClick={async()=>{setSoftwareSaving(true);setSoftwareMessage('');try{await onSaveDataPatch(client.id,{logiciel:softwareDraft.trim()});setSoftwareMessage('Logiciel comptable enregistré.')}catch(e){setSoftwareMessage(e.message||'Enregistrement impossible.')}finally{setSoftwareSaving(false)}}}>{softwareSaving?<LoaderCircle size={14} className="spin-icon"/>:<Save size={14}/>} {softwareSaving?'Enregistrement…':'Enregistrer'}</button></div>{softwareMessage&&<small className={`client-software-feedback ${softwareMessage.includes('impossible')?'error':''}`}>{softwareMessage}</small>}</section>
  <div className="client-detail-tabs" role="tablist" aria-label="Rubriques de la fiche client">{tabs.map(item=><button key={item.id} role="tab" aria-selected={tab===item.id} className={`client-detail-tab ${tab===item.id?'selected':''}`} onClick={()=>{setTab(item.id);setSaveError('');setSaveSuccess('')}}><item.icon size={15}/><span>{item.label}</span></button>)}</div>
  {tab==='general'&&<>
   <section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Informations générales</h3><p>Référentiel du dossier client</p></div>{!editing&&<button className="secondary-button" onClick={beginEdit}><Pencil size={14}/> Modifier</button>}<span className="panel-caption">FICHE DE RÉFÉRENCE</span></div>
   {editing?<div className="client-edit-form"><label>Dénomination<input value={draft.nom} onChange={e=>update('nom',e.target.value)} required/></label><div className="client-edit-grid"><label className="full">Lien du dossier SharePoint<input type="url" value={draft.sharepointUrl||''} onChange={e=>update('sharepointUrl',e.target.value)} placeholder="https://...sharepoint.com/..." /></label><label>Logiciel comptable<input value={draft.logiciel} onChange={e=>update('logiciel',e.target.value)} placeholder="Ex. Quadra, MyUnisoft, Sage"/></label><label>Date de clôture de l’exercice<input type="date" value={draft.date_cloture} onChange={e=>update('date_cloture',e.target.value)}/></label><label>Statut du dossier<select value={draft.statut_dossier} onChange={e=>update('statut_dossier',e.target.value)}>{!['actif','inactif','suspendu','en_transfert'].includes(draft.statut_dossier)&&<option value={draft.statut_dossier}>{statusLabel(draft.statut_dossier)}</option>}<option value="actif">Actif</option><option value="inactif">Inactif</option><option value="suspendu">Suspendu</option><option value="en_transfert">En transfert</option></select></label></div><EditActions/></div>:<div className="client-detail-grid">{fields.map(([label,value])=><div className="client-detail-field" key={label}><span>{label}</span><strong>{value||'Non renseigné'}</strong></div>)}</div>}
   </section>
   <section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Accès aux espaces métiers</h3><p>Ouvrez un module en conservant ce dossier comme contexte de travail.</p></div></div><div className="client-detail-actions"><button className="quick-card" onClick={()=>onNavigate('planning')}><span className="quick-icon"><CalendarDays size={17}/></span><span><strong>Planning & Échéances</strong><small>Organiser les travaux</small></span><ArrowRight size={15}/></button><button className="quick-card" onClick={()=>onNavigate('review')}><span className="quick-icon"><ClipboardCheck size={17}/></span><span><strong>Révision comptable</strong><small>Ouvrir le module</small></span><ArrowRight size={15}/></button><button className="quick-card" onClick={()=>onNavigate('tax')}><span className="quick-icon"><ReceiptText size={17}/></span><span><strong>Suivi annuel</strong><small>Budgets, bilans et fiscalité</small></span><ArrowRight size={15}/></button><button className="quick-card" onClick={()=>onNavigate('process-documentary')}><span className="quick-icon"><Folder size={17}/></span><span><strong>Contrôle qualité</strong><small>Ouvrir la passerelle</small></span><ArrowRight size={15}/></button></div></section>
  </>}
  {tab==='identity'&&<section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Identité juridique et fiscale</h3><p>Informations légales, régime fiscal et paramètres du premier exercice. Les éléments récupérés par SIREN restent à vérifier.</p></div>{!editing&&<button className="secondary-button" onClick={beginEdit}><Pencil size={14}/> Modifier</button>}</div>
 {editing?<div className="client-edit-form"><div className="client-edit-grid">
 <label>SIREN<input value={draft.siren} onChange={e=>update('siren',e.target.value.replace(/\D/g,'').slice(0,9))} inputMode="numeric" maxLength={9}/></label><label>SIRET<input value={draft.siret} onChange={e=>update('siret',e.target.value.replace(/\D/g,'').slice(0,14))} inputMode="numeric" maxLength={14}/></label>
 <label>Forme juridique<select value={draft.formeJuridique} onChange={e=>update('formeJuridique',e.target.value)}><option value="">À renseigner</option>{['EI','EURL','SARL','SAS','SASU','SCI','SCM','SELARL','SNC','Association'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Capital social (€)<input value={draft.capital} onChange={e=>update('capital',e.target.value)}/></label><label>Code NAF / APE<input value={draft.nafCode} onChange={e=>update('nafCode',e.target.value)}/></label><label>Activité<input value={draft.activity} onChange={e=>update('activity',e.target.value)}/></label><label>Secteur<input value={draft.sector} onChange={e=>update('sector',e.target.value)}/></label>
 <label>Régime fiscal<select value={draft.taxRegime} onChange={e=>update('taxRegime',e.target.value)}><option value="">À renseigner</option><option>IS — Impôt sur les sociétés</option><option>IR — Impôt sur le revenu</option></select></label><label>Régime d’imposition<select value={draft.taxImposition} onChange={e=>update('taxImposition',e.target.value)}><option>À renseigner</option><option>Réel simplifié — IS</option><option>Réel normal — IS</option></select></label><label>Catégorie fiscale<select value={draft.taxCategory} onChange={e=>update('taxCategory',e.target.value)}>{['Auto-détection','BIC — bénéfices industriels et commerciaux','BNC — bénéfices non commerciaux','BA — bénéfices agricoles','EI — entreprise individuelle','IS — société à l’IS'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Date de création<input type="date" value={draft.companyCreationDate} onChange={e=>{const v=e.target.value;const long=v&&Number(v.slice(5,7))>=7&&draft.taxCategory!=='BNC — bénéfices non commerciaux';setDraft(d=>({...d,companyCreationDate:v,firstFiscalYearType:long?'long_personnalise':'court_31_12',firstFiscalYearEnd:v?`${Number(v.slice(0,4))+(long?1:0)}-12-31`:d.firstFiscalYearEnd}));}}/></label><label>Premier exercice<select value={draft.firstFiscalYearType} onChange={e=>update('firstFiscalYearType',e.target.value)}><option value="court_31_12">Court</option><option value="long_personnalise">Long</option></select></label><label>Clôture du premier exercice<input type="date" value={draft.firstFiscalYearEnd} onChange={e=>update('firstFiscalYearEnd',e.target.value)}/></label>
 </div><EditActions/></div>:<div className="client-detail-grid">{identityFields.map(([label,value])=><div className="client-detail-field" key={label}><span>{label}</span><strong>{value||'Non renseigné'}</strong></div>)}</div>}
 </section>}
 {tab==='exercises'&&<section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Exercices comptables</h3><p>Suivez les périodes de travail du dossier. La tenue comptable reste réalisée dans le logiciel externe du cabinet.</p></div><span className="panel-caption">{exercises.length} EXERCICE(S)</span></div><div className="exercise-reference"><span>Date de clôture de référence</span><strong>{formatDate(client.date_cloture)}</strong><small>Logiciel utilisé : {client.logiciel||'Non renseigné'}</small></div><div className="exercise-form"><h4>{editingExercise?'Modifier un exercice':'Ajouter un exercice'}</h4><div className="client-edit-grid"><label>Année de l’exercice<input type="number" min="1900" max="2200" placeholder="2026" value={exerciseDraft.annee} onChange={e=>setExerciseDraft(v=>({...v,annee:e.target.value}))}/></label><label>Date d’ouverture<input type="date" value={exerciseDraft.dateOuverture} onChange={e=>setExerciseDraft(v=>({...v,dateOuverture:e.target.value}))}/></label><label>Date de clôture<input type="date" value={exerciseDraft.dateCloture} onChange={e=>setExerciseDraft(v=>({...v,dateCloture:e.target.value}))}/></label><label>Statut de suivi<select value={exerciseDraft.statut} onChange={e=>setExerciseDraft(v=>({...v,statut:e.target.value}))}><option value="a_preparer">À préparer</option><option value="en_cours">En cours</option><option value="a_cloturer">À clôturer</option><option value="cloture">Clôturé</option><option value="archive">Archivé</option></select></label></div><label>Observations<textarea rows="2" value={exerciseDraft.notes} onChange={e=>setExerciseDraft(v=>({...v,notes:e.target.value}))} placeholder="Informations utiles sur cet exercice…"/></label>{exerciseError&&<div className="error-message"><AlertTriangle size={14}/>{exerciseError}</div>}{exerciseSuccess&&<div className="success-message"><CheckCircle2 size={14}/>{exerciseSuccess}</div>}<div className="edit-action-buttons"><button className="secondary-button" onClick={resetExercise} disabled={exerciseBusy}>Effacer</button><button className="primary-button" onClick={saveExercise} disabled={exerciseBusy}>{exerciseBusy?<LoaderCircle size={15} className="spin-icon"/>:<Save size={15}/>} {editingExercise?'Enregistrer':'Ajouter l’exercice'}</button></div></div>{exercises.length===0?<EmptyState icon={CalendarRange} title="Aucun exercice enregistré" description="Ajoutez les périodes de référence du dossier. Ces informations servent au pilotage des travaux, pas à la saisie des écritures comptables."/>:<div className="exercise-list">{[...exercises].sort((a,b)=>Number(b.annee)-Number(a.annee)).map(ex=><article className="exercise-row" key={ex.id}><div className="exercise-year"><strong>{ex.annee}</strong><span>{formatDate(ex.dateOuverture)} → {formatDate(ex.dateCloture)}</span></div><span className={`exercise-status exercise-${ex.statut||'en_cours'}`}>{({a_preparer:'À préparer',en_cours:'En cours',a_cloturer:'À clôturer',cloture:'Clôturé',archive:'Archivé'})[ex.statut]||'En cours'}</span><div className="exercise-actions"><button className="icon-button" title="Modifier" onClick={()=>editExercise(ex)}><Pencil size={14}/></button><button className="icon-button danger-icon" title="Supprimer" onClick={()=>deleteExercise(ex.id)}><Trash2 size={14}/></button></div>{ex.notes&&<p className="exercise-notes">{ex.notes}</p>}</article>)}</div>}</section>}
  {tab==='assignments'&&<section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Affectations et responsables</h3><p>Équipe associée au dossier client.</p></div>{!editing&&<button className="secondary-button" onClick={beginEdit}><Pencil size={14}/> Modifier</button>}<span className="panel-caption">ÉQUIPE DOSSIER</span></div>{editing?<div className="client-edit-form"><label>Chef de mission<select value={draft.chefMissionId} onChange={e=>update('chefMissionId',e.target.value)}><option value="">Non affecté</option>{!chefExists&&(client.chefMission||client.expert)&&<option value="__keep__">{client.chefMission||client.expert} (affectation actuelle)</option>}{teamMembers.map(t=><option key={t.id} value={t.id}>{t.nom}{t.email?` · ${t.email}`:''}</option>)}</select></label><label>Collaborateur<select value={draft.collaborateurId} onChange={e=>update('collaborateurId',e.target.value)}><option value="">Non affecté</option>{!collaboratorExists&&(client.collab||client.collaborateurAssistant)&&<option value="__keep__">{client.collab||client.collaborateurAssistant} (affectation actuelle)</option>}{teamMembers.map(t=><option key={t.id} value={t.id}>{t.nom}{t.email?` · ${t.email}`:''}</option>)}</select></label>{teamMembers.length===0&&<p className="detail-note">La liste des collaborateurs n’est pas disponible. Vérifiez les droits de lecture de la table team dans Supabase.</p>}<EditActions/></div>:<div className="assignment-grid"><div className="assignment-card"><span className="assignment-avatar"><UserRoundCog size={17}/></span><div><small>Chef de mission</small><strong>{client.chefMission||client.expert||'Non affecté'}</strong></div></div><div className="assignment-card"><span className="assignment-avatar"><Users size={17}/></span><div><small>Collaborateur</small><strong>{client.collab||client.collaborateurAssistant||'Non affecté'}</strong></div></div></div>}</section>}

  {tab==='tax'&&<section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Fiscalité</h3><p>Obligations fiscales rattachées à ce dossier.</p></div></div><button className="quick-card detail-module-link" onClick={()=>onNavigate('tax')}><span className="quick-icon"><ReceiptText size={17}/></span><span><strong>Suivi annuel</strong><small>Accéder au suivi fiscal</small></span><ArrowRight size={15}/></button><EmptyState icon={ReceiptText} title="Aucune déclaration rattachée" description="Les déclarations de TVA, d'IS, de CFE et leurs échéances apparaîtront ici après connexion aux données fiscales du dossier."/></section>}
  {tab==='documents'&&<section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Documents clients</h3><p>Dossier documentaire rattaché à ce client.</p></div></div><button className="quick-card detail-module-link" onClick={()=>onNavigate('process-documentary')}><span className="quick-icon"><Folder size={17}/></span><span><strong>Ouvrir Contrôle qualité</strong><small>Accéder au dossier documentaire</small></span><ArrowRight size={15}/></button><EmptyState icon={Folder} title="Aucun document disponible dans cette fiche" description="Le dossier permanent et les pièces annuelles se consultent dans la passerelle « Contrôle qualité »."/></section>}
  {tab==='follow'&&<ClientFollowTab client={client} clients={[client]} teamMembers={teamMembers} member={member} session={session}/>}
  {tab==='vault'&&<ClientAccessVault client={client} member={member} session={session} teamMembers={teamMembers}/>}
  {tab==='history'&&<section className="panel client-detail-panel"><div className="panel-heading"><div><h3>Historique des interventions</h3><p>Traçabilité des actions réalisées sur le dossier.</p></div></div><EmptyState icon={History} title="Historique non disponible" description="Le journal des interventions sera alimenté lorsque la traçabilité des actions sera raccordée à la base de données."/></section>}
 </>;
}
const VAULT_CATEGORIES=[['comptabilite','Comptabilité'],['banque','Banque'],['social','Social'],['fiscal','Fiscal'],['autres','Autres plateformes']];
const VAULT_VERIFIER='NOVACAB_CLIENT_ACCESS_VAULT_V1';
const bytesToB64=(bytes)=>{let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary)};
const b64ToBytes=(value)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
async function deriveVaultKey(passphrase,salt){const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(passphrase),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function encryptVaultValue(key,value){const iv=crypto.getRandomValues(new Uint8Array(12));const encoded=new TextEncoder().encode(JSON.stringify(value));const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoded);return {iv:bytesToB64(iv),ciphertext:bytesToB64(new Uint8Array(cipher))};}
async function decryptVaultValue(key,iv,ciphertext){const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64ToBytes(iv)},key,b64ToBytes(ciphertext));return JSON.parse(new TextDecoder().decode(plain));}
function ClientAccessVault({client,member,session,teamMembers}){
 const [config,setConfig]=useState(null),[entries,setEntries]=useState([]),[phrase,setPhrase]=useState(''),[legacy,setLegacy]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [query,setQuery]=useState(''),[categoryFilter,setCategoryFilter]=useState('all'),[editing,setEditing]=useState(null),[showPassword,setShowPassword]=useState(false),[history,setHistory]=useState([]),[showHistory,setShowHistory]=useState(false);
 const [draft,setDraft]=useState({category:'comptabilite',platform:'',username:'',url:'',notes:''});
 const portefeuilleId=member?.portefeuille_id||member?.portefeuilleId;
 const invoke=async(action,extra={})=>{const {data,error:e}=await supabase.functions.invoke('client-access-vault',{body:{action,client_id:String(client.id),portefeuille_id:String(portefeuilleId||''),...extra}});if(e)throw e;if(data?.error)throw new Error(data.error);return data;};
 const reload=async()=>{const data=await invoke('load');setConfig(data.config||{id:'server-vault'});setEntries(data.entries||[]);setLegacy(false);};
 useEffect(()=>{let cancelled=false;async function load(){setLoading(true);setError('');try{try{const data=await invoke('load');if(!cancelled){setConfig(data.config||null);setEntries(data.legacy?(data.rows||[]):(data.entries||[]));setLegacy(Boolean(data.legacy));}}catch(e){if(String(e.message||'').includes('legacy')||String(e.message||'').includes('historiques')){const [{data:cfg,error:ce},{data:rows,error:re}]=await Promise.all([supabase.from('client_access_vaults').select('*').eq('client_id',String(client.id)).maybeSingle(),supabase.from('client_access_credentials').select('id,client_id,portefeuille_id,category,ciphertext,iv,created_by,updated_by,created_at,updated_at').eq('client_id',String(client.id)).order('updated_at',{ascending:false})]);if(ce)throw ce;if(re)throw re;if(!cancelled){setConfig(cfg);setEntries(rows||[]);setLegacy(true);}}else if(String(e.message||'').includes('Function')||String(e.message||'').includes('not found')){throw new Error('La fonction serveur du coffre 0.1.8 doit être déployée dans Supabase.')}else throw e;}}catch(e){if(!cancelled)setError(e.message||'Impossible de charger le coffre.')}finally{if(!cancelled)setLoading(false)}}if(supabase)load();else{setLoading(false);setError('Connexion Supabase non configurée.')}return()=>{cancelled=true}},[client.id]);
 async function createVault(){setBusy(true);setError('');try{await invoke('create');await reload();setNotice('Coffre créé. Le chiffrement est assuré côté serveur.');}catch(e){setError(e.message||'Création impossible.')}finally{setBusy(false)}}
 async function migrateLegacy(){setBusy(true);setError('');try{if(!phrase.trim())throw new Error('Saisissez votre ancienne phrase secrète pour migrer les accès.');const derived=await deriveVaultKey(phrase.trim(),b64ToBytes(config.kdf_salt));const check=await decryptVaultValue(derived,config.verifier_iv,config.verifier_ciphertext);if(check?.check!==VAULT_VERIFIER)throw new Error('Phrase secrète incorrecte.');const migrated=[];for(const row of entries){const value=await decryptVaultValue(derived,row.iv,row.ciphertext);migrated.push({id:row.id,value:{...value}});}await invoke('migrate_legacy',{entries:migrated});setPhrase('');await reload();setNotice('Migration terminée. Le coffre fonctionne maintenant sans phrase secrète.');}catch(e){setError(e.message||'Migration impossible.')}finally{setBusy(false)}}
 function resetDraft(){setDraft({category:'comptabilite',platform:'',username:'',url:'',notes:''});setEditing(null)}
 async function saveEntry(){setError('');setNotice('');if(!draft.platform.trim()){setError('Renseignez le nom de la plateforme.');return}setBusy(true);try{await invoke('save',{id:editing||undefined,entry:{...draft,platform:draft.platform.trim(),username:draft.username.trim(),url:draft.url.trim(),notes:draft.notes.trim()}});await reload();setNotice(editing?'Accès modifié.':'Accès ajouté.');resetDraft();}catch(e){setError(e.message||'Enregistrement impossible.')}finally{setBusy(false)}}
 function editEntry(entry){setDraft({category:entry.category||'autres',platform:entry.platform||'',username:entry.username||'',url:entry.url||'',notes:entry.notes||''});setEditing(entry.id);setNotice('');setError('')}
 async function deleteEntry(entry){if(!window.confirm(`Supprimer l’accès « ${entry.platform} » ?`))return;setBusy(true);setError('');try{await invoke('delete',{id:entry.id});await reload();setNotice('Accès supprimé.')}catch(e){setError(e.message||'Suppression impossible.')}finally{setBusy(false)}}
 async function copyValue(value,eventType,id){try{await navigator.clipboard.writeText(value||'');await invoke('audit',{event_type:eventType,credential_id:id});setNotice('Copié dans le presse-papiers.')}catch{setError('Copie impossible ou journalisation indisponible.')}}
 async function loadHistory(){setError('');try{const data=await invoke('history');setHistory(data.history||[]);setShowHistory(v=>!v)}catch(e){setError(e.message||'Historique indisponible.')}}
 const visible=entries.filter(e=>(categoryFilter==='all'||e.category===categoryFilter)&&`${e.platform||''} ${e.username||''} ${e.url||''} ${e.notes||''}`.toLowerCase().includes(query.toLowerCase()));
 const dateTime=v=>v?new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short'}).format(new Date(v)):'—';
 return <section className="panel client-detail-panel vault-panel"><div className="panel-heading"><div><h3><KeyRound size={17}/> Coffre sécurisé des accès</h3><p>Métadonnées chiffrées AES-256-GCM côté serveur · aucun mot de passe n’est enregistré.</p></div><span className="panel-caption">AES-256-GCM</span></div>
 {error&&<div className="inline-error"><AlertTriangle size={15}/>{error}</div>}{notice&&<div className="success-message"><CheckCircle2 size={15}/>{notice}</div>}
 {loading?<div className="vault-empty">Chargement du coffre…</div>:!config?<div className="vault-lock-card"><span className="vault-lock-icon"><Lock size={22}/></span><h4>Aucun coffre n’a encore été créé</h4><p>Tout collaborateur autorisé sur ce dossier peut créer et gérer le coffre.</p><button className="primary-button" disabled={busy} onClick={createVault}>{busy?'Création…':'Créer le coffre'}</button></div>:legacy?<div className="vault-lock-card"><span className="vault-lock-icon"><ShieldCheck size={22}/></span><h4>Migration du coffre 0.1.7</h4><p>Une dernière saisie de l’ancienne phrase secrète est nécessaire pour déchiffrer localement les anciennes entrées et les rechiffrer sur le serveur. Elle ne sera pas conservée.</p><label>Ancienne phrase secrète<input type="password" autoComplete="current-password" value={phrase} onChange={e=>setPhrase(e.target.value)} onKeyDown={e=>e.key==='Enter'&&migrateLegacy()} /></label><button className="primary-button" disabled={busy||!phrase} onClick={migrateLegacy}>{busy?'Migration…':'Migrer et supprimer la phrase secrète'}</button></div>:<>
 <div className="vault-toolbar"><span className="vault-unlocked"><i/> Coffre accessible</span></div>
 <div className="vault-editor"><h4>{editing?'Modifier un accès':'Ajouter un accès'}</h4><div className="vault-form-grid"><label>Catégorie<select value={draft.category} onChange={e=>setDraft(d=>({...d,category:e.target.value}))}>{VAULT_CATEGORIES.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><label>Nom de la plateforme<input value={draft.platform} onChange={e=>setDraft(d=>({...d,platform:e.target.value}))} placeholder="Ex. Qonto, Quadra, impots.gouv.fr"/></label><label>Identifiant<input value={draft.username} onChange={e=>setDraft(d=>({...d,username:e.target.value}))} autoComplete="off"/></label><label>Adresse de connexion<input type="url" value={draft.url} onChange={e=>setDraft(d=>({...d,url:e.target.value}))} placeholder="https://…"/></label><label className="vault-notes">Notes<textarea value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))} rows="2"/></label></div><div className="vault-editor-actions"><button className="secondary-button" onClick={resetDraft} disabled={busy}>Annuler</button><button className="primary-button" onClick={saveEntry} disabled={busy}>{busy?'Enregistrement…':<><Plus size={14}/> {editing?'Enregistrer les modifications':'Ajouter cet accès'}</>}</button></div></div>
 <div className="vault-list-toolbar"><div className="search-box"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un accès…"/></div><select value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="all">Toutes les catégories</option>{VAULT_CATEGORIES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
 {visible.length===0?<div className="vault-empty">{entries.length?'Aucun accès ne correspond à la recherche.':'Aucun accès enregistré dans ce coffre.'}</div>:<div className="vault-entry-list">{visible.map(entry=><article className="vault-entry" key={entry.id}><div className="vault-entry-main"><span className="vault-category">{VAULT_CATEGORIES.find(c=>c[0]===entry.category)?.[1]||'Autres plateformes'}</span><strong>{entry.platform}</strong><span className="vault-username">{entry.username}</span>{entry.url&&/^https?:\/\//i.test(entry.url)&&<a href={entry.url} target="_blank" rel="noreferrer">Ouvrir la plateforme <ArrowRight size={12}/></a>}{entry.notes&&<p>{entry.notes}</p>}<small>Ajouté par {entry.created_by===session?.user?.id?'vous':(teamMembers.find(t=>t.auth_user_id===entry.created_by)?.nom||'un collaborateur')} · Modifié le {dateTime(entry.updated_at)}</small></div><div className="vault-entry-actions"><button className="icon-button" title="Copier l’identifiant" onClick={()=>copyValue(entry.username,'credential.username_copied',entry.id)}><Copy size={14}/><span>Identifiant</span></button><button className="icon-button" title="Modifier" onClick={()=>editEntry(entry)}><Pencil size={14}/></button><button className="icon-button danger-icon" title="Supprimer" onClick={()=>deleteEntry(entry)}><Trash2 size={14}/></button></div></article>)}</div>}
 <div className="vault-footer"><span>{entries.length} accès enregistré(s)</span><button className="text-button" onClick={loadHistory}><History size={13}/> {showHistory?'Masquer':'Voir'} le journal des activités</button></div>{showHistory&&<div className="vault-history">{history.length===0?<p>Aucune activité enregistrée.</p>:history.map(item=><div key={item.id}><span>{item.event_type.replaceAll('.',' · ').replaceAll('_',' ')}</span><small>{dateTime(item.created_at)} · {item.actor_id===session?.user?.id?'Vous':`Utilisateur ${String(item.actor_id).slice(0,8)}`}</small></div>)}</div>}
 </>}
 <p className="vault-security-note"><ShieldCheck size={14}/> AES-256-GCM · Clé dérivée côté serveur · aucun code ni phrase secrète pour ouvrir le coffre · journal des opérations.</p></section>
}

function makeClientDraft(client,teamMembers=[]){
 const rawDate=String(client.date_cloture||'').trim();
 const dateValue=/^\d{4}-\d{2}-\d{2}/.test(rawDate)?rawDate.slice(0,10):/^\d{2}\/\d{2}\/\d{4}$/.test(rawDate)?`${rawDate.slice(6,10)}-${rawDate.slice(3,5)}-${rawDate.slice(0,2)}`:'';
 const chefId=client.chefMission_id==null?'':String(client.chefMission_id);
 const collaboratorId=client.collaborateur_id==null?'':String(client.collaborateur_id);
 const chefValue=chefId?(teamMembers.some(t=>String(t.id)===chefId)?chefId:'__keep__'):(client.chefMission?'__keep__':'');
 const collaboratorValue=collaboratorId?(teamMembers.some(t=>String(t.id)===collaboratorId)?collaboratorId:'__keep__'):(client.collab?'__keep__':'');
 return {nom:client.nom||client.raison_sociale||'',sharepointUrl:client.raw_data?.sharepointUrl||client.raw_data?.sharepoint_url||'',siren:client.siren||'',siret:client.siret||'',logiciel:client.logiciel||'',date_cloture:dateValue,statut_dossier:client.statut_dossier||'actif',formeJuridique:client.raw_data?.formeJuridique||client.raw_data?.legalForm||'',capital:client.raw_data?.capital||'',nafCode:client.raw_data?.nafCode||client.raw_data?.codeNaf||'',activity:client.raw_data?.activity||'',sector:client.raw_data?.sector||'',taxRegime:client.raw_data?.taxRegime||'',taxImposition:client.raw_data?.taxImposition||'À renseigner',taxCategory:client.raw_data?.taxCategory||'Auto-détection',companyCreationDate:client.raw_data?.companyCreationDate||'',firstFiscalYearType:client.raw_data?.firstFiscalYearType||'court_31_12',firstFiscalYearEnd:client.raw_data?.firstFiscalYearEnd||'',chefMissionId:chefValue,collaborateurId:collaboratorValue};
}


function PlanningPage({clients,teamMembers,member,session}){
 const localDate=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const today=()=>localDate(new Date());
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [historyTaskId,setHistoryTaskId]=useState(''),[taskHistory,setTaskHistory]=useState([]),[historyLoading,setHistoryLoading]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [view,setView]=useState('liste'),[month,setMonth]=useState(()=>new Date());
 const [query,setQuery]=useState(''),[statusFilter,setStatusFilter]=useState('all'),[assigneeFilter,setAssigneeFilter]=useState('all');
 const emptyDraft=()=>({id:null,nom:'',categorie:'Production',client_id:'',responsable_id:member?.id||'',statut:'a_faire',priorite:'normale',date_echeance:today(),heure_debut:'',duree_minutes:'',commentaire:'',element_attendu:'',recurrence:'',recurrence_fin:''});
 const [draft,setDraft]=useState(emptyDraft),[showForm,setShowForm]=useState(false);
 const clientName=id=>clients.find(c=>String(c.id)===String(id))?.nom||'Tâche transversale';
 const memberName=id=>teamMembers.find(t=>String(t.id)===String(id))?.nom||'Non affectée';
 const load=async()=>{
  if(!supabase){setError('Connexion Supabase indisponible.');setLoading(false);return;}
  if(!member?.portefeuille_id){setRows([]);setLoading(false);return;}
  setLoading(true);setError('');
  try{setRows(await fetchSharedTasks(member.portefeuille_id));}
  catch(e){setError(`Chargement du planning partagé impossible : ${e.message}`);}
  finally{setLoading(false);}
 };
 useEffect(()=>{load();},[member?.portefeuille_id]);
 const activeRows=rows.filter(r=>!r.date_archivage);
 const pending=activeRows.filter(r=>!['termine','annulee'].includes(r.statut));
 const overdue=pending.filter(r=>r.date_echeance&&r.date_echeance<today());
 const dueSoon=pending.filter(r=>r.date_echeance&&r.date_echeance>=today()&&r.date_echeance<=localDate(new Date(new Date().setDate(new Date().getDate()+7))));
 const visible=activeRows.filter(r=>{
  const q=query.trim().toLocaleLowerCase('fr');
  const matches=!q||[r.nom,r.categorie,r.commentaire,clientName(r.client_id),memberName(r.responsable_id||r.assignee_id)].some(v=>String(v||'').toLocaleLowerCase('fr').includes(q));
  return matches&&(statusFilter==='all'||r.statut===statusFilter)&&(assigneeFilter==='all'||String(r.responsable_id||r.assignee_id||'')===assigneeFilter);
 }).sort((a,b)=>String(a.date_echeance||'9999').localeCompare(String(b.date_echeance||'9999')));
 const monthStart=new Date(month.getFullYear(),month.getMonth(),1);
 const offset=(monthStart.getDay()+6)%7;
 const daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 const calendarCells=[...Array(offset).fill(null),...Array.from({length:daysInMonth},(_,i)=>i+1)];
 while(calendarCells.length%7)calendarCells.push(null);
 const dateKey=day=>`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
 const monthRows=day=>visible.filter(r=>r.date_echeance===dateKey(day));
 const openNew=()=>{setDraft(emptyDraft());setError('');setNotice('');setShowForm(true);};
 const openEdit=row=>{setDraft({id:row.id,nom:row.nom||'',categorie:row.categorie||'Production',client_id:row.client_id||'',responsable_id:row.responsable_id||row.assignee_id||member?.id||'',statut:row.statut||'a_faire',priorite:row.priorite||'normale',date_echeance:row.date_echeance||'',heure_debut:row.heure_debut||'',duree_minutes:row.duree_minutes??'',commentaire:row.commentaire||'',element_attendu:row.element_attendu||'',recurrence:row.recurrence||'',recurrence_fin:row.recurrence_fin||''});setError('');setNotice('');setShowForm(true);};
 const save=async e=>{
  e.preventDefault();if(!supabase)return;
  if(!member?.portefeuille_id){setError('Aucun portefeuille Novacab associé à cette session.');return;}
  if(!draft.client_id&&!draft.responsable_id){setError('Pour une tâche transversale, veuillez désigner un collaborateur responsable.');return;}
  if(!draft.nom.trim()){setError('Indiquez l’intitulé de la tâche.');return;}
  setSaving(true);setError('');setNotice('');
  try{
   const saved=await saveSharedTask({draft,portefeuilleId:member.portefeuille_id,actorId:session?.user?.id||null,sortOrder:rows.length});
   setRows(prev=>draft.id?prev.map(r=>r.id===draft.id?saved:r):[saved,...prev]);
   setShowForm(false);setNotice(draft.id?'Tâche mise à jour et partagée.':'Tâche créée et partagée avec Novacab Process.');
  }catch(e){
   if(e.taskSaved){await load();setNotice(e.message);}
   else setError(`Enregistrement de la tâche impossible : ${e.message}`);
  }finally{setSaving(false);}
 };
 const setStatus=async(row,status)=>{
  try{const updated=await updateSharedTaskStatus(row,status,session?.user?.id||null);setRows(prev=>prev.map(r=>r.id===row.id?updated:r));}
  catch(e){if(e.taskSaved){await load();setNotice(e.message);}else setError(`Mise à jour impossible : ${e.message}`);}
 };
 const archive=async row=>{
  try{await archiveSharedTask(row,session?.user?.id||null);setRows(prev=>prev.filter(r=>r.id!==row.id));setNotice('Tâche archivée. Son historique est conservé.');}
  catch(e){if(e.taskSaved){await load();setNotice(e.message);}else setError(`Archivage impossible : ${e.message}`);}
 };
 const toggleTaskHistory=async row=>{
  if(historyTaskId===row.id){setHistoryTaskId('');setTaskHistory([]);return;}
  setHistoryTaskId(row.id);setHistoryLoading(true);setTaskHistory([]);
  const {data,error:e}=await supabase.from('novacab_mission_events').select('id,event_type,description,payload,created_at').eq('task_id',row.id).eq('portefeuille_id',String(member?.portefeuille_id)).order('created_at',{ascending:false});
  if(e)setError(`Lecture de l’historique impossible : ${e.message}`);else setTaskHistory(data||[]);
  setHistoryLoading(false);
 };
 const monthLabel=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric'}).format(month);
 return <>
  <PageHeading eyebrow="PILOTAGE DE LA PRODUCTION" title="Planning & Échéances" description="Planifiez les travaux du cabinet, affectez les collaborateurs et maîtrisez les échéances." action={<button className="primary-button" onClick={openNew}><Plus size={15}/> Nouvelle tâche</button>}/>
  {error&&<div className="inline-error"><AlertTriangle size={16}/>{error}</div>}{notice&&<div className="success-message"><CheckCircle2 size={15}/>{notice}</div>}
  <div className="stats-grid planning-stats">
   <Stat icon={ListChecks} label="Tâches actives" value={loading?'…':pending.length} detail="À réaliser ou en cours" tone="blue"/>
   <Stat icon={AlertTriangle} label="En retard" value={loading?'…':overdue.length} detail="Échéance dépassée" tone="rose"/>
   <Stat icon={CalendarDays} label="À échéance sous 7 jours" value={loading?'…':dueSoon.length} detail="À anticiper" tone="violet"/>
   <Stat icon={CheckCircle2} label="Terminées" value={loading?'…':activeRows.filter(r=>r.statut==='termine').length} detail="Sur les tâches actives" tone="green"/>
  </div>
  {showForm&&<form className="panel planning-form" onSubmit={save}>
   <div className="panel-heading"><div><h3>{draft.id?'Modifier la tâche':'Créer une tâche'}</h3><p>Les droits d'accès restent contrôlés par les politiques Supabase du cabinet.</p></div><button type="button" className="icon-button" onClick={()=>setShowForm(false)}><X size={16}/></button></div>
   <div className="planning-form-grid">
    <label className="planning-span-2">Intitulé de la tâche<input required maxLength="180" value={draft.nom} onChange={e=>setDraft({...draft,nom:e.target.value})} placeholder="Ex. Préparer la déclaration de TVA"/></label>
    <label>Client / dossier<select value={draft.client_id} onChange={e=>setDraft({...draft,client_id:e.target.value})}><option value="">Tâche transversale</option>{clients.map(c=><option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
    <label>Catégorie<select value={draft.categorie} onChange={e=>setDraft({...draft,categorie:e.target.value})}>{['Production','Révision','TVA','Fiscalité','Bilan','Social','Juridique','Administratif','Autre'].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Responsable<select value={draft.responsable_id} onChange={e=>setDraft({...draft,responsable_id:e.target.value})}><option value="">Non affecté</option>{teamMembers.map(t=><option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>
    <label>Échéance<input type="date" value={draft.date_echeance} onChange={e=>setDraft({...draft,date_echeance:e.target.value})}/></label>
    <label>Heure de début<input type="time" value={draft.heure_debut} onChange={e=>setDraft({...draft,heure_debut:e.target.value})}/></label>
    <label>Durée estimée (minutes)<input type="number" min="0" step="5" value={draft.duree_minutes} onChange={e=>setDraft({...draft,duree_minutes:e.target.value})} placeholder="Ex. 60"/></label>
    <label>Priorité<select value={draft.priorite} onChange={e=>setDraft({...draft,priorite:e.target.value})}><option value="faible">Faible</option><option value="normale">Normale</option><option value="haute">Haute</option><option value="urgente">Urgente</option></select></label>
    <label>Statut<select value={draft.statut} onChange={e=>setDraft({...draft,statut:e.target.value})}><option value="a_faire">À faire</option><option value="en_cours">En cours</option><option value="termine">Terminé</option><option value="bloque">Bloqué</option><option value="annulee">Annulée</option></select></label>
    <label>Récurrence<select value={draft.recurrence} onChange={e=>setDraft({...draft,recurrence:e.target.value})}><option value="">Aucune</option><option value="hebdomadaire">Hebdomadaire</option><option value="mensuelle">Mensuelle</option><option value="trimestrielle">Trimestrielle</option><option value="annuelle">Annuelle</option></select></label>
    <label>Fin de récurrence<input type="date" value={draft.recurrence_fin} onChange={e=>setDraft({...draft,recurrence_fin:e.target.value})}/></label>
    <label className="planning-span-2">Élément attendu<input value={draft.element_attendu} onChange={e=>setDraft({...draft,element_attendu:e.target.value})} placeholder="Document ou information à recevoir"/></label>
    <label className="planning-span-2">Commentaire / consignes<textarea rows="3" value={draft.commentaire} onChange={e=>setDraft({...draft,commentaire:e.target.value})} placeholder="Précisions utiles pour le collaborateur…"/></label>
   </div>
   <div className="edit-action-buttons"><button type="button" className="secondary-button" onClick={()=>setShowForm(false)}>Annuler</button><button className="primary-button" disabled={saving}>{saving?'Enregistrement…':draft.id?'Enregistrer les modifications':'Créer la tâche'}</button></div>
  </form>}
  <section className="panel planning-board">
   <div className="planning-toolbar"><div className="planning-view-switch"><button className={view==='liste'?'on':''} onClick={()=>setView('liste')}><ListChecks size={14}/> Liste</button><button className={view==='calendrier'?'on':''} onClick={()=>setView('calendrier')}><CalendarDays size={14}/> Calendrier</button></div><div className="planning-filters"><div className="search-box"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher une tâche, un client…"/></div><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">Tous les statuts</option><option value="a_faire">À faire</option><option value="en_cours">En cours</option><option value="bloque">Bloqué</option><option value="termine">Terminé</option><option value="annulee">Annulée</option></select><select value={assigneeFilter} onChange={e=>setAssigneeFilter(e.target.value)}><option value="all">Tous les collaborateurs</option>{teamMembers.map(t=><option key={t.id} value={t.id}>{t.nom}</option>)}</select></div></div>
   {view==='calendrier'?<div className="planning-calendar"><div className="calendar-month-head"><button className="secondary-button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><ChevronRight className="calendar-prev" size={15}/></button><strong>{monthLabel}</strong><button className="secondary-button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><ChevronRight size={15}/></button></div><div className="calendar-grid">{['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(d=><div className="calendar-weekday" key={d}>{d}</div>)}{calendarCells.map((day,i)=><div className={`calendar-day ${day&&dateKey(day)===today()?'is-today':''}`} key={`${day||'blank'}-${i}`}>{day&&<><span className="calendar-day-number">{day}</span><div className="calendar-day-tasks">{monthRows(day).slice(0,3).map(r=><button key={r.id} className={`calendar-task priority-${r.priorite}`} onClick={()=>openEdit(r)} title={r.nom}>{r.nom}</button>)}{monthRows(day).length>3&&<small>+{monthRows(day).length-3} autres</small>}</div></>}</div>)}</div></div>:<div className="planning-task-list">{loading?<div className="attention-empty">Chargement des tâches…</div>:visible.length===0?<div className="attention-empty"><div className="empty-icon"><CalendarDays size={19}/></div><strong>Aucune tâche à afficher</strong><span>Créez une tâche ou modifiez vos filtres pour commencer.</span></div>:visible.map(r=><article className={`planning-task-row ${r.statut==='termine'?'is-complete':''}`} key={r.id}><div className={`planning-priority-dot priority-${r.priorite}`}/><div className="planning-task-main"><strong>{r.nom}</strong><div className="planning-task-meta"><span>{clientName(r.client_id)}</span><span>{memberName(r.responsable_id||r.assignee_id)}</span><span>{r.categorie||'Sans catégorie'}</span></div></div><div className="planning-task-date"><strong>{formatDate(r.date_echeance)}</strong>{r.heure_debut&&<small>{String(r.heure_debut).slice(0,5)}</small>}</div><span className={`planning-status status-${r.statut}`}>{({a_faire:'À faire',en_cours:'En cours',termine:'Terminé',bloque:'Bloqué',annulee:'Annulée'})[r.statut]||r.statut}</span><div className="planning-row-actions"><button className="icon-button" title="Historique" aria-label={`Historique ${r.nom}`} onClick={()=>toggleTaskHistory(r)}><History size={14}/></button><button className="icon-button" title="Modifier" onClick={()=>openEdit(r)}><Pencil size={14}/></button>{!['termine','annulee'].includes(r.statut)&&<button className="icon-button" title="Marquer comme terminé" onClick={()=>setStatus(r,'termine')}><CheckCircle2 size={14}/></button>}<button className="icon-button" title="Archiver" onClick={()=>archive(r)}><Archive size={14}/></button></div>{historyTaskId===r.id&&<div style={{gridColumn:"1/-1",borderTop:"1px solid var(--border,#ebe9e5)",paddingTop:10,marginTop:6}}><strong style={{fontSize:12}}>Historique de la tâche</strong>{historyLoading?<p className="muted">Chargement…</p>:taskHistory.length===0?<p className="muted">Aucun événement enregistré.</p>:taskHistory.map(ev=><div key={ev.id} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"5px 0",fontSize:12}}><span>{ev.description}</span><time>{new Date(ev.created_at).toLocaleString("fr-FR")}</time></div>)}</div>}</article>)}</div>}
   <div className="planning-board-footer"><span>{visible.length} tâche(s) affichée(s)</span><button className="text-button" onClick={load}><History size={13}/> Actualiser</button></div>
  </section>
  <div className="detail-note"><ShieldCheck size={15}/> Les tâches, les clients et les collaborateurs affichés dépendent des autorisations RLS de votre compte. L’archivage conserve les données dans la base. La récurrence est enregistrée comme paramètre ; la génération automatique des occurrences sera ajoutée ultérieurement.</div>
 </>;
}



const TAX_TYPES=[
 ['ca3','TVA — CA3'],['ca12','TVA — CA12'],['des','TVA — DES'],['etat_recapitulatif','TVA — État récapitulatif'],['oss','TVA — OSS / IOSS'],
 ['is_acompte','IS — Acompte'],['is_solde','IS — Solde'],['contribution_is','Contribution sociale sur l’IS'],['ir_acompte','IR — Acompte'],['ir_solde','IR — Solde'],
 ['cfe','CFE'],['cvae','CVAE'],['ifer','IFER'],['taxe_fonciere','Taxe foncière'],
 ['taxe_essieu','Taxe à l’essieu'],['taxe_salaires','Taxe sur les salaires'],['pas','Prélèvement à la source'],['taxe_apprentissage','Taxe d’apprentissage'],
 ['rcm','Revenus de capitaux mobiliers (RCM)'],['tgap','Taxe générale sur les activités polluantes (TGAP)'],['accises_energetiques','Accises sur énergies'],['taxe_conventions_assurances','Taxe sur conventions d’assurances'],
 ['tvvi','Taxe sur la valeur vénale des immeubles (TVVI)'],['taxe_sejour','Taxe de séjour'],['taxes_vehicules','Taxes sur les véhicules de tourisme'],['autre','Autres obligations fiscales']
];
const TAX_SECTIONS=[
 {id:'all',label:'Toutes les obligations',types:TAX_TYPES.map(x=>x[0]),icon:LayoutDashboard},
 {id:'tva',label:'TVA',types:['ca3','ca12','des','etat_recapitulatif','oss'],icon:ReceiptText},
 {id:'impots',label:'Impôts directs',types:['is_acompte','is_solde','contribution_is','ir_acompte','ir_solde'],icon:Landmark},
 {id:'local',label:'Taxes locales',types:['cfe','cvae','ifer','taxe_fonciere','tvvi'],icon:House},
 {id:'specific',label:'Taxes spécifiques',types:['taxe_essieu','taxe_salaires','pas','taxe_apprentissage','rcm','tgap','accises_energetiques','taxe_conventions_assurances'],icon:Scale},
 {id:'autres',label:'Autres taxes',types:['taxe_sejour','taxes_vehicules','autre'],icon:FileText}
];
const TAX_STATUSES={a_preparer:'À préparer',en_preparation:'En préparation',a_controler:'À contrôler',validee:'Validée',transmise:'Transmise',paiement_suivi:'Paiement suivi',cloturee:'Clôturée'};
function vatWorkflowState(row, today) {
 if (!row) return '';
 const raw = String(row.workflow_status || row.legacy_status || '').toUpperCase();
 if (['FAIT','CONTROLE','NON_VALIDE','OK','NA'].includes(raw)) return raw;
 if (row.statut === 'en_preparation') return 'FAIT';
 if (row.statut === 'a_controler') return row.workflow_commentaire || row.commentaire ? 'NON_VALIDE' : 'FAIT';
 if (row.statut === 'validee') return 'CONTROLE';
 if (['transmise','paiement_suivi','cloturee'].includes(row.statut)) return 'OK';
 if (row.date_echeance && row.date_echeance < today) return 'RETARD';
 return '';
}
function vatWorkflowLabel(status) {
 return ({'':'·',RETARD:'Retard',FAIT:'Fait',CONTROLE:'Contrôlé et validé',NON_VALIDE:'Non validé',OK:'Validé',NA:'N/A'})[status] || status;
}
function vatWorkflowClass(status) {
 return ({'':'vat-cell-empty',RETARD:'vat-cell-late',FAIT:'vat-cell-review',CONTROLE:'vat-cell-progress',NON_VALIDE:'vat-cell-nonvalidated',OK:'vat-cell-valid',NA:'vat-cell-empty'})[status] || 'vat-cell-pending';
}

function VatMonthlyMatrix({clients,rows,year,setYear,teamMembers,onOpenClient,onCellClick,onWorkflowChange,onSaveClientSettings,loading,savingId}) {
 const [regimeFilter,setRegimeFilter]=useState('all'),[dayFilter,setDayFilter]=useState('all'),[sort,setSort]=useState('az'),[collabFilter,setCollabFilter]=useState('all');
 const [reviewCell,setReviewCell]=useState(null),[correctionPanel,setCorrectionPanel]=useState(null),[settingsDraft,setSettingsDraft]=useState({}),[savingSettings,setSavingSettings]=useState(''),[settingsError,setSettingsError]=useState('');
 const today=vatLocalDateKey();
 const vatRows=rows.filter(r=>['ca3','ca12'].includes(String(r.type).toLowerCase()));
 const normalizeVatRegime=value=>{
  const raw=String(value||'').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_-]+/g,' ').replace(/[—–]/g,' ').replace(/\s+/g,' ').trim();
  if(!raw||raw.includes('A RENSEIGNER')||raw.includes('NON RENSEIGNE'))return '';
  if(raw==='CA3'||raw.includes('CA3')||raw.includes('REEL NORMAL')||raw.includes('REEL MENSUEL')||raw.includes('REEL TRIMESTRIEL'))return 'CA3';
  if(raw==='CA12'||raw.includes('CA12')||raw.includes('REEL SIMPLIFIE'))return 'CA12';
  if(raw.includes('NON SOUMIS')||raw.includes('HORS CHAMP'))return 'NON-SOUMIS';
  if(raw.includes('FRANCHISE')||raw==='NON APPLICABLE')return 'FRANCHISE-NON SOUMIS';
  return '';
 };
 const clientRows=clients.filter(c=>!c.isArchived).map(c=>{
  const legacy={...(c.data&&typeof c.data==='object'?c.data:{}),...(c.raw_data&&typeof c.raw_data==='object'?c.raw_data:{})};
  const declarations=vatRows.filter(r=>String(r.client_id)===String(c.id)&&vatDeclarationExercise(r)===Number(year));
  const allForClient=vatRows.filter(r=>String(r.client_id)===String(c.id));
  const resolvedRegime=normalizeVatRegime(legacy.tvaRegime)||normalizeVatRegime(declarations[0]?.type)||normalizeVatRegime(allForClient[0]?.type);
  const dueDate=(declarations.find(r=>r.date_echeance)||allForClient.find(r=>r.date_echeance)||{}).date_echeance;
  const day=(!resolvedRegime||resolvedRegime==='FRANCHISE-NON SOUMIS'||resolvedRegime==='NON-SOUMIS')?null:(Number(legacy.tvaExig)||Number(dueDate?.slice(8,10))||(resolvedRegime==='CA12'?3:20));
  const regimeSource=String(legacy.tvaRegime||legacy.vat_regime||legacy.vatRegime||'').toLowerCase();
  const periodicitySource=String(legacy.tvaPeriodicite||legacy.vat_periodicity||legacy.vatPeriodicity||'').toLowerCase();
  const periodicity=(periodicitySource.startsWith('trimes')||regimeSource.includes('trimestriel'))?'trimestrielle':'mensuelle';
  const owner=legacy.collaborateur_id||legacy.responsable_id||declarations[0]?.responsable_id||allForClient[0]?.responsable_id||'';
  return {client:c,regime:resolvedRegime,day,periodicity,owner,declarations,legacy};
 }); // Conserver tous les dossiers actifs, même si leur régime TVA est absent ou historique.
 const collaboratorOptions=useMemo(()=>buildVatCollaboratorOptions(clientRows,teamMembers||[]),[clientRows,teamMembers]);
 const collaboratorIds=collaboratorOptions.map(option=>option.id).join('|');
 const hasUnassignedVatRows=filterVatRowsByCollaborator(clientRows,'unassigned',teamMembers||[]).length>0;
 useEffect(()=>{
  if(collabFilter==='unassigned'&&!hasUnassignedVatRows)setCollabFilter('all');
  else if(collabFilter!=='all'&&collabFilter!=='unassigned'&&!collaboratorOptions.some(option=>option.id===String(collabFilter)))setCollabFilter('all');
 },[collabFilter,collaboratorIds,hasUnassignedVatRows]);
 const regimeMatches=(x)=>filterVatRowsByCollaborator([x],collabFilter,teamMembers||[]).length>0&&(regimeFilter==='all'
  ||(regimeFilter==='CA3_MENSUELLE'&&x.regime==='CA3'&&x.periodicity==='mensuelle')
  ||(regimeFilter==='CA3_TRIMESTRIELLE'&&x.regime==='CA3'&&x.periodicity==='trimestrielle')
  ||(regimeFilter==='CA12'&&x.regime==='CA12')
  ||(regimeFilter==='FRANCHISE'&&x.regime==='FRANCHISE-NON SOUMIS')||(regimeFilter==='NON_SOUMIS'&&x.regime==='NON-SOUMIS')
  ||(regimeFilter==='UNCONFIGURED'&&!x.regime));
 const visible=clientRows.filter(x=>regimeMatches(x)&&(dayFilter==='all'||Number(x.day)===Number(dayFilter)))
  .sort((a,b)=>sort==='az'?a.client.nom.localeCompare(b.client.nom,'fr'):sort==='za'?b.client.nom.localeCompare(a.client.nom,'fr'):((a.day||99)-(b.day||99)));
 const getMonthRow=(x,m)=>{
  if(!x.regime||x.regime==='FRANCHISE-NON SOUMIS'||x.regime==='NON-SOUMIS')return null;
  if(x.regime==='CA12'&&m!==4)return null;
  if(x.regime==='CA3'&&x.periodicity==='trimestrielle'&&!VAT_QUARTER_END_MONTHS.includes(m))return null;
  const current=x.declarations.filter(r=>String(r.type).toLowerCase()===x.regime.toLowerCase()&&vatDeclarationMonth(r)===m)
   .sort((a,b)=>String(a.date_echeance||'').localeCompare(String(b.date_echeance||'')))[0];
  if(current)return {...current,date_echeance:current.date_echeance||vatDueDate({...x.legacy,tvaExig:x.day},x.regime,m,year)};
  const month=VAT_MONTHS[m],legacyStatus=vatYearScopedLegacyStatus(x.legacy?.tvaMois,year,month,m);
  const legacyMap={OK:'OK',FAIT:'FAIT',CONTROLE:'CONTROLE',NON_VALIDE:'NON_VALIDE',NA:'NA'};
  const due=vatDueDate({...x.legacy,tvaExig:x.day},x.regime,m,year);
  return {id:null,client_id:x.client.id,type:x.regime.toLowerCase(),period_label:x.regime==='CA12'?`Exercice ${year}`:`${month} ${year}`,
   date_debut:`${year}-${String(m+1).padStart(2,'0')}-01`,date_fin:x.regime==='CA12'?vatIsoDate(year,11,31):vatIsoDate(year,m,new Date(year,m+1,0).getDate()),
   date_echeance:due,statut:'a_preparer',workflow_status:legacyMap[legacyStatus]||null,legacy_status:legacyStatus,
   workflow_commentaire:x.legacy?.tvaControle?.[month]?.commentaire||''};
 };
 const clickCell=(x,m,row)=>{
  const status=vatWorkflowState(row,today);
  if(status==='FAIT'){setReviewCell({clientId:x.client.id,month:m});return;}
  if(status==='CONTROLE'){onWorkflowChange(x.client,m,row,'OK');return;}
  if(status==='NON_VALIDE'){setCorrectionPanel({client:x.client,month:m,row,initial:row.workflow_commentaire||row.commentaire||'',existing:true});return;}
  if(status==='OK'){setReviewCell({clientId:x.client.id,month:m,status:'OK'});return;}
  if(status==='NA')return;
  onCellClick(x.client,m,row,'FAIT');
 };
 const saveSettings=async x=>{
  const draft=settingsDraft[x.client.id]||{regime:x.regime,day:x.day??'',periodicity:x.periodicity};
  const franchise=draft.regime==='FRANCHISE-NON SOUMIS'||draft.regime==='NON-SOUMIS';
  const day=franchise?null:Math.min(31,Math.max(1,Number(draft.day)||(draft.regime==='CA12'?3:20)));
  setSavingSettings(String(x.client.id));setSettingsError('');
  try{await onSaveClientSettings(x.client,{regime:draft.regime,day,periodicity:franchise?'sans objet':draft.regime==='CA12'?'annuelle':draft.periodicity});setSettingsDraft(v=>{const n={...v};delete n[x.client.id];return n;});}
  catch(e){setSettingsError(e.message||'Enregistrement des paramètres impossible.');}
  finally{setSavingSettings('');}
 };
 const statusCounts=visible.reduce((acc,x)=>{VAT_MONTHS.forEach((_,i)=>{const r=getMonthRow(x,i);if(!r)return;const st=vatWorkflowState(r,today);acc[st]=(acc[st]||0)+1;});return acc;},{});
 return <section className="panel vat-matrix-panel">
  <div className="vat-matrix-heading"><div><span className="eyebrow">ESPACE DE PRODUCTION · TVA</span><h3>Suivi des déclarations</h3><p>Préparation, contrôle et dépôt des déclarations depuis une seule grille.</p></div><div className="vat-count"><strong>{visible.length}</strong><span>dossiers suivis</span></div></div>
  {settingsError&&<div className="inline-error vat-settings-error"><AlertTriangle size={14}/>{settingsError}</div>}
  <div className="vat-overview-strip"><span><i className="vat-dot vat-dot-review"/>{statusCounts.FAIT||0} à contrôler</span><span><i className="vat-dot vat-dot-late"/>{statusCounts.RETARD||0} en retard</span><span><i className="vat-dot vat-dot-progress"/>{statusCounts.CONTROLE||0} à déclarer</span><span><i className="vat-dot vat-dot-valid"/>{statusCounts.OK||0} déposées</span><span className="vat-active-filter">{visible.length} dossier(s) affiché(s)</span></div>
  <div className="vat-workflow-help"><strong>Mode opératoire</strong><span>Cellule vide → Fait → Contrôlé et validé ou Non validé → Validé après dépôt.</span><small>Un clic sur une cellule fait évoluer son état. Les remarques et décisions restent accessibles dans la grille.</small></div>
  <div className="vat-matrix-toolbar"><div className="vat-toolbar-filters"><label>Tri<select value={sort} onChange={e=>setSort(e.target.value)}><option value="az">Nom A–Z</option><option value="za">Nom Z–A</option><option value="day">Exigibilité</option></select></label><label>Collaborateur<select aria-label="Collaborateur" value={collabFilter} onChange={e=>setCollabFilter(e.target.value)}><option value="all">Tous</option>{collaboratorOptions.map(option=><option key={option.id} value={option.id}>{option.nom}</option>)}<option value="unassigned">Non affecté</option></select></label></div><div className="vat-year"><button type="button" onClick={()=>setYear(y=>y-1)} aria-label="Année précédente">‹</button><strong>{year}</strong><button type="button" onClick={()=>setYear(y=>y+1)} aria-label="Année suivante">›</button></div></div>
  <div className="vat-matrix-scroll"><table className="vat-matrix"><thead><tr><th className="vat-sticky-client">DOSSIER</th><th><details className="vat-header-filter"><summary><span>RÉGIME</span>{regimeFilter!=='all'&&<i className='vat-filter-active-dot'/>}<ChevronDown size={13}/></summary><div className="vat-filter-popover-menu vat-regime-menu"><button type="button" className={regimeFilter==='all'?'selected':''} onClick={e=>{setRegimeFilter('all');e.currentTarget.closest('details')?.removeAttribute('open')}}>Tous les régimes <small>{clientRows.length}</small></button><button type="button" className={regimeFilter==='CA3_MENSUELLE'?'selected':''} onClick={e=>{setRegimeFilter('CA3_MENSUELLE');e.currentTarget.closest('details')?.removeAttribute('open')}}>CA3 mensuelle <small>{clientRows.filter(x=>x.regime==='CA3'&&x.periodicity==='mensuelle').length}</small></button><button type="button" className={regimeFilter==='CA3_TRIMESTRIELLE'?'selected':''} onClick={e=>{setRegimeFilter('CA3_TRIMESTRIELLE');e.currentTarget.closest('details')?.removeAttribute('open')}}>CA3 trimestrielle <small>{clientRows.filter(x=>x.regime==='CA3'&&x.periodicity==='trimestrielle').length}</small></button><button type="button" className={regimeFilter==='CA12'?'selected':''} onClick={e=>{setRegimeFilter('CA12');e.currentTarget.closest('details')?.removeAttribute('open')}}>CA12 <small>{clientRows.filter(x=>x.regime==='CA12').length}</small></button><button type="button" className={regimeFilter==='FRANCHISE'?'selected':''} onClick={e=>{setRegimeFilter('FRANCHISE');e.currentTarget.closest('details')?.removeAttribute('open')}}>Franchise en base <small>{clientRows.filter(x=>x.regime==='FRANCHISE-NON SOUMIS').length}</small></button><button type="button" className={regimeFilter==='NON_SOUMIS'?'selected':''} onClick={e=>{setRegimeFilter('NON_SOUMIS');e.currentTarget.closest('details')?.removeAttribute('open')}}>Non soumis à la TVA <small>{clientRows.filter(x=>x.regime==='NON-SOUMIS').length}</small></button><button type="button" className={regimeFilter==='UNCONFIGURED'?'selected':''} onClick={e=>{setRegimeFilter('UNCONFIGURED');e.currentTarget.closest('details')?.removeAttribute('open')}}>Régime à renseigner <small>{clientRows.filter(x=>!x.regime).length}</small></button></div></details></th><th><details className="vat-header-filter"><summary><span>EXIGIBLE</span>{dayFilter!=='all'&&<i className='vat-filter-active-dot'/>}<ChevronDown size={13}/></summary><div className="vat-filter-popover-menu vat-day-popover"><button type="button" className={dayFilter==='all'?'selected':''} onClick={e=>{setDayFilter('all');e.currentTarget.closest('details')?.removeAttribute('open')}}>Tous les jours <small>{clientRows.length}</small></button><div className="vat-day-cards">{Array.from({length:31},(_,i)=>i+1).map(day=><button type="button" key={day} className={Number(dayFilter)===day?'selected':''} onClick={e=>{setDayFilter(Number(dayFilter)===day?'all':String(day));e.currentTarget.closest('details')?.removeAttribute('open')}}><strong>{day}</strong><small>{clientRows.filter(x=>Number(x.day)===day).length}</small></button>)}</div></div></details></th>{VAT_MONTHS.map(m=><th key={m}><span>{m.slice(0,3).toUpperCase()}</span><small className="vat-month-year">{year}</small></th>)}</tr></thead><tbody>
   {loading?<tr><td colSpan="15" className="vat-empty">Chargement des déclarations…</td></tr>:visible.length===0?<tr><td colSpan="15" className="vat-empty">Aucun dossier actif dans le portefeuille.</td></tr>:visible.map(x=>{
    const draft=settingsDraft[x.client.id]||{regime:x.regime,day:x.day??'',periodicity:x.periodicity};
    const changed=draft.regime!==x.regime||Number(draft.day||0)!==Number(x.day||0)||draft.periodicity!==x.periodicity;
    return <tr key={x.client.id}>
     <td className="vat-client-name vat-sticky-client"><button type="button" className="vat-client-link" onClick={()=>onOpenClient?.(x.client)}>{x.client.nom}</button><small>SIREN : {x.client.siren||x.client.raw_data?.siren||'Non renseigné'}</small></td><td className="vat-regime-cell"><select aria-label={`Régime TVA de ${x.client.nom}`} value={draft.regime} onChange={e=>setSettingsDraft(v=>({...v,[x.client.id]:{...draft,regime:e.target.value,day:e.target.value===''||['FRANCHISE-NON SOUMIS','NON-SOUMIS'].includes(e.target.value)?'':e.target.value==='CA12'?(draft.day||3):(draft.day||20),periodicity:e.target.value==='CA12'?'annuelle':['FRANCHISE-NON SOUMIS','NON-SOUMIS'].includes(e.target.value)?'sans objet':draft.periodicity}}))}><option value="">À paramétrer</option><option value="CA3">CA3</option><option value="CA12">CA12</option><option value="FRANCHISE-NON SOUMIS">Franchise en base</option><option value="NON-SOUMIS">Non soumis à la TVA</option></select>{draft.regime==='CA3'&&<select aria-label={`Périodicité TVA de ${x.client.nom}`} value={draft.periodicity} onChange={e=>setSettingsDraft(v=>({...v,[x.client.id]:{...draft,periodicity:e.target.value}}))}><option value="mensuelle">Mensuelle</option><option value="trimestrielle">Trimestrielle</option></select>}</td><td className="vat-day-cell">{!['FRANCHISE-NON SOUMIS','NON-SOUMIS'].includes(draft.regime)&&<><input aria-label={`Jour de déclaration de ${x.client.nom}`} type="number" min="1" max="31" value={draft.day} onChange={e=>setSettingsDraft(v=>({...v,[x.client.id]:{...draft,day:e.target.value}}))}/><span>j</span></>}{changed&&<button type="button" className="vat-save-settings" title="Enregistrer les paramètres TVA" onClick={()=>saveSettings(x)} disabled={savingSettings===String(x.client.id)}>{savingSettings===String(x.client.id)?'…':<CheckCircle2 size={13}/>}</button>}</td>
     {VAT_MONTHS.map((m,i)=>{const row=getMonthRow(x,i);if(!row)return <td key={m} data-month={m}><span className="vat-not-applicable">—</span></td>;const status=vatWorkflowState(row,today),key=`${x.client.id}:${i}`,busy=savingId===key,menuOpen=reviewCell?.clientId===x.client.id&&reviewCell?.month===i;
      return <td key={m} data-month={m} className="vat-workflow-cell"><button type="button" className={`vat-cell ${vatWorkflowClass(status)}`} title={status==='NON_VALIDE'?(row.workflow_commentaire||row.commentaire||'Voir la remarque'):status==='CONTROLE'?'Cliquer après le dépôt de la déclaration':`${row.period_label} — ${vatWorkflowLabel(status)}`} disabled={busy} onClick={()=>clickCell(x,i,row)}><span>{busy?'…':vatWorkflowLabel(status)}</span>{status==='NON_VALIDE'&&<small>Voir remarque</small>}</button>
       {menuOpen&&<><button type="button" className="vat-workflow-backdrop" aria-label="Fermer le menu" onClick={()=>setReviewCell(null)}/><div className={`vat-review-menu ${visible.indexOf(x)>=visible.length-3?'opens-up':''}`} role="dialog" aria-label={status==='OK'?'Validation TVA':'Résultat du contrôle'} onClick={e=>e.stopPropagation()}><div className="vat-menu-heading"><span className="vat-menu-icon"><CheckCircle2 size={18}/></span><div><strong>{status==='OK'?'TVA validée':'Résultat du contrôle'}</strong><small>{x.client.nom} · {m} {year}</small></div><button type="button" aria-label="Fermer" onClick={()=>setReviewCell(null)}>×</button></div>{status==='OK'?<><p className="vat-cancel-validation-note">La validation de cette période peut être annulée en cas d’erreur de mois ou de dossier.</p><button type="button" className="vat-choice-rejected" onClick={()=>{if(window.confirm(`Annuler la validation de la TVA de ${x.client.nom} pour ${m} ${year} ? La période repassera à « À préparer ».`)){onWorkflowChange(x.client,i,row,'ANNULER');}setReviewCell(null);}}><span className="vat-choice-symbol">↶</span><span><strong>Annuler la validation</strong><small>Remettre cette période à préparer</small></span><ArrowRight size={15}/></button></>:<><button type="button" className="vat-choice-approved" onClick={()=>{onWorkflowChange(x.client,i,row,'CONTROLE');setReviewCell(null);}}><span className="vat-choice-symbol">✓</span><span><strong>Contrôlé et validé</strong><small>Le collaborateur peut procéder à la déclaration.</small></span><ArrowRight size={15}/></button><button type="button" className="vat-choice-rejected" onClick={()=>{setCorrectionPanel({client:x.client,month:i,row,initial:'',existing:false});setReviewCell(null);}}><span className="vat-choice-symbol">!</span><span><strong>Contrôlé non validé</strong><small>Demander des corrections au collaborateur.</small></span><ArrowRight size={15}/></button></>}</div></>}
      </td>;
     })}
    </tr>;
   })}
  </tbody></table></div>
  <div className="vat-matrix-footer"><span>{visible.length} dossier(s) · CA12 : échéance annuelle en mai N+1 · CA3 : périodicité mensuelle ou trimestrielle</span><span><i className="vat-legend-dot valid"/> Validé <i className="vat-legend-dot late"/> Retard <i className="vat-legend-dot pending"/> À traiter</span></div>
  {correctionPanel&&<div className="vat-correction-overlay" role="dialog" aria-modal="true" aria-label="Corrections à effectuer"><button type="button" className="vat-correction-backdrop" onClick={()=>setCorrectionPanel(null)} aria-label="Fermer"/><div className="vat-correction-panel"><header><div><span className="eyebrow">SUIVI DU CONTRÔLE</span><h3>{correctionPanel.client.nom}</h3><small>{correctionPanel.row.period_label||VAT_MONTHS[correctionPanel.month]} · {year}</small></div><button type="button" className="icon-button" onClick={()=>setCorrectionPanel(null)} aria-label="Fermer">×</button></header><div className="vat-correction-context"><span className="vat-correction-alert">!</span><div><strong>{correctionPanel.existing?'Déclaration non validée':'Contrôle non validé'}</strong><p>{correctionPanel.existing?'Consultez la remarque et vérifiez les éléments à corriger.':'Décrivez précisément les éléments à modifier avant la déclaration.'}</p></div></div><label className="vat-correction-label" htmlFor="vat-correction-note">Remarque / éléments à corriger</label><textarea id="vat-correction-note" autoFocus rows="6" value={correctionPanel.initial} onChange={e=>setCorrectionPanel(v=>({...v,initial:e.target.value}))} placeholder="Précisez les bases, taux, pièces ou montants à corriger…"/><footer>{correctionPanel.existing&&<button type="button" className="vat-corrected-button" onClick={()=>{onWorkflowChange(correctionPanel.client,correctionPanel.month,correctionPanel.row,'FAIT');setCorrectionPanel(null);}}>Corrections effectuées · repasser en revue</button>}<div><button type="button" className="secondary-button" onClick={()=>setCorrectionPanel(null)}>Fermer</button>{!correctionPanel.existing&&<button type="button" className="primary-button" disabled={!correctionPanel.initial.trim()} onClick={()=>{onWorkflowChange(correctionPanel.client,correctionPanel.month,correctionPanel.row,'NON_VALIDE',correctionPanel.initial.trim());setCorrectionPanel(null);}}>Enregistrer la remarque</button>}</div></footer></div></div>}
 </section>;
}

function TaxPage({clients,teamMembers,member,session,onSaveDataPatch,onOpenClient}){
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [section,setSection]=useState('tva'),[year,setYear]=useState(new Date().getFullYear()),[savingVatCell,setSavingVatCell]=useState('');
 const load=async()=>{if(!supabase){setError('Connexion Supabase indisponible.');setLoading(false);return;}setLoading(true);setError('');const {data,error:e}=await supabase.from('tax_declarations').select('*').order('date_echeance',{ascending:true,nullsFirst:false}).limit(3000);if(e)setError(`Chargement des déclarations TVA impossible : ${e.message}`);else setRows(data||[]);setLoading(false);};
 useEffect(()=>{load();},[]);
 useEffect(()=>{
  if(!supabase||!member?.portefeuille_id)return undefined;
  const channel=supabase.channel(`compta-tax-declarations-${member.portefeuille_id}`)
   .on('postgres_changes',{event:'*',schema:'public',table:'tax_declarations',filter:`portefeuille_id=eq.${String(member.portefeuille_id)}`},payload=>{
    if(payload.eventType==='INSERT')setRows(current=>current.some(row=>row.id===payload.new.id)?current.map(row=>row.id===payload.new.id?payload.new:row):[payload.new,...current]);
    else if(payload.eventType==='UPDATE')setRows(current=>current.map(row=>row.id===payload.new.id?payload.new:row));
    else if(payload.eventType==='DELETE')setRows(current=>current.filter(row=>row.id!==payload.old.id));
   }).subscribe();
  return ()=>supabase.removeChannel(channel);
 },[member?.portefeuille_id]);
 const saveFiscalModule=async(client,module,selectedYear,nextState,applicable)=>{
  const currentTracking=readFiscalTracking(client);
  const nextTracking=updateFiscalModuleState(currentTracking,module,selectedYear,nextState,applicable);
  await onSaveDataPatch(client.id,{fiscaliteSuivi:nextTracking});
  return {notice:`Suivi ${module} de ${client.nom} enregistré et synchronisé avec la fiche client.`};
 };
 const updateVatWorkflow=async(client,month,row,nextStatus,workflowComment='')=>{
  const monthKey=`${client.id}:${month}`;setSavingVatCell(monthKey);setError('');setNotice('');
  try{
   const raw={...(client.raw_data&&typeof client.raw_data==='object'?client.raw_data:{}),...(client.raw_data||{})};
   const vatYear=year;
   const regime=String(raw.tvaRegime||row.type||'ca3').toLowerCase();
   const monthName=VAT_MONTHS[month];
   const periodLabel=regime==='ca12'?`Exercice ${year}`:`${monthName} ${year}`;
   const dateDebut=regime==='ca12'?`${year}-01-01`:`${year}-${String(month+1).padStart(2,'0')}-01`;
   const dateFin=regime==='ca12'?vatIsoDate(year,11,31):vatIsoDate(year,month,new Date(year,month+1,0).getDate());
   const dueDate=row?.date_echeance||vatDueDate(raw,regime.toUpperCase(),month,vatYear);
   const assigned=String(row?.responsable_id||raw.collaborateur_id||raw.responsable_id||member?.id||'');
   const statusMap={FAIT:'en_preparation',CONTROLE:'validee',NON_VALIDE:'a_controler',OK:'transmise'};
   const updatedAt=new Date().toISOString();
   const patch=nextStatus==='ANNULER'?vatCancellationPatch(updatedAt):{workflow_status:nextStatus,workflow_commentaire:nextStatus==='NON_VALIDE'?workflowComment:null,statut:statusMap[nextStatus]||'a_preparer',date_echeance:dueDate,responsable_id:assigned||null,updated_at:updatedAt};
   if(nextStatus==='OK')patch.date_transmission=vatLocalDateKey();
   let result;
   if(row?.id)result=await supabase.from('tax_declarations').update(patch).eq('id',row.id).select('*').single();
   else result=await supabase.from('tax_declarations').insert({portefeuille_id:member?.portefeuille_id||null,client_id:String(client.id),type:regime,period_label:periodLabel,date_debut:dateDebut,date_fin:dateFin,date_echeance:dueDate,responsable_id:assigned||null,montant_paye:0,created_by:session?.user?.id||null,...patch}).select('*').single();
   if(result.error)throw result.error;
   setRows(prev=>row?.id?prev.map(item=>item.id===row.id?result.data:item):[...prev,result.data]);
  }catch(e){setError(`Mise à jour du suivi TVA impossible : ${e.message||'erreur inconnue'}`);}
  finally{setSavingVatCell('');}
 };
 const saveVatClientSettings=async(client,{regime,day,periodicity})=>{
  const franchise=regime==='FRANCHISE-NON SOUMIS'||regime==='NON-SOUMIS';
  const nextDay=franchise?'':String(Math.min(31,Math.max(1,Number(day)||(regime==='CA12'?3:20))));
  const nextPeriodicity=franchise?'Sans objet':regime==='CA12'?'Annuelle':periodicity==='trimestrielle'?'Trimestrielle':'Mensuelle';
  const patch={tvaRegime:regime,tvaExig:nextDay,tvaPeriodicite:nextPeriodicity};
  try{
   const {data:profile,error:readError}=await supabase.from('pilotage_client_profiles').select('id,legal').eq('portefeuille_id',String(member?.portefeuille_id||'')).eq('client_id',String(client.id)).maybeSingle();
   if(readError)throw readError;
   if(profile){const legal={...(profile.legal||{}),vat_regime:regime,vat_periodicity:nextPeriodicity,vat_due_day:nextDay};const {error:updateError}=await supabase.from('pilotage_client_profiles').update({legal,updated_by:session?.user?.id,updated_at:new Date().toISOString()}).eq('id',profile.id);if(updateError)throw updateError;}
   if(onSaveDataPatch)await onSaveDataPatch(client.id,patch);else{const {error:updateError}=await supabase.from('clients').update({data:{...(client.raw_data||{}),...patch}}).eq('id',client.id);if(updateError)throw updateError;}
   const matching=franchise?[]:rows.filter(r=>String(r.client_id)===String(client.id)&&String(r.type).toUpperCase()===regime&&vatDeclarationExercise(r)===Number(year));
   const updates=await Promise.all(matching.map(async row=>{const month=vatDeclarationMonth(row);if(month<0)return null;const due=vatDueDate({...client.raw_data,tvaExig:nextDay},regime,month,year);if(row.date_echeance===due)return null;const {data,error}=await supabase.from('tax_declarations').update({date_echeance:due,updated_at:new Date().toISOString()}).eq('id',row.id).select('*').single();if(error)throw error;return data;}));
   const changed=updates.filter(Boolean);if(changed.length)setRows(current=>current.map(row=>changed.find(item=>item.id===row.id)||row));
   setNotice(`Paramètres TVA de ${client.nom} synchronisés avec la fiche client.`);
  }catch(e){throw new Error(`Synchronisation des paramètres TVA impossible : ${e.message||'erreur inconnue'}`);}
 };
 const startVatWorkflow=(client,month,row,nextStatus)=>updateVatWorkflow(client,month,row,nextStatus);
 const tabs=[['tva','TVA'],['IS','IS'],['IR','IR'],['CFE','CFE'],['CVAE','CVAE']];
 return <>
  <PageHeading eyebrow="PILOTAGE FISCAL" title="TVA & Fiscalité" description="Suivi centralisé de la TVA, de l’IS, de l’IR, de la CFE et de la CVAE par dossier client."/>
  {notice&&<div className="success-message"><CheckCircle2 size={14}/>{notice}<button type="button" onClick={()=>setNotice('')}>×</button></div>}
  {error&&<div className="inline-error"><AlertTriangle size={14}/>{error}</div>}
  <nav className="fiscal-main-tabs" aria-label="Espaces fiscaux">{tabs.map(([id,label])=><button key={id} type="button" className={section===id?'active':''} onClick={()=>setSection(id)}>{label}</button>)}</nav>
  {section==='tva'&&<VatMonthlyMatrix clients={clients} rows={rows} year={year} setYear={setYear} teamMembers={teamMembers} onOpenClient={onOpenClient} onCellClick={startVatWorkflow} onWorkflowChange={updateVatWorkflow} onSaveClientSettings={saveVatClientSettings} loading={loading} savingId={savingVatCell}/>}
  {section!=='tva'&&<>
   <div className="fiscal-year-toolbar"><span>Exercice suivi</span><button type="button" onClick={()=>setYear(value=>value-1)} aria-label="Exercice précédent">‹</button><strong>{year}</strong><button type="button" onClick={()=>setYear(value=>value+1)} aria-label="Exercice suivant">›</button></div>
   <FiscalTaxTables module={section} clients={clients} year={year} onSave={saveFiscalModule} onNotice={setNotice}/>
  </>}
  <div className="detail-note"><ShieldCheck size={15}/> Les informations fiscales saisies ici sont enregistrées dans le dossier client et dans le profil partagé. Elles restent modifiables depuis la fiche client.</div>
 </>;
}

function ModulePage({id,onNavigate}){const info=PAGE_INFO[id]||['Préférences','Personnalisez votre environnement de travail.'];const nav=NAV.find(n=>n.id===id);const Icon=nav?.icon||LayoutDashboard;return <><PageHeading eyebrow="ESPACE DE PRODUCTION" title={info[0]} description={info[1]}/><section className="module-intro panel"><div className="module-intro-icon"><Icon size={24}/></div><div><span className="eyebrow">MODULE NOVACAB COMPTA</span><h2>{info[0]}</h2><p>La structure de ce module est créée. Les fonctionnalités métier seront développées progressivement, avec leurs règles de gestion, leurs contrôles et leurs permissions.</p><span className="module-status"><i/> Préparation du module</span></div></section><div className="module-next"><BookOpenCheck size={17}/><span><strong>Prochaine étape</strong><small>Définir les fonctionnalités et les données nécessaires à ce module.</small></span><button className="text-button" onClick={()=>onNavigate('home')}>Retour à Mon espace <ArrowRight size={13}/></button></div></>}
function SettingsPage({section='profile',theme,setTheme,email,member,session}){
 const [newPassword,setNewPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const titles={profile:['Mon profil','Informations personnelles et professionnelles'],security:['Sécurité','Mot de passe et protection du compte'],preferences:['Préférences','Langue et préférences de navigation'],notifications:['Notifications','Préférences de notifications Novacab'],appearance:['Apparence','Thème et confort visuel'],sessions:['Sessions actives','Appareils et connexions de votre compte'],help:['Aide & support','Assistance et demandes de support'],about:['À propos','Informations sur Novacab Compta']};
 const [title,subtitle]=titles[section]||titles.profile;
 const accountName=member?.nom||session?.user?.user_metadata?.full_name||email?.split('@')[0]||'Collaborateur';
 const initials=accountName.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
 const changePassword=async e=>{e.preventDefault();setError('');setMessage('');if(newPassword.length<8){setError('Le mot de passe doit contenir au moins 8 caractères.');return;}if(newPassword!==confirmPassword){setError('Les deux mots de passe ne correspondent pas.');return;}const {error}=await supabase.auth.updateUser({password:newPassword});if(error)setError(error.message);else{setMessage('Mot de passe modifié.');setNewPassword('');setConfirmPassword('');}};
 return <div className="page-heading-wrap">
  <div className="page-heading"><div><div className="eyebrow">ESPACE COLLABORATEUR · NOVACAB COMPTA</div><h1>{title}</h1><p>{subtitle}</p></div></div>
  {error&&<div className="inline-error">{error}</div>}{message&&<div className="success-message">{message}</div>}
  {section==='profile'&&<section className="panel profile-section-card"><div className="profile-settings-identity"><span className="top-avatar">{initials}</span><div><h3>{accountName}</h3><p>{member?.role||'Collaborateur'} · {member?.cabinet_nom||'Novacab'}</p></div></div><div className="ldm-fields"><label className="ldm-f"><span>Nom et prénom</span><input value={accountName} readOnly/></label><label className="ldm-f"><span>Adresse e-mail</span><input value={email||''} readOnly/></label><label className="ldm-f"><span>Fonction</span><input value={member?.role||'Collaborateur'} readOnly/></label><label className="ldm-f"><span>Cabinet</span><input value={member?.cabinet_nom||'Novacab'} readOnly/></label></div><p className="muted small">Les informations du compte sont consultables ici. La modification de l’adresse e-mail et des droits d’accès reste réservée aux administrateurs.</p></section>}
  {section==='security'&&<section className="panel profile-section-card"><h3>Modifier le mot de passe</h3><form className="ldm-fields" onSubmit={changePassword}><label className="ldm-f"><span>Nouveau mot de passe</span><input type="password" autoComplete="new-password" minLength="8" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></label><label className="ldm-f"><span>Confirmer le mot de passe</span><input type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required/></label><div className="ldm-actions"><button className="primary-button" type="submit">Modifier le mot de passe</button></div></form><div className="ldm-notice lock"><LockKeyhole size={15}/><span>L’authentification à deux facteurs reste facultative et dépend des méthodes activées pour votre compte.</span></div></section>}
  {section==='preferences'&&<section className="panel profile-section-card"><h3>Préférences de travail</h3><div className="ldm-fields"><label className="ldm-f"><span>Langue</span><select defaultValue="fr"><option value="fr">Français</option></select></label><label className="ldm-f"><span>Page d’accueil</span><select defaultValue="home"><option value="home">Mon espace</option><option value="portfolio">Clients Novacab</option><option value="planning">Planning & Échéances</option><option value="suivi-annuel">Suivi annuel</option></select></label></div><p className="muted small">Les préférences personnelles persistantes seront activées dans une prochaine évolution.</p></section>}
  {section==='notifications'&&<section className="panel profile-section-card"><h3>Notifications dans Novacab</h3><p>Les notifications sont consultables depuis la cloche de la barre supérieure. Aucun envoi par e-mail n’est effectué.</p><div className="ldm-notice"><Bell size={16}/><span>Ouvrez la cloche pour consulter les notifications reçues et accéder aux éléments concernés.</span></div></section>}
  {section==='appearance'&&<section className="panel profile-section-card"><h3>Affichage de l’application</h3><div className="settings-account"><span>Thème actif</span><strong>Mode clair uniquement</strong></div></section>}
  {section==='sessions'&&<section className="panel profile-section-card"><h3>Session actuelle</h3><div className="ldm-notice"><Monitor size={16}/><span>Connecté avec {email||'votre compte'} · Cette session est active sur cet appareil.</span></div><p className="muted small">La gestion des sessions multi-appareils nécessite une fonctionnalité dédiée côté serveur.</p></section>}
  {section==='help'&&<section className="panel profile-section-card"><h3>Assistance</h3><p>Pour signaler un problème ou demander une aide, contactez l’administrateur du cabinet depuis les canaux internes prévus.</p><div className="ldm-notice"><LifeBuoy size={16}/><span>Le formulaire de tickets et le suivi des demandes seront ajoutés dans une prochaine évolution.</span></div></section>}
  {section==='about'&&<section className="panel profile-section-card"><h3>NOVACAB COMPTA</h3><p>Plateforme de gestion comptable, fiscale et de production du cabinet.</p><div className="settings-account"><span>Application</span><strong>Novacab Compta</strong><span>Version</span><strong>0.6.69</strong></div></section>}
 </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
import '../../../packages/ui/src/novacab-original-brand.css';
import '../../../packages/ui/src/novacab-form-system.css';
import '../../../packages/ui/src/novacab-light-theme.css';
import '../../../packages/ui/src/novacab-navigation.css';
import '../../../packages/ui/src/novacab-comfort.css';
import '../../../packages/ui/src/novacab-shell.js';
import '../../../packages/ui/src/novacab-brand-system.css';
import '../../../packages/ui/src/novacab-clarte-nova.css';
import '../../../packages/ui/src/novacab-clarte-nova.js';
