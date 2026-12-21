import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, AlertCircle, Archive, ArrowRight, BarChart3, CalendarDays,
  BriefcaseBusiness, Building2, Check, CheckCircle2, ChevronDown,
  ChevronLeft, ChevronRight, Clock3, Database,
  FileSignature, Wallet, FolderOpen, Download, Landmark, LayoutDashboard,
  LifeBuoy, LogOut, Menu, PanelLeftClose, RefreshCw, Search, Settings2, ShieldCheck, FileBarChart2, Cable, Bell, UserRound, LockKeyhole, SlidersHorizontal, Monitor, Info,
  Sparkles, Users, X, Zap, ClipboardList, ClipboardCheck, FolderCog, Mail,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from './supabase';
import { formatClientDeletionError } from './clientDeletionErrors';
import NotificationsPopover from './NotificationsPopover';
import PopsCenter from './PopsCenter';
import CommunicationsPage from './CommunicationsPage';
import ProblematicsPanel from './ProblematicsPanel';
import PlanningPage from './PlanningPage';
import { loadNovacabReferenceData } from './novacabBridge';
import SettingsPage from './SettingsPage';
import CollectionsPage from './billing/CollectionsPage';
import BillingPage from './billing/BillingPage';
import ClientProfilePage from './clients/ClientProfilePage';
import ClientCreationPage from './clients/ClientCreationPage';
import { downloadClientPortfolioXlsx } from './clients/clientPortfolioExport';
import { filterClientsByAccountingSoftware, getClientAccountingSoftware, summarizeAccountingSoftware, UNREPORTED_ACCOUNTING_SOFTWARE } from './clients/accountingSoftware.js/accountingSoftware.js';
import { computeDistribution } from './portfolioDistribution.js';
import TakeoverPage from './takeover/TakeoverPage';
import TransitionPage from './transitions/TransitionPage';
import FinMissionPage from './closure/FinMissionPage';
import DepartCollaborateurPage from './closure/DepartCollaborateurPage';
import InventoryPage from './inventory/InventoryPage';
import { canManageCollaboratorInventory } from './inventory/permissions';
import StrategicDashboard from './strategic/StrategicDashboard';
import PilotagePerformancePage from './strategic/PilotagePerformancePage';
import AdministrationPage from './AdministrationPage';
import AdministrationHubPage from './administration/AdministrationHubPage';
import MissionsPage from './missions/MissionsPage';
import SuiviBilansPage from './bilans/SuiviBilansPage';
import DocumentaryChecklistPage from './documentary/DocumentaryChecklistPage';
import ApiIntegrationsPage from './integrations/ApiIntegrationsPage';
// Socle visuel partagé avec NOVACAB Compta (packages/ui/src/novacab-app), dans le même ordre que Compta.
import '../../../packages/ui/src/novacab-app/distribution.css';
import '../../../packages/ui/src/novacab-app/base.css';
import '../../../packages/ui/src/novacab-app/tokens.css';
import './styles.css';
import '../../../packages/ui/src/novacab-app/design-system.css';
import '../../../packages/ui/src/novacab-app/brand.css';
import '../../../packages/ui/src/novacab-app/layout.css';
import { isActiveNovacabClient, isArchivedNovacabClient, isOperationalNovacabClient, novacabClientStatusLabel } from './clientStatus';
import { countClientDirectory, filterClientDirectory } from './clients/clientDirectory';
import { completeness } from './clients/clientProfile';
import { filterDossiersForMember, canSwitchDossierMode } from './dossierAccess';
import PlatformPage from './platform/PlatformPage';
import { checkPlatformOwner } from './platform/platformApi';
import { resolvePlatformRoute } from './platform/platformPermissions';
import { resolveProcessRoute } from './processRouteAccess';

const modules = [
  { id: 'admin-hub', title: 'Outils administratifs', desc: 'EBICS, lettres de mission, facturation électronique, lettres exceptionnelles', icon: FolderCog, color: 'blue', state: 'Actif' },
  { id: 'bilan', title: 'Suivi des dépôts de bilans', desc: 'Échéances, dépôts, attestations, règlements et formalités', icon: FileBarChart2, color: 'cyan', state: 'Actif' },
  // Conservés dans le code pour compatibilité historique, mais masqués de l’interface.
  { id: 'billing', title: 'Facturation', desc: 'Module historique masqué', icon: FileSignature, color: 'blue', state: 'Actif' },
  { id: 'collections', title: 'Encaissements', desc: 'Module historique masqué', icon: Wallet, color: 'green', state: 'Actif' },
  { id: 'takeover', title: 'Cycle de vie des dossiers', desc: 'Entrées, transferts, clôture et restitution des dossiers', icon: FolderOpen, color: 'cyan', state: 'Actif' },
  { id: 'closure', title: 'Fin de mission', desc: 'Rubrique intégrée au cycle de vie des dossiers', icon: Archive, color: 'rose', state: 'Actif' },
];

// Modules masqués pour tous les profils : le code et les données sont conservés.
const HIDDEN_MODULE_IDS = new Set(['billing', 'collections', 'lcbft', 'maintien']);
const visibleModules = modules.filter(m => !HIDDEN_MODULE_IDS.has(m.id));
const navigationModules = visibleModules.filter(m => m.id !== 'closure');

function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authError, setAuthError] = useState('');
  const [authMode,setAuthMode]=useState('login');
  const [resetNotice,setResetNotice]=useState('');
  const [requiresPasswordSetup,setRequiresPasswordSetup]=useState(false);
  const [confirmPassword,setConfirmPassword]=useState('');
  const [signupName,setSignupName]=useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(() => { const route=decodeURIComponent(window.location.hash.replace(/^#\/?/,'')); return resolveProcessRoute(route || (new URLSearchParams(window.location.search).has('client_id') ? 'clients' : 'overview')); });
  const [platformOwner, setPlatformOwner] = useState(false);
  const [platformOwnerReady, setPlatformOwnerReady] = useState(false);
  const [workspace, setWorkspace] = useState(null);
  const [dossierMode,setDossierMode]=useState(()=>{try{return localStorage.getItem('novacab-process-dossier-mode')==='mes_dossiers'?'mes_dossiers':'direction'}catch{return 'direction'}});
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [selectedClientId, setSelectedClientId] = useState(() => new URLSearchParams(window.location.search).get('client_id') || '');
  const [permanentDocsOnly, setPermanentDocsOnly] = useState(false);
  const [clientDirectoryRequest, setClientDirectoryRequest] = useState(null);
  const [search, setSearch] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [navExpanded, setNavExpanded] = useState(false);
  const [profileOpen,setProfileOpen]=useState(false);
  const profileMenuRef = useRef(null);
  const [profileSection,setProfileSection]=useState('profile');
  const [globalSearch,setGlobalSearch]=useState('');
  // Novacab Process utilise exclusivement le mode clair.
  const theme = 'light';
  const setTheme = () => {}; // Conservé pour compatibilité avec les composants de préférences.
  const unsavedRef = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.theme = 'light';
    document.getElementById('novacab-dark-theme-styles')?.remove();
    try { localStorage.removeItem('novacab-process-theme'); } catch {}
  }, []);

  // Ferme le menu Paramètres dès qu'un clic/tap est effectué à l'extérieur,
  // comme le centre de notifications, et permet sa fermeture avec Échap.
  useEffect(() => {
    if (!profileOpen) return undefined;
    const handlePointerDown = event => {
      if (!profileMenuRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const handleKeyDown = event => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen]);

  useEffect(() => {
    let cancelled = false;
    setPlatformOwner(false);
    setPlatformOwnerReady(false);
    if (!session?.user?.id) { setPlatformOwnerReady(true); return undefined; }
    checkPlatformOwner().then(owner => {
      if (cancelled) return;
      setPlatformOwner(owner === true);
      setPlatformOwnerReady(true);
    }).catch(() => { if (!cancelled) { setPlatformOwner(false); setPlatformOwnerReady(true); } });
    return () => { cancelled = true; };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!platformOwnerReady || platformOwner || !['communications','api-integrations'].includes(active)) return;
    setActive('overview');
    window.history.replaceState({ route: 'overview' }, '', `${window.location.pathname}${window.location.search}#/overview`);
  }, [active, platformOwner, platformOwnerReady]);

  useEffect(() => {
    if (!platformOwnerReady || active !== 'platform' || platformOwner) return;
    setActive('overview');
    window.history.replaceState({ route: 'overview' }, '', `${window.location.pathname}${window.location.search}#/overview`);
  }, [active, platformOwner, platformOwnerReady]);

  useEffect(() => {
    const handlePopState = () => {
      const route = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')) || 'overview';
      const safeRoute = resolveProcessRoute(route, { platformOwner, platformOwnerReady });
      const resolved = resolvePlatformRoute(safeRoute, platformOwnerReady && platformOwner);
      setActive(resolved);
      if (route !== resolved) window.history.replaceState({ route: resolved }, '', `${window.location.pathname}${window.location.search}#/${encodeURIComponent(resolved)}`);
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => { window.removeEventListener('popstate', handlePopState); window.removeEventListener('hashchange', handlePopState); };
  }, [platformOwner, platformOwnerReady]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const nextSession = data.session;
      const mustSetPassword = nextSession?.user?.user_metadata?.invited_by_platform === true;
      setSession(nextSession);
      if (mustSetPassword) { setRequiresPasswordSetup(true); setAuthMode('set-password'); }
      setAuthReady(true);
    }).catch(() => setAuthReady(true));
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      const invited = next?.user?.user_metadata?.invited_by_platform === true;
      if (event === 'PASSWORD_RECOVERY' || invited) { setRequiresPasswordSetup(true); setAuthMode('set-password'); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const userLabel = session?.user?.email || 'Compte Novacab';
  const inventoryManager = canManageCollaboratorInventory(workspace?.member);
  useEffect(() => {
    if (!workspace?.member) return;
    if (active === 'collaborators' && !inventoryManager) {
      setActive('overview');
      window.history.replaceState({ route: 'overview' }, '', `${window.location.pathname}${window.location.search}#/overview`);
    }
  }, [active, workspace?.member, inventoryManager]);
  const displayWorkspace = useMemo(()=>workspace?({...workspace,clients:filterDossiersForMember(workspace.clients||[],workspace.member,dossierMode)}):workspace,[workspace,dossierMode]);
  useEffect(()=>{ const list=(displayWorkspace?.clients||[]).map(c=>({id:c.id,nom:c.nom||c.name||c.raison_sociale,siren:c.siren})); window.NovacabShell?.setClients('process',list); },[displayWorkspace?.clients]);
  const scopedClients = displayWorkspace?.clients || [];
  const operationalClients = scopedClients.filter(isOperationalNovacabClient);
  const operationalWorkspace = displayWorkspace ? {...displayWorkspace, clients: operationalClients} : displayWorkspace;
  useEffect(()=>{try{localStorage.setItem('novacab-process-dossier-mode',dossierMode)}catch{}},[dossierMode]);
  useEffect(()=>{if(selectedClientId&&!scopedClients.some(client=>String(client.id)===String(selectedClientId))){setSelectedClientId('');if(active==='client-detail')setActive('clients')}},[scopedClients,selectedClientId,dossierMode]);
  useEffect(() => { if (HIDDEN_MODULE_IDS.has(active) || active === 'pilotage') setActive('overview'); }, [active]);
  useEffect(() => { if (active === 'procedures') setActive('overview'); }, [active]);
  useEffect(() => { if (active === 'age-ago') window.location.replace('/compta/#/legal'); }, [active]);
  const filteredClients = useMemo(() => scopedClients.filter(client => {
    const matchesSearch = `${client.nom} ${client.id} ${client.siren} ${client.siret} ${client.logiciel || ''}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  }).sort((a,b)=>String(a.nom||'').localeCompare(String(b.nom||''),'fr',{sensitivity:'base',numeric:true})), [scopedClients, search]);

  useEffect(() => {
    if (!session?.user?.id || !supabase || requiresPasswordSetup) { setWorkspace(null); return; }
    let cancelled = false;
    setWorkspaceLoading(true);
    setWorkspaceError('');
    loadNovacabReferenceData(session.user.id)
      .then(data => { if (!cancelled) setWorkspace(data); })
      .catch(error => { if (!cancelled) setWorkspaceError(error?.message || 'Connexion aux données Novacab impossible.'); })
      .finally(() => { if (!cancelled) setWorkspaceLoading(false); });
    return () => { cancelled = true; };
  }, [session?.user?.id, requiresPasswordSetup]);

  useEffect(() => {
    const portefeuilleId=workspace?.member?.portefeuilleId;
    const userId=session?.user?.id;
    if (!userId || !portefeuilleId || !supabase || requiresPasswordSetup) return undefined;

    let timer;
    let cancelled=false;
    const handleRefresh=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{
        loadNovacabReferenceData(userId)
          .then(data=>{if(!cancelled)setWorkspace(data);})
          .catch(error=>{if(!cancelled)setWorkspaceError(error?.message||'Actualisation du référentiel impossible.');});
      },400);
    };

    const channel=supabase.channel(`process-client-sync-${portefeuilleId}`)
      .on('postgres_changes',
        {event:'*',schema:'public',table:'pilotage_client_profiles',filter:`portefeuille_id=eq.${String(portefeuilleId)}`},
        handleRefresh)
      .on('postgres_changes',
        {event:'*',schema:'public',table:'clients',filter:`portefeuille_id=eq.${String(portefeuilleId)}`},
        handleRefresh)
      // Supabase Realtime ne permet pas de filtrer DELETE sur les colonnes non-PK.
      .on('postgres_changes',
        {event:'DELETE',schema:'public',table:'clients'},
        handleRefresh)
      .subscribe();

    return ()=>{
      cancelled=true;
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  },[session?.user?.id,workspace?.member?.portefeuilleId,requiresPasswordSetup]);

  async function signIn(e) {
    e.preventDefault(); setAuthError(''); setResetNotice(''); setBusy(true);
    if (!supabase) { setAuthError('La connexion commune n’est pas encore configurée. Renseignez les variables Supabase dans le fichier .env.'); setBusy(false); return; }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthError(error.message === 'Invalid login credentials' ? 'Identifiants incorrects.' : error.message);
      else if(data?.user?.user_metadata?.access_status==='pending'){await supabase.auth.signOut();setAuthError('Votre demande d’inscription est en attente de validation par un administrateur.');}
    } catch (error) { setAuthError(error?.message || 'La connexion est momentanément indisponible.'); }
    finally { setBusy(false); }
  }
  async function completePasswordSetup(e) {
    e.preventDefault(); setAuthError(''); setResetNotice('');
    if (password.length < 8) { setAuthError('Le mot de passe doit contenir au moins 8 caractères.'); return; }
    if (password !== confirmPassword) { setAuthError('Les deux mots de passe ne correspondent pas.'); return; }
    if (!supabase || !session?.user) { setAuthError('La session d’invitation a expiré. Ouvrez à nouveau le lien reçu par e-mail.'); return; }
    setBusy(true);
    try {
      const metadata = session.user.user_metadata || {};
      const isPlatformInvitation = metadata.invited_by_platform === true;
      const { error } = await supabase.auth.updateUser({
        password,
        data: { ...metadata, invited_by_platform: false, password_setup_completed: true },
      });
      if (error) throw error;
      // Seules les invitations de la plateforme nécessitent l'activation métier.
      // Un simple parcours PASSWORD_RECOVERY ne doit pas appeler cette RPC.
      if (isPlatformInvitation) {
        const { error: activationError } = await supabase.rpc('process_activate_invited_team_member');
        if (activationError) {
          throw new Error(`Mot de passe enregistré, mais l'activation du compte n'a pas abouti : ${activationError.message}. Réessayez ou contactez l'administrateur.`);
        }
      }
      setRequiresPasswordSetup(false);
      setAuthMode('login');
      setPassword(''); setConfirmPassword('');
      setResetNotice(isPlatformInvitation ? 'Votre mot de passe est enregistré. Votre espace Novacab Process s’ouvre maintenant.' : 'Votre mot de passe a été réinitialisé avec succès.');
    } catch (error) {
      setAuthError(error?.message || 'Impossible d’enregistrer le mot de passe.');
    } finally { setBusy(false); }
  }
  async function signOut() { if (supabase) await supabase.auth.signOut(); setSession(null); setWorkspace(null); setRequiresPasswordSetup(false); setAuthMode('login'); }
  async function requestPasswordReset(e){e.preventDefault();setAuthError('');setResetNotice('');if(!supabase){setAuthError('La connexion Supabase n’est pas configurée.');return}setBusy(true);try{const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});if(error)throw error;setResetNotice('Si cette adresse est associée à un compte, un lien de réinitialisation lui sera envoyé.')}catch(e){setAuthError(e.message||'Envoi impossible.')}finally{setBusy(false)}}
  async function requestSignup(e){e.preventDefault();setAuthError('');setResetNotice('');if(!supabase){setAuthError('La connexion Supabase n’est pas configurée.');return}setBusy(true);try{const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:signupName,access_status:'pending',registration_source:'novacab-process'}}});if(error)throw error;if(data?.user){if(data.session)await supabase.auth.signOut();setResetNotice('Votre demande a été enregistrée. Un administrateur doit valider votre accès avant toute connexion.')}}catch(e){setAuthError(e.message||'Inscription impossible.')}finally{setBusy(false)}}
  async function deleteNovacabClient(client) {
    if (!client?.id) throw new Error('Dossier introuvable.');
    const expectedName = client.confirmationName || client.nom || String(client.id);
    if (!window.confirm(`Demander la suppression définitive de « ${expectedName} » ? Un autre approbateur devra obligatoirement valider cette demande.`)) return false;
    const reason = window.prompt(`Motif détaillé de la demande de suppression de « ${expectedName} » (10 caractères minimum) :`);
    if (reason === null) return false;
    const { data, error } = await supabase.rpc('pilotage_request_client_permanent_deletion', { p_client_id: String(client.id), p_reason: reason });
    if (error) throw new Error(formatClientDeletionError(error.message || 'Création de la demande impossible.'));
    return `Demande de suppression transmise (${data?.request_id || 'enregistrée'}). Elle doit être validée par un autre utilisateur habilité.`;
  }
  async function refreshWorkspace() {
    if (!session?.user?.id) return;
    setWorkspaceLoading(true); setWorkspaceError('');
    try { const refreshed = await loadNovacabReferenceData(session.user.id); setWorkspace(refreshed); return refreshed; }
    catch (error) { setWorkspaceError(error?.message || 'Actualisation impossible.'); }
    finally { setWorkspaceLoading(false); }
  }
  function go(id, options = {}) {
    if (id === 'age-ago') { window.location.assign('/compta/#/legal'); return; }
    if (id === 'platform' && (!platformOwnerReady || !platformOwner)) id = 'overview';
    if (id === 'inventory' || id === 'depart-collaborateur') id = 'collaborators';
    if (id === 'documentary') setPermanentDocsOnly(Boolean(options.permanentOnly));
    // Protection d'interface commune à tous les profils : les modules masqués
    // restent dans le projet mais ne peuvent plus être ouverts par navigation.
    if (HIDDEN_MODULE_IDS.has(id)) { setActive('overview'); setSidebarOpen(false); return; }
    if (id==='collaborators'&&!inventoryManager) {
      setActive('overview'); setSidebarOpen(false); return;
    }
    if ((id==='api-integrations'||id==='communications')&&(!platformOwnerReady||!platformOwner)) { setActive('overview'); setSidebarOpen(false); return; }
    if (id !== active && unsavedRef.current && !window.confirm('Des modifications ne sont pas enregistrées. Les abandonner ?')) return;
    unsavedRef.current = false; if (id === 'clients') setClientDirectoryRequest(null); if(id!==active) window.history.pushState({route:id},'',`${window.location.pathname}${window.location.search}#/${encodeURIComponent(id)}`); setActive(id); setSidebarOpen(false); setProfileOpen(false);
  }
  function openClientDirectory(request) {
    if (active !== 'clients' && unsavedRef.current && !window.confirm('Des modifications ne sont pas enregistrées. Les abandonner ?')) return;
    unsavedRef.current = false;
    setSearch('');
    setClientDirectoryRequest({ ...request, token: Date.now() });
    window.history.pushState({route:'clients'},'',`${window.location.pathname}${window.location.search}#/clients`); setActive('clients'); setSidebarOpen(false);
  }
  function selectClient(id) {
    setSelectedClientId(id || '');
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('client_id', id); else url.searchParams.delete('client_id');
    window.history.replaceState({}, '', url);
  }

  if (isSupabaseConfigured && !authReady) return <div className="loading-screen"><div className="brand-mark brand-logo"><img src="/novacab-mark.svg" alt="NOVACAB" /></div><span>Connexion à Novacab Process…</span></div>;
  if (!session || requiresPasswordSetup) return <Login email={email || session?.user?.email || ''} setEmail={setEmail} password={password} setPassword={setPassword} confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword} signupName={signupName} setSignupName={setSignupName} authMode={requiresPasswordSetup ? 'set-password' : authMode} setAuthMode={setAuthMode} resetNotice={resetNotice} onReset={requestPasswordReset} onSignup={requestSignup} onSubmit={signIn} onSetPassword={completePasswordSetup} busy={busy} error={authError} configured={isSupabaseConfigured}/>;

  return <div className="app-shell theme-light" data-theme="light">
    <aside className={`sidebar novacab-nav-rail ${navExpanded ? 'nav-expanded' : 'nav-collapsed'} ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <button type="button" className="nav-rail-toggle" aria-label={navExpanded ? "Réduire la navigation" : "Ouvrir la navigation"} aria-expanded={navExpanded} onClick={()=>setNavExpanded(value=>!value)}><PanelLeftClose size={18}/></button>
      <div className="brand brand-clean"><img className="brand-n-mark" src="/novacab-mark.svg" alt="NOVACAB"/><div className="brand-wordmark"><strong>NOVACAB</strong><small>TOUT VOTRE CABINET. UN SEUL PILOTE. ⭐</small></div></div>
      <div className="product-tag"><b className="product-label">{dossierMode==='direction'?<><Building2 size={13} strokeWidth={2.4}/> <span>Administration &amp; Direction</span></>:<><ClipboardList size={13} strokeWidth={2.4}/> <span>Mes demandes</span></>}</b></div>
      <div className="workspace-switch"><div className="workspace-avatar"><Landmark size={15}/></div><div><strong>{workspace?.member?.cabinetNom || 'Mon cabinet'}</strong><small>{dossierMode==='direction'?'Administration & Direction':'Mes demandes'}</small></div><ChevronDown size={15}/></div>
      <div className="nav-label">ESPACE PROCESS</div>
      <nav>
        <button className={`nav-item ${active==='overview'?'selected':''}`} onClick={()=>{go('overview');setNavExpanded(false);}}><LayoutDashboard size={18}/><span>Vue d'ensemble</span></button>
        <button className={`nav-item ${active==='performance'?'selected':''}`} onClick={()=>{go('performance');setNavExpanded(false);}}><Activity size={18}/><span>Pilotage & Performance</span></button>
        <button className={`nav-item ${active==='calendar'?'selected':''}`} onClick={()=>{go('calendar');setNavExpanded(false);}}><CalendarDays size={18}/><span>Planning &amp; Échéances</span></button>
        <button className={`nav-item ${active==='problems'?'selected':''}`} onClick={()=>{go('problems');setNavExpanded(false);}}><AlertCircle size={18}/><span>Problématiques & alertes</span></button>
        <button className={`nav-item ${active==='clients'?'selected':''}`} onClick={()=>{go('clients');setNavExpanded(false);}}><Building2 size={18}/><span>Clients Novacab</span></button>
        <button className={`nav-item ${active==='prospects'?'selected':''}`} onClick={()=>{go('prospects');setNavExpanded(false);}}><Users size={18}/><span>Prospects &amp; création de clients</span></button>
        {platformOwnerReady&&platformOwner&&<button className={`nav-item ${active==='communications'?'selected':''}`} onClick={()=>{go('communications');setNavExpanded(false);}}><Mail size={18}/><span>Communications</span></button>}
        <button className={`nav-item ${active==='strategic'?'selected':''}`} onClick={()=>{go('strategic');setNavExpanded(false);}}><BarChart3 size={18}/><span>Budget</span></button>
        {inventoryManager&&<button className={`nav-item ${active==='collaborators'?'selected':''}`} onClick={()=>{go('collaborators');setNavExpanded(false);}}><Users size={18}/><span>Gestion des collaborateurs</span></button>}
        <button className={`nav-item ${active==='administration'?'selected':''}`} onClick={()=>{go('administration');setNavExpanded(false);}}><ClipboardList size={18}/><span>{dossierMode==='direction'?'Administration & Direction':'Mes demandes'}</span></button>
        {platformOwner && <button className={`nav-item platform-nav-item ${active==='platform'?'selected':''}`} onClick={()=>{go('platform');setNavExpanded(false);}}><ShieldCheck size={18}/><span>Plateforme</span></button>}
      </nav>
      <div className="nav-label module-label">PASSERELLES MÉTIERS</div>
      <nav>
        <button className={`nav-item ${active==='admin-hub'?'selected':''}`} onClick={()=>{go('admin-hub');setNavExpanded(false);}}><FolderCog size={18}/><span>Outils administratifs</span></button>
        <button className={`nav-item ${active==='documentary'?'selected':''}`} onClick={()=>{go('documentary');setNavExpanded(false);}}><ClipboardCheck size={18}/><span>Check-list des dossiers</span></button>
        {platformOwnerReady&&platformOwner&&<button className={`nav-item ${active==='api-integrations'?'selected':''}`} onClick={()=>{go('api-integrations');setNavExpanded(false);}}><Cable size={18}/><span>Applications connectées</span></button>}
        {navigationModules.filter(m => m.id !== 'admin-hub').map(m => <button key={m.id} className={`nav-item ${active===m.id?'selected':''}`} onClick={()=>{go(m.id);setNavExpanded(false);}}><m.icon size={18}/><span>{m.title}</span>{m.state!=='Actif'&&<span className="soon-dot"/>}</button>)}
      </nav>
    </aside>
    {sidebarOpen&&<button className="mobile-scrim" onClick={()=>setSidebarOpen(false)} aria-label="Fermer le menu"/>}
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={()=>{setSidebarOpen(true);setNavExpanded(true);}}><Menu size={20}/></button><div className="breadcrumbs page-context" aria-label="Page actuelle"><strong>{pageTitle(active)}</strong></div><div className="top-actions">{canSwitchDossierMode(workspace?.member)&&<div className="dossier-mode-switch" role="group" aria-label="Périmètre des dossiers"><button type="button" className={dossierMode==='direction'?'selected':''} aria-pressed={dossierMode==='direction'} onClick={()=>setDossierMode('direction')}>Direction · cabinet</button><button type="button" className={dossierMode==='mes_dossiers'?'selected':''} aria-pressed={dossierMode==='mes_dossiers'} onClick={()=>setDossierMode('mes_dossiers')}>Mes dossiers</button></div>}<PopsCenter supabase={supabase} userId={session?.user?.id} /><NotificationsPopover supabase={supabase} userId={session?.user?.id} visibleClientIds={scopedClients.map(client=>String(client.id))} /><button className="suite-icon-button" title="Planning & Échéances" aria-label="Ouvrir le planning et les échéances" onClick={()=>{go('calendar');setNavExpanded(false);}}><CalendarDays size={18}/></button><div className="profile-menu-wrap" ref={profileMenuRef}><button className="profile-trigger" onClick={()=>setProfileOpen(v=>!v)} aria-expanded={profileOpen}><span className="top-avatar">{(workspace?.member?.nom||session.user.email||'N').slice(0,1).toUpperCase()}</span><span className="profile-trigger-copy"><strong>{workspace?.member?.nom||session.user.email?.split('@')[0]||'Collaborateur'}</strong><small>{workspace?.member?.role||'Collaborateur'}</small></span><ChevronDown size={14}/></button>{profileOpen&&<div className="suite-profile-popover"><div className="suite-profile-head"><span className="top-avatar">{(workspace?.member?.nom||session.user.email||'N').slice(0,1).toUpperCase()}</span><div><strong>{workspace?.member?.nom||'Collaborateur'}</strong><small>{workspace?.member?.cabinetNom||'Axe experts'}</small><em>En ligne</em></div></div>{[['Mon profil',UserRound],['Sécurité',LockKeyhole],['Préférences',SlidersHorizontal],['Notifications',Bell],['Sessions actives',Monitor],['Aide & support',LifeBuoy],['À propos',Info]].map(([label,Icon])=><button key={label} onClick={()=>{setProfileSection(({ 'Mon profil':'profile','Sécurité':'security','Préférences':'preferences','Notifications':'notifications','Sessions actives':'sessions','Aide & support':'help','À propos':'about'})[label]);setProfileOpen(false);go('settings')}}><Icon size={16}/><span>{label}</span><small>{({'Mon profil':'Informations personnelles','Sécurité':'Mot de passe, 2FA, sessions','Préférences':'Interface, notifications, langue','Notifications':'Gérer vos notifications','Sessions actives':'Voir et gérer vos sessions','Aide & support':'Centre d’aide, contact','À propos':'NOVACAB · Version 0.6.340'})[label]}</small></button>)}<button className="suite-logout" onClick={signOut}><LogOut size={16}/>Déconnexion</button></div>}</div></div></header>
      <div className="content-wrap">
        {workspaceError&&<div className="bridge-error"><AlertCircle size={17}/><div><strong>Connexion aux données Novacab</strong><span>{workspaceError}</span></div><button className="secondary-button" onClick={refreshWorkspace}>Réessayer</button></div>}
        {active==='calendar'&&<PlanningPage clients={operationalClients} member={displayWorkspace?.member} session={session}/> }
        {active==='problems'&&<ProblematicsPanel clients={operationalClients} teamMembers={displayWorkspace?.teamMembers || displayWorkspace?.team || []} member={displayWorkspace?.member} session={session}/>}
        {active==='performance'&&<PilotagePerformancePage workspace={operationalWorkspace} session={session} />}
        {active==='strategic'&&<StrategicDashboard workspace={operationalWorkspace} onRefresh={refreshWorkspace} loading={workspaceLoading} />}
        {active==='administration'&&<AdministrationPage workspace={operationalWorkspace} session={session} onNavigate={go} />}
        {active==='overview'&&<Overview workspace={displayWorkspace} loading={workspaceLoading} onNavigate={go} onOpenClients={openClientDirectory} onSelectClient={selectClient} onRefresh={refreshWorkspace} />}
        {active==='platform' && platformOwnerReady && platformOwner && <PlatformPage workspace={workspace} />}
        {active==='collaborators'&&<CollaboratorsHub workspace={displayWorkspace} session={session} canManage={inventoryManager} />}
        {active==='communications'&&<CommunicationsPage supabase={supabase} session={session} member={displayWorkspace?.member} clients={operationalClients} appName="Novacab Process" />}
        {active==='clients'&&<ClientsPage clients={filteredClients} allClients={displayWorkspace?.clients || []} teamMembers={displayWorkspace?.teamMembers || displayWorkspace?.team || []} search={search} setSearch={setSearch} loading={workspaceLoading} error={workspaceError} selectedClientId={selectedClientId} directoryRequest={clientDirectoryRequest} onSelect={selectClient} onRefresh={refreshWorkspace} member={displayWorkspace?.member} userId={session?.user?.id} onDeleteClient={deleteNovacabClient} onNavigate={go} /> }
        {active==='prospects'&&<ClientCreationPage userId={session?.user?.id} member={displayWorkspace?.member} onRefreshWorkspace={refreshWorkspace} onOpenClient={clientId=>{selectClient(clientId);go('clients');}} />}
        {active==='missions'&&<MissionsPage workspace={operationalWorkspace} session={session} />}
        {active==='admin-hub'&&<AdministrationHubPage appMode="process" workspace={operationalWorkspace} session={session} onRefreshWorkspace={refreshWorkspace} />}
        {active==='bilan'&&<SuiviBilansPage workspace={operationalWorkspace} session={session} />}
        {active==='documentary'&&<DocumentaryChecklistPage workspace={displayWorkspace} session={session} initialClientId={selectedClientId} permanentOnly={permanentDocsOnly} />}
        {active==='api-integrations'&&<ApiIntegrationsPage workspace={displayWorkspace} session={session} />}
        {active==='billing'&&<BillingPage workspace={operationalWorkspace} session={session} />}
        {active==='collections'&&<CollectionsPage workspace={operationalWorkspace} session={session} />}
        {active==='takeover'&&<LifecycleHub workspace={operationalWorkspace} session={session} onRefreshWorkspace={refreshWorkspace}/>}
        {active==='closure'&&<FinMissionPage workspace={operationalWorkspace} session={session} onRefreshWorkspace={refreshWorkspace}/>}
        {active!=='administration'&&active!=='overview'&&active!=='performance'&&active!=='procedures'&&active!=='age-ago'&&active!=='admin-hub'&&active!=='bilan'&&active!=='documentary'&&active!=='api-integrations'&&active!=='collaborators'&&active!=='billing'&&active!=='collections'&&active!=='takeover'&&active!=='closure'&&active!=='depart-collaborateur'&&active!=='settings'&&active!=='platform'&&<ModulePage module={modules.find(m=>m.id===active)} onBack={()=>go('overview')}/>}
        {active==='settings'&&<SettingsPage member={displayWorkspace?.member} section={profileSection} theme={theme} setTheme={setTheme} session={session} />}
        <footer className="page-footer"><span>Novacab Process <b>·</b> Version 0.6.340</span><span><ShieldCheck size={13}/> Lecture protégée par les règles Supabase</span></footer>
      </div>
    </main>
  </div>;
}

function CollaboratorsHub({workspace,session,canManage}) {
  const [view,setView]=useState('inventory');
  return <><div className="page-heading"><div><div className="eyebrow">RESSOURCES HUMAINES & ÉQUIPEMENTS</div><h1>Gestion des collaborateurs</h1><p>Regroupez les équipements confiés et les procédures de départ dans un même espace.</p></div></div>
    <div className="client-detail-tabs" role="tablist" aria-label="Gestion des collaborateurs">
      <button className={`client-detail-tab ${view==='inventory'?'selected':''}`} onClick={()=>setView('inventory')}><ClipboardList size={15}/> Inventaire & équipements</button>
      <button className={`client-detail-tab ${view==='departure'?'selected':''}`} onClick={()=>setView('departure')}><Archive size={15}/> Départ & restitution</button>
    </div>
    {view==='inventory'?<InventoryPage workspace={workspace} session={session} canManage={canManage}/>:<DepartCollaborateurPage workspace={workspace} session={session} canManage={canManage}/>}
  </>;
}
function LifecycleHub({workspace,session,onRefreshWorkspace}){const [view,setView]=useState('takeover');return <><div className="page-heading"><div><div className="eyebrow">CYCLE DE VIE DES DOSSIERS</div><h1>Cycle de vie des dossiers</h1><p>Centralisez les entrées, les transferts et les sorties de dossiers dans un même espace.</p></div></div><div className="client-detail-tabs" role="tablist" aria-label="Cycle de vie des dossiers"><button className={`client-detail-tab ${view==='takeover'?'selected':''}`} onClick={()=>setView('takeover')}><FolderOpen size={15}/> Reprises de dossiers</button><button className={`client-detail-tab ${view==='transitions'?'selected':''}`} onClick={()=>setView('transitions')}><ArrowRight size={15}/> Transitions</button><button className={`client-detail-tab ${view==='closure'?'selected':''}`} onClick={()=>setView('closure')}><Archive size={15}/> Fin de mission</button></div>{view==='takeover'?<TakeoverPage workspace={workspace} session={session}/>:view==='transitions'?<TransitionPage workspace={workspace} session={session}/>:<FinMissionPage workspace={workspace} session={session} onRefreshWorkspace={onRefreshWorkspace}/>}</>}
function Login({email,setEmail,password,setPassword,confirmPassword,setConfirmPassword,signupName,setSignupName,authMode,setAuthMode,resetNotice,onReset,onSignup,onSubmit,onSetPassword,busy,error,configured}) {
 const isPasswordSetup = authMode === 'set-password';
 const submit = isPasswordSetup ? onSetPassword : authMode==='reset' ? onReset : authMode==='signup' ? onSignup : onSubmit;
 return <div className="login-page auth-screen auth-screen-branded"><section className="auth-brand-panel"><div className="auth-brand-lockup"><img src="/novacab-mark.svg" alt="NOVACAB"/><div><strong>NOVACAB</strong><small>TOUT VOTRE CABINET. UN SEUL PILOTE. ⭐</small></div></div><div className="auth-brand-copy"><span className="auth-kicker">VOS PROCÉDURES, ENFIN CONNECTÉES</span><h1>Vos missions.<br/><em>Une vision claire.</em></h1><p>Votre espace d’administration et de pilotage opérationnel du cabinet. Suivez les processus, coordonnez vos équipes et gardez le contrôle sur chaque étape.</p><ul><li><CheckCircle2 size={18}/> Parcours de mission centralisés</li><li><CheckCircle2 size={18}/> Passerelles métiers communicantes</li><li><CheckCircle2 size={18}/> Suivi des échéances et alertes</li></ul></div><div className="auth-brand-foot">NOVACAB PROCESS · ADMINISTRATION</div></section><section className="login-right auth-form-side"><form className="login-card" onSubmit={submit}><div className="login-card-brand"><img src="/novacab-mark.svg" alt="NOVACAB"/><strong>NOVACAB</strong></div>{!isPasswordSetup&&<div className="login-tabs"><button type="button" className={authMode==='login'?'active':''} onClick={()=>setAuthMode('login')}>Connexion</button><button type="button" className={authMode==='signup'?'active':''} onClick={()=>setAuthMode('signup')}>Inscription</button></div>}<h2>{isPasswordSetup?'Créer votre mot de passe':authMode==='reset'?'Mot de passe oublié':authMode==='signup'?'Créer une demande d’accès':'Connexion'}</h2><p>{isPasswordSetup?'Votre invitation est presque terminée. Choisissez un mot de passe personnel pour sécuriser votre accès.':authMode==='signup'?'Votre compte sera activé après validation administrative.':authMode==='reset'?'Recevez un lien sécurisé pour réinitialiser votre mot de passe.':'Accédez à votre espace Novacab Administration.'}</p>{authMode==='signup'&&<><label>Nom et prénom</label><div className="input-wrap"><Users size={17}/><input value={signupName} onChange={e=>setSignupName(e.target.value)} required placeholder="Nom Prénom"/></div></>}<label>Adresse e-mail</label><div className="input-wrap"><Users size={17}/><input type="email" autoComplete="username" required placeholder="nom@cabinet.fr" value={email} onChange={e=>setEmail(e.target.value)} readOnly={isPasswordSetup}/></div>{authMode!=='reset'&&<><label>{isPasswordSetup?'Nouveau mot de passe':'Mot de passe'}</label><div className="input-wrap"><ShieldCheck size={17}/><input type="password" autoComplete={isPasswordSetup||authMode==='signup'?'new-password':'current-password'} minLength={8} required placeholder="8 caractères minimum" value={password} onChange={e=>setPassword(e.target.value)}/></div></>}{isPasswordSetup&&<><label>Confirmer le mot de passe</label><div className="input-wrap"><ShieldCheck size={17}/><input type="password" autoComplete="new-password" minLength={8} required placeholder="Saisissez à nouveau le mot de passe" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></div></>}{error&&<div className="auth-error"><AlertCircle size={16}/>{error}</div>}{resetNotice&&<div className="auth-success">{resetNotice}</div>}<button className="primary-button login-submit" disabled={busy}>{busy?'Veuillez patienter…':isPasswordSetup?'Enregistrer mon mot de passe':authMode==='reset'?'Envoyer le lien':authMode==='signup'?'Envoyer ma demande':<>Se connecter <ArrowRight size={17}/></>}</button>{authMode==='login'&&<button type="button" className="auth-link" onClick={()=>setAuthMode('reset')}>Mot de passe oublié ?</button>}{authMode==='reset'&&<button type="button" className="auth-link" onClick={()=>setAuthMode('login')}>Retour à la connexion</button>}<div className={`auth-status ${configured?'ready':'pending'}`}><span/>{configured?'Authentification commune prête à être utilisée':'Configuration Supabase à renseigner'}</div>{!isPasswordSetup&&<div className="login-note"><ShieldCheck size={14}/> Accès soumis à validation administrative lors d’une première inscription.</div>}</form></section></div>;
}

function Overview({workspace,loading,onNavigate,onOpenClients,onSelectClient,onRefresh}) {
  const clients = workspace?.clients || [];
  const member = workspace?.member;
  const activeClients = clients.filter(isActiveNovacabClient);
  const archivedClients = clients.filter(isArchivedNovacabClient);
  const inactiveClients = clients.filter(client => !isArchivedNovacabClient(client) && ['inactif','inactive'].includes(String(client.statutDossier||'').toLowerCase()));
  const transferredClients = clients.filter(client => !isArchivedNovacabClient(client) && /transf/.test(String(client.statutDossier||'').toLowerCase()));
  const otherClients = clients.filter(client => !isActiveNovacabClient(client) && !isArchivedNovacabClient(client));
  const missingExpert = activeClients.filter(client => !client.expertId && !client.expertName);
  const missingCdm = activeClients.filter(client => !client.chefMissionId && !client.chefMissionName);
  const missingCollaborator = activeClients.filter(client => !client.responsableId && !client.responsableName && !client.collaborateurAssistantId && !client.collaborateurAssistantName);
  const missingLegalForm = activeClients.filter(client => !client.formeJuridique);
  const missingClosing = activeClients.filter(client => !client.dateCloture);
  const assignmentIssues = new Set([...missingExpert,...missingCdm,...missingCollaborator]).size;
  const recentClients = [...clients].filter(client => client.dateCreation).sort((a,b) => String(b.dateCreation).localeCompare(String(a.dateCreation))).slice(0,5);
  const openClientList = (request = { type: 'all', label: 'Tous les dossiers' }) => onOpenClients(request);
  const assignmentIssueClients = [...new Map([...missingExpert,...missingCdm,...missingCollaborator].map(client=>[String(client.id),client])).values()];
  return <>
    <div className="page-heading overview-heading"><div><div className="eyebrow">PILOTAGE DU CABINET</div><h1>Vue d'ensemble <span className="wave">✦</span></h1><p>{member?.cabinetNom ? `${member.cabinetNom} · ` : ''}Votre activité, vos portefeuilles et les points à surveiller.</p></div><button className="secondary-button refresh-action" onClick={onRefresh} disabled={loading}><RefreshCw size={15} className={loading?'spin':''}/> Actualiser</button></div>
    <div className="bridge-status overview-connection"><div className="bridge-status-icon"><Database size={18}/></div><div><strong>{loading?'Synchronisation du référentiel…':workspace?'Données Novacab synchronisées':'Référentiel en attente de connexion'}</strong><span>{workspace?.loadedAt ? `Dernière actualisation : ${new Date(workspace.loadedAt).toLocaleString('fr-FR')}` : 'Les données du portefeuille sont consultées en lecture seule depuis Novacab.'}</span></div><span className="status-chip">{loading?'Synchronisation':'Source Novacab'}</span></div>
    {workspace?.diagnostics&&<details className="overview-diagnostics"><summary>Diagnostic de synchronisation Novacab · informations techniques (lignes Après RLS)</summary><div className="overview-diagnostics-grid"><span>Lignes Supabase<b>{workspace.diagnostics.supabaseRowsReturned}</b></span><span>Dossiers visibles<b>{workspace.diagnostics.clientsAfterRoleFilter}</b></span><span>Corbeille Novacab<b>{workspace.diagnostics.clientsInNovacabTrash}</b></span><span>Écart du filtre de rôle<b>{workspace.diagnostics.clientsRemovedByRoleFilter}</b></span><span>Profil Novacab<b>{workspace.diagnostics.teamRowResolved?'Identifié':'Non identifié'}</b></span><span>Portefeuille<b>{workspace.diagnostics.portfolioResolved?'Identifié':'Non identifié'}</b></span></div></details>}
    <section className="overview-section"><div className="overview-section-title"><div><span className="eyebrow">VOTRE PORTEFEUILLE</span><h2>Les chiffres essentiels</h2><p>Comptage des dossiers visibles par votre profil Novacab.</p></div><button className="text-button" onClick={openClientList}>Ouvrir le répertoire <ArrowRight size={15}/></button></div>
      <div className="overview-kpis">
        <button className="overview-kpi" onClick={()=>openClientList({type:'active',label:'Dossiers actifs'})}><span className="overview-kpi-icon"><Building2 size={18}/></span><span className="overview-kpi-label">Dossiers actifs</span><strong>{loading?'…':activeClients.length}</strong><small>Portefeuille en cours <ArrowRight size={12}/></small></button>
        <button className="overview-kpi" onClick={()=>openClientList({type:'other',label:'Hors portefeuille actif'})}><span className="overview-kpi-icon violet"><FolderOpen size={18}/></span><span className="overview-kpi-label">Hors portefeuille actif</span><strong>{loading?'…':otherClients.length}</strong><small>Inactifs et transférés <ArrowRight size={12}/></small></button>
        <button className="overview-kpi" onClick={()=>openClientList({type:'archived',label:'Dossiers archivés'})}><span className="overview-kpi-icon amber"><Archive size={18}/></span><span className="overview-kpi-label">Dossiers archivés</span><strong>{loading?'…':archivedClients.length}</strong><small>Historique conservé <ArrowRight size={12}/></small></button>
        <button className={`overview-kpi ${assignmentIssues?'warning':''}`} onClick={()=>openClientList({type:'ids',label:'Affectations à vérifier',ids:assignmentIssueClients.map(c=>String(c.id))})}><span className="overview-kpi-icon rose"><Users size={18}/></span><span className="overview-kpi-label">Affectations à vérifier</span><strong>{loading?'…':assignmentIssues}</strong><small>Au moins un rôle manquant <ArrowRight size={12}/></small></button>
      </div>
    </section>
    <div className="overview-content-grid">
      <section className="panel overview-quality"><div className="overview-panel-heading"><div><span className="eyebrow">QUALITÉ DU RÉFÉRENTIEL</span><h3>Points de vigilance</h3><p>Contrôles calculés sur les dossiers actifs visibles.</p></div><span className={assignmentIssues?'overview-status warning':'overview-status ok'}>{assignmentIssues?'À vérifier':'Affectations complètes'}</span></div>
        <button className="overview-check-row" onClick={()=>openClientList({type:'ids',label:'Affectations incomplètes',ids:assignmentIssueClients.map(c=>String(c.id))})}><span className="overview-check-icon"><Users size={16}/></span><span><strong>Affectations incomplètes</strong><small>Expert, chef de mission ou collaborateur absent</small></span><b>{loading?'…':assignmentIssues}</b><ChevronRight size={15}/></button>
        <button className="overview-check-row" onClick={()=>openClientList({type:'ids',label:'Forme juridique non renseignée',ids:missingLegalForm.map(c=>String(c.id))})}><span className="overview-check-icon"><BriefcaseBusiness size={16}/></span><span><strong>Forme juridique non renseignée</strong><small>À compléter dans la fiche client Novacab</small></span><b>{loading?'…':missingLegalForm.length}</b><ChevronRight size={15}/></button>
        <button className="overview-check-row" onClick={()=>openClientList({type:'ids',label:'Date de clôture absente',ids:missingClosing.map(c=>String(c.id))})}><span className="overview-check-icon"><CalendarDays size={16}/></span><span><strong>Date de clôture absente</strong><small>Information utile au suivi des échéances</small></span><b>{loading?'…':missingClosing.length}</b><ChevronRight size={15}/></button>
        <div className="overview-quality-foot"><span>{inactiveClients.length} inactif(s)</span><span>{transferredClients.length} transféré(s)</span><span>{missingExpert.length} sans expert</span></div>
      </section>
      <section className="panel overview-actions"><div className="overview-panel-heading"><div><span className="eyebrow">ACCÈS RAPIDES</span><h3>Vos espaces de travail</h3><p>Accédez directement aux outils opérationnels.</p></div></div>
        <button className="overview-action-card" onClick={()=>onNavigate('strategic')}><span className="overview-action-icon blue"><BarChart3 size={18}/></span><span><strong>Budgets & indicateurs</strong><small>Budgets individuels et pilotage financier</small></span><ArrowRight size={16}/></button>
        <button className="overview-action-card" onClick={()=>onNavigate('bilan')}><span className="overview-action-icon green"><FileBarChart2 size={18}/></span><span><strong>Suivi des dépôts de bilans</strong><small>Échéances, affectations et dossiers à suivre</small></span><ArrowRight size={16}/></button>
        <button className="overview-action-card" onClick={()=>onNavigate('administration')}><span className="overview-action-icon violet"><ClipboardList size={18}/></span><span><strong>Administration & Direction</strong><small>Demandes et traitement administratif</small></span><ArrowRight size={16}/></button>
        <button className="overview-action-card" onClick={openClientList}><span className="overview-action-icon amber"><Search size={18}/></span><span><strong>Répertoire clients</strong><small>Retrouver un dossier et sa fiche complète</small></span><ArrowRight size={16}/></button>
      </section>
    </div>
    <div className="overview-bottom-grid">
      <section className="panel overview-status-panel"><div className="overview-panel-heading"><div><span className="eyebrow">RÉPARTITION</span><h3>État des dossiers</h3><p>Vue synthétique du périmètre accessible.</p></div></div>
        {[['Actifs',activeClients.length,'active'],['Inactifs',inactiveClients.length,'inactive'],['Transférés',transferredClients.length,'transferred'],['Archivés',archivedClients.length,'archived']].map(([label,count,key])=><button key={key} className="overview-distribution-row" onClick={()=>openClientList({type:key==='active'?'active':key==='archived'?'archived':key==='inactive'?'inactive':key==='transferred'?'transferred':'other',label:`Dossiers ${label.toLowerCase()}`})}><span>{label}</span><span className="overview-distribution-track"><i className={key} style={{width:`${clients.length?Math.min(100,count/clients.length*100):0}%`}}/></span><strong>{loading?'…':count}</strong></button>)}
        <small className="overview-note">Les dossiers hors actifs et archivés restent consultables dans le répertoire, mais sont séparés du portefeuille actif.</small>
      </section>
      <section className="panel overview-recent"><div className="overview-panel-heading"><div><span className="eyebrow">SUIVI DU RÉFÉRENTIEL</span><h3>Dossiers récemment créés</h3><p>Selon la date de création renseignée dans Novacab.</p></div><button className="text-button" onClick={openClientList}>Tout voir <ArrowRight size={14}/></button></div>
        {recentClients.length ? recentClients.map(client=><ClientCompactRow key={client.id} client={client} onClick={()=>{onSelectClient(client.id);onNavigate('clients');}}/>):<div className="overview-empty"><Clock3 size={20}/><span>Aucune date de création exploitable n'est renseignée dans les dossiers visibles.</span></div>}
      </section>
    </div>
    <section className="panel modules-panel overview-modules"><div className="panel-heading"><div><h3>Environnements Novacab Process</h3><p>Accès aux modules disponibles pour votre espace.</p></div><span className="module-count">{navigationModules.length} espaces</span></div><div className="module-grid">{navigationModules.map(m=><button className="module-card" key={m.id} onClick={()=>onNavigate(m.id)}><div className={`module-icon ${m.color}`}><m.icon size={19}/></div><div className="module-copy"><strong>{m.title}</strong><span>{m.desc}</span></div><div className={`module-state ${m.state==='Actif'?'active':''}`}>{m.state==='Actif'?<Check size={12}/>:<span/>}{m.state}</div><ChevronRight className="module-arrow" size={17}/></button>)}</div></section>
  </>;
}

function Stat({icon:Icon,label,value,delta,color}) { return <div className="stat-card"><div className={`stat-icon ${color}`}><Icon size={19}/></div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-delta neutral"><span className="delta-dot"/>{delta}</span></div>; }

function ClientCompactRow({client,onClick}) { return <button className="client-compact-row" onClick={onClick}><span className="client-avatar">{client.nom.slice(0,1).toUpperCase()}</span><span className="client-compact-main"><strong>{client.nom}</strong><small>{client.siren ? `SIREN ${client.siren}` : `Référence ${client.id}`}</small></span><ChevronRight size={16}/></button>; }

function CompletenessIndicator({value=0}) { const pct=Math.max(0,Math.min(100,Number(value)||0)); const tone=pct>=80?'good':pct>=40?'mid':'low'; return <div className={`client-completeness ${tone}`} aria-label={`Fiche complétée à ${pct} %`}><span className="client-completeness-track"><i style={{width:`${pct}%`}}/></span><strong>{pct} %</strong></div>; }

function ClientsPage({clients,allClients,teamMembers,search,setSearch,loading,error,selectedClientId,directoryRequest,onSelect,onRefresh,member,userId,onDeleteClient,onNavigate}) {
  const [directoryView, setDirectoryView] = useState('active');
  const [softwareFilter, setSoftwareFilter] = useState('all');
  const [customIds, setCustomIds] = useState(null);
  const [customLabel, setCustomLabel] = useState('');
  const [selectedDistributionKey, setSelectedDistributionKey] = useState(null);
  useEffect(()=>{ if (!directoryRequest) return; setCustomIds(directoryRequest.type==='ids'?new Set((directoryRequest.ids||[]).map(String)):null); setCustomLabel(directoryRequest.label||''); setDirectoryView(directoryRequest.type==='ids'?'custom':directoryRequest.type); },[directoryRequest?.token]);
  const selected = allClients.find(client=>client.id===selectedClientId) || null;
  const directoryCounts = countClientDirectory(allClients);
  const { active: activeCount, archived: archivedCount, inactive: inactiveCount, transferred: transferredCount, other: otherStatusCount } = directoryCounts;
  const directoryClients = filterClientDirectory(clients, directoryView, customIds);
  const softwareSummary = summarizeAccountingSoftware(directoryClients);
  const softwareOptions = [...new Set(['MyUnisoft', 'Quadra', 'Sage', 'Cegid', ...softwareSummary.filter(item=>item.software!==UNREPORTED_ACCOUNTING_SOFTWARE).map(item=>item.software)])];
  const visibleClients = filterClientsByAccountingSoftware(directoryClients, softwareFilter);
  const exportPortfolio = async () => {
    try {
      const ids=allClients.map(c=>String(c.id)); const profiles=new Map();
      const portefeuilleId=member?.portefeuilleId || member?.portefeuille_id;
      if(portefeuilleId){ const {data,error}=await supabase.from('pilotage_client_profiles').select('*').eq('portefeuille_id',String(portefeuilleId)); if(error) throw error; (data||[]).forEach(row=>profiles.set(String(row.client_id),row)); }
      downloadClientPortfolioXlsx(allClients,profiles,'Novacab-Process');
    } catch(e){ window.alert(`Export impossible : ${e.message||e}`); }
  };
  const teamName = (client, kind) => kind === 'cdm'
    ? (client.chefMissionName || client.expertName || '—')
    : (client.responsableName || client.collaborateurAssistantName || '—');
  if (selected) return <ClientProfilePage client={selected} member={member} userId={userId} onRefresh={onRefresh} onBack={()=>onSelect('')} onDelete={onDeleteClient} onOpenDocumentary={()=>onNavigate?.('documentary')} />;
  return <>
    <div className="page-heading"><div><div className="eyebrow">GESTION DU PORTEFEUILLE</div><h1>Clients Novacab</h1><p>Un espace centralisé pour retrouver les dossiers, leurs responsables et leur statut.</p></div><button className="secondary-button refresh-action" onClick={onRefresh} disabled={loading}><RefreshCw size={15} className={loading?'spin':''}/> Actualiser les données</button></div>
    <div className="bridge-status"><div className="bridge-status-icon"><ShieldCheck size={18}/></div><div><strong>Référentiel Novacab connecté</strong><span>Les informations clients et les affectations sont synchronisées depuis Novacab. Les données sources ne sont pas modifiées ici.</span></div><span className="status-chip">{allClients.length} dossiers</span></div>
    <div className="client-directory-summary">
      <button className={directoryView==='active'?'selected':''} onClick={()=>setDirectoryView('active')}><span>Dossiers actifs</span><strong>{activeCount}</strong><small>Portefeuille en cours</small></button>
      <button className={directoryView==='inactive'?'selected':''} onClick={()=>setDirectoryView('inactive')}><span>Dossiers inactifs</span><strong>{inactiveCount}</strong><small>Hors portefeuille actif</small></button>
      <button className={directoryView==='transferred'?'selected':''} onClick={()=>setDirectoryView('transferred')}><span>Dossiers transférés</span><strong>{transferredCount}</strong><small>Historique conservé</small></button>
      <button className={directoryView==='archived'?'selected':''} onClick={()=>setDirectoryView('archived')}><span>Dossiers archivés</span><strong>{archivedCount}</strong><small>Archives consultables</small></button>
    </div>
    <PortfolioDistribution scope={allClients.filter(client=>!isArchivedNovacabClient(client)).map(client=>({...client,chefMission:client.chefMission||client.chefMissionName||client.expertName,collab:client.collab||client.responsableName||client.collaborateurAssistantName}))} teamMembers={teamMembers || []} loading={loading} selectedKey={selectedDistributionKey} onSelect={row=>{setSelectedDistributionKey(row.key);setCustomIds(new Set([...row.ids]));setCustomLabel(`Responsable : ${row.nom}`);setDirectoryView('custom');}} />
    <section className="panel client-directory">
      <div className="client-directory-heading"><div><h3>Répertoire des dossiers</h3><p>Ouvrez une ligne pour accéder à la fiche complète du client.</p></div><button className="secondary-button" onClick={exportPortfolio} disabled={loading||!allClients.length}><Download size={15}/> Exporter les fiches clients</button><span className="result-count">{directoryView==='custom'?customLabel:directoryView==='active'?'Dossiers actifs':directoryView==='archived'?'Dossiers archivés':directoryView==='inactive'?'Dossiers inactifs':directoryView==='transferred'?'Dossiers transférés':directoryView==='other'?'Hors portefeuille actif':'Tous les dossiers'} · {visibleClients.length} résultat(s)</span></div>
      <div className="list-toolbar"><div className="search-box"><Search size={17}/><input placeholder="Rechercher par client, SIREN, SIRET ou logiciel…" value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button className="client-search-clear" onClick={()=>setSearch('')} aria-label="Effacer la recherche"><X size={14}/></button>}</div><div className="client-view-switch">{directoryView==='custom'&&<button className="selected" onClick={()=>{setDirectoryView('active');setCustomIds(null);setCustomLabel('');setSelectedDistributionKey(null);}}>Filtre ciblé : {customLabel} ({visibleClients.length})</button>}<button className={directoryView==='all'?'selected':''} onClick={()=>setDirectoryView('all')}>Tous les dossiers ({allClients.length})</button><button className={directoryView==='other'?'selected':''} onClick={()=>setDirectoryView('other')}>Hors actifs ({otherStatusCount})</button></div></div>
      <div className="software-controls"><label className="software-filter-control">Logiciel comptable<select value={softwareFilter} onChange={event=>setSoftwareFilter(event.target.value)}><option value="all">Tous les logiciels</option>{softwareOptions.map(software=><option key={software} value={software}>{software}</option>)}<option value={UNREPORTED_ACCOUNTING_SOFTWARE}>Non renseigné</option></select></label><p className="software-summary-hint">Cliquez sur un logiciel pour filtrer les dossiers. Cliquez à nouveau pour tout afficher.</p><div className="software-summary">{softwareSummary.map(item=><button type="button" key={item.software} aria-pressed={softwareFilter===item.software} aria-label={`Filtrer les dossiers ${item.label} : ${item.count} (${item.percentage}%)`} title={`Filtrer par ${item.label}`} className={softwareFilter===item.software?'selected':''} onClick={()=>setSoftwareFilter(current=>current===item.software?'all':item.software)}><strong>{item.count}</strong><span>{item.label}</span><small>{item.percentage}%</small></button>)}</div></div>
      {loading?<div className="empty-state"><RefreshCw className="spin" size={24}/><strong>Lecture des clients Novacab…</strong></div>:visibleClients.length===0?<div className="empty-state"><Building2 size={26}/><strong>{error?'Lecture indisponible':directoryView==='archived'?'Aucun dossier archivé':directoryView==='inactive'?'Aucun dossier inactif':directoryView==='transferred'?'Aucun dossier transféré':'Aucun dossier trouvé'}</strong><span>{error||'Aucun dossier ne correspond à ce contrôle. Essayez une autre recherche ou changez de filtre.'}</span></div>:
      <div className="client-table-wrap"><table className="client-portfolio-table"><thead><tr><th>Client</th><th>Logiciel comptable</th><th>CDM</th><th>Collaborateur</th><th>Statut</th><th>Fiche complétée</th><th>SharePoint</th><th></th></tr></thead><tbody>{visibleClients.map(client=><tr key={client.id} onClick={()=>onSelect(client.id)} tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(client.id);}}}><td><div className="client-table-identity"><span className="client-avatar">{String(client.nom||'?').slice(0,1).toUpperCase()}</span><span className="client-directory-copy"><strong>{client.nom}</strong><small>{client.siren?`SIREN ${client.siren}`:client.siret?`SIRET ${client.siret}`:`Réf. ${client.id}`}</small></span></div></td><td>{getClientAccountingSoftware(client)||<span className="table-hint">Non renseigné</span>}</td><td>{teamName(client,'cdm')}</td><td>{teamName(client,'collaborateur')}</td><td><span className={`client-status-tag ${isArchivedNovacabClient(client)?'archived':isActiveNovacabClient(client)?'active':'other'}`}>{isArchivedNovacabClient(client)?'Archivé':novacabClientStatusLabel(client.statutDossier)}</span></td><td><CompletenessIndicator value={completeness(client.clientProfile||{},client)} /></td><td>{client.sharepointUrl?<a href={client.sharepointUrl} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="client-open-label">Ouvrir SharePoint</a>:<span className="table-hint">À renseigner</span>}</td><td><span className="client-open-label">Ouvrir</span><ChevronRight size={16}/></td></tr>)}</tbody></table></div>}
    </section>
  </>;
}


function PortfolioDistribution({scope,teamMembers,loading,selectedKey,onSelect}){
  const [open,setOpen]=useState(false);
  const dist=useMemo(()=>computeDistribution(scope,teamMembers),[scope,teamMembers]);
  return <section className="panel dist-panel"><div className="panel-heading"><div><h3>Répartition de mes dossiers</h3><p>Le total du périmètre compte chaque dossier une seule fois. Les affectations restent détaillées par responsable ; les parts peuvent se chevaucher lorsqu’un dossier est partagé.</p></div><button className="text-button" onClick={()=>setOpen(value=>!value)} aria-expanded={open}>{open?'Masquer':'Afficher'}</button></div>
    {open&&<><div className="dist-summary"><div><span>Dossiers dans mon périmètre</span><strong>{loading?'…':dist.total}</strong></div><div><span>Responsables visibles</span><strong>{loading?'…':dist.rows.length}</strong></div><div className="dist-rule"><span>Règle</span><strong>Un dossier partagé CDM / collaborateur n’est compté qu’une seule fois dans le périmètre.</strong></div></div>
    {dist.rows.length===0?<div className="dist-empty">{loading?'Chargement de la répartition…':'Aucune affectation à afficher pour ce périmètre.'}</div>:<div className="client-table-wrap"><table className="client-portfolio-table dist-table"><thead><tr><th>UTILISATEUR</th><th>FONCTION</th><th>DOSSIERS ATTRIBUÉS</th><th>PART DU PÉRIMÈTRE</th><th/></tr></thead><tbody>{dist.rows.map(row=><tr key={row.key} className={selectedKey===row.key?'dist-selected':''}><td><strong>{row.nom}</strong></td><td>{row.fonction}</td><td><strong>{row.count}</strong></td><td><div className="dist-progress"><i style={{width:`${row.part}%`}}/></div><small className="dist-percent">{row.part}%</small></td><td><button className="secondary-button" onClick={()=>onSelect(row)}>Voir les dossiers <ChevronRight size={13}/></button></td></tr>)}</tbody></table></div>}
    {dist.unassigned>0&&<div className="dist-unassigned"><AlertCircle size={15}/> {dist.unassigned} dossier{dist.unassigned>1?'s':''} du périmètre {dist.unassigned>1?'n’ont':'n’a'} aucun responsable renseigné.</div>}</>}</section>;
}

function ModulePage({module,onBack}) { if(!module)return null; const Icon=module.icon; return <div className="module-placeholder"><button className="back-link" onClick={onBack}><ChevronLeft size={16}/> Retour au tableau de bord</button><div className={`large-module-icon ${module.color}`}><Icon size={28}/></div><div className="eyebrow">PASSERELLE MÉTIER</div><h1>{module.title}</h1><p>{module.desc}.</p><div className="build-card"><div className="build-icon"><Zap size={19}/></div><div><strong>Passerelle prévue dans la feuille de route</strong><span>Cet espace est réservé. Son fonctionnement métier sera développé et raccordé aux données partagées après validation de l'architecture et des droits d'accès.</span></div></div><div className="build-checks"><div><CheckCircle2 size={17}/> Application indépendante</div><div><CheckCircle2 size={17}/> Authentification Novacab commune</div><div><Clock3 size={17}/> Raccordement métier à venir</div></div></div>; }
function SimplePage({icon:Icon,title,subtitle,text}) { return <div className="simple-page"><div className="large-module-icon blue"><Icon size={27}/></div><div className="eyebrow">NOVACAB PROCESS</div><h1>{title}</h1><p>{subtitle}</p><div className="build-card"><div className="build-icon"><LifeBuoy size={19}/></div><div><strong>Espace préparé</strong><span>{text}</span></div></div></div>; }
function pageTitle(id) { return ({communications:'Communications',overview:"Vue d'ensemble",strategic:'Budget',performance:'Pilotage & Performance',administration:'Administration & Direction',clients:'Clients Novacab',prospects:'Prospects & création de clients',calendar:"Planning & Échéances",alerts:"Alertes & blocages",settings:"Paramètres",inventory:'Gestion des collaborateurs','depart-collaborateur':'Gestion des collaborateurs',collaborators:'Gestion des collaborateurs','api-integrations':'Applications connectées',collections:"Encaissements",'admin-hub':'Outils administratifs',platform:'Plateforme',documentary:'Check-list des dossiers',...Object.fromEntries(modules.map(m=>[m.id,m.title]))})[id]||'Novacab Process'; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
import '../../../packages/ui/src/novacab-original-brand.css';
import '../../../packages/ui/src/novacab-form-system.css';
import '../../../packages/ui/src/novacab-light-theme.css';
import '../../../packages/ui/src/novacab-navigation.css';
import '../../../packages/ui/src/novacab-comfort.css';
import '../../../packages/ui/src/novacab-shell.js';
import '../../../packages/ui/src/novacab-brand-system.css';
import '../../../packages/ui/src/novacab-clarte-nova.css';
import '../../../packages/ui/src/novacab-clarte-nova.js';
