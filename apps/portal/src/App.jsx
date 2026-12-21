import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight, BriefcaseBusiness, Building2, Clock3,
  CheckCircle2, ChevronRight, FileSearch, FileText, KeyRound, FileOutput,
  LayoutGrid, LoaderCircle, LogOut, Mail, ShieldCheck, Sparkles,
  Wallet, Landmark, Bot, FolderOpen, Search, Bell, Users, Settings,
  SlidersHorizontal, ClipboardList, Plus, LockKeyhole, Scale, Star, PanelLeftClose,
} from 'lucide-react';
import { watchSupabaseSession } from '@novacab/auth';
import { createNovacabSupabaseClient } from '@novacab/database';
import { isActiveMember, resolvePortalModules, requiresPortalPasswordSetup, isSuperAdmin, hasPortalAdminAccess } from './access.js';
import { appById, getFavorites, recordVisit, setAvailable, subscribe, toggleFavorite } from '../../../packages/ui/src/novacab-shell.js';

const SHELL_ID = { avis: 'suivi-avis' };
const shellId = id => SHELL_ID[id] || id;

const { supabase, isConfigured } = createNovacabSupabaseClient({ env: import.meta.env || {} });
const PROCESS_URL = String(import.meta.env.VITE_PROCESS_URL || '/process/').trim();
const COMPTA_URL = String(import.meta.env.VITE_COMPTA_URL || '/compta/').trim();
function initials(value) {
  return String(value || 'N').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'N';
}
function safeTarget(base, hash) {
  const root = base.endsWith('/') ? base : `${base}/`;
  return `${root}#/${hash}`;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requiresPasswordSetup, setRequiresPasswordSetup] = useState(false);
  const [requiresPlatformActivation, setRequiresPlatformActivation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [member, setMember] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileRevision, setProfileRevision] = useState(0);
  const [ofxBridgeAccess, setOfxBridgeAccess] = useState(false);
  const [productAccess, setProductAccess] = useState({ compta: false, process: false, suiviAvis: false, paperasse: false, temps: false, timeTracking: false, facturation: false });

  useEffect(() => watchSupabaseSession(supabase, {
    onSession: (next, event) => {
      setSession(next);
      if (!next) {
        setRequiresPasswordSetup(false);
        setRequiresPlatformActivation(false);
        setPassword(''); setConfirmPassword('');
      }
      if (requiresPortalPasswordSetup(event, next?.user)) setRequiresPasswordSetup(true);
      if (next?.user?.user_metadata?.invited_by_platform === true) setRequiresPlatformActivation(true);
    },
    onReady: () => setAuthReady(true),
  }), []);

  useEffect(() => {
    if (!session?.user?.id) {
      setMember(null);
      setOfxBridgeAccess(false);
      setProductAccess({ compta: false, process: false, suiviAvis: false, paperasse: false, temps: false, timeTracking: false, facturation: false });
      setProfileError('');
      setProfileLoading(false);
      return undefined;
    }
    let cancelled = false;
    setProfileLoading(true);
    setProfileError('');
    (async () => {
      const { data, error: queryError } = await supabase
        .from('team')
        .select('id,nom,email,role,roles,statut,portefeuille_id,cabinet_nom,auth_user_id')
        .eq('auth_user_id', session.user.id)
        .limit(1)
        .maybeSingle();
      if (queryError) throw new Error(`Lecture du profil Novacab impossible : ${queryError.message}`);
      if (!data) throw new Error('Aucun profil collaborateur Novacab n’est rattaché à ce compte. Contactez un administrateur.');
      if (!isActiveMember(data)) throw new Error('Votre profil Novacab n’est pas actif. Contactez un administrateur.');
      if (session.user.user_metadata?.access_status === 'pending') throw new Error('Votre demande d’accès est en attente de validation.');
      const slugs = ['novacab-compta', 'novacab-process', 'ofx-bridge', 'suivi-avis', 'paperasse', 'novacab-temps', 'encaissement'];
      const access = { 'novacab-compta': isSuperAdmin(data), 'novacab-process': isSuperAdmin(data), 'ofx-bridge': isSuperAdmin(data), 'suivi-avis': isSuperAdmin(data), paperasse: isSuperAdmin(data), 'novacab-temps': isSuperAdmin(data), 'encaissement': isSuperAdmin(data) };
      if (!isSuperAdmin(data) && data.portefeuille_id) {
        const { data: grants, error: grantsError } = await supabase.from('novacab_cabinet_software_access')
          .select('software_slug,is_enabled,software:novacab_platform_software!novacab_cabinet_software_access_software_slug_fkey(is_active,lifecycle_status,launch_path)')
          .eq('portefeuille_id', data.portefeuille_id).in('software_slug', slugs);
        if (grantsError) throw new Error(`Vérification des habilitations logicielles impossible : ${grantsError.message}`);
        for (const grant of grants || []) {
          const eligible = grant.software?.is_active === true && grant.software?.lifecycle_status === 'available' && !!grant.software?.launch_path && grant.software.launch_path.startsWith('/') && !grant.software.launch_path.startsWith('//');
          access[grant.software_slug] = grant.is_enabled === true && eligible;
        }
        if (data.id) {
          const { data: overrides, error: overridesError } = await supabase.from('novacab_team_software_access')
            .select('software_slug,is_enabled,software:novacab_platform_software!novacab_team_software_access_software_slug_fkey(is_active,lifecycle_status,launch_path)')
            .eq('team_id', String(data.id)).in('software_slug', slugs);
          if (overridesError) throw new Error(`Vérification des droits individuels impossible : ${overridesError.message}`);
          for (const override of overrides || []) {
            const eligible = override.software?.is_active === true && override.software?.lifecycle_status === 'available' && !!override.software?.launch_path && override.software.launch_path.startsWith('/') && !override.software.launch_path.startsWith('//');
            access[override.software_slug] = override.is_enabled === true && eligible && access[override.software_slug] === true;
          }
        }
      }
      if (!cancelled) {
        setMember(data);
        setOfxBridgeAccess(access['ofx-bridge'] === true);
        setProductAccess({ compta: access['novacab-compta'] === true, process: access['novacab-process'] === true, suiviAvis: access['suivi-avis'] === true, paperasse: access.paperasse === true, temps: access['novacab-temps'] === true, timeTracking: access['novacab-temps'] === true, facturation: access['encaissement'] === true });
      }
    })().catch(err => {
      if (!cancelled) {
        setMember(null);
        setProfileError(err?.message || 'Vérification du profil impossible.');
      }
    }).finally(() => { if (!cancelled) setProfileLoading(false); });
    return () => { cancelled = true; };
  }, [session?.user?.id, profileRevision]);

  const moduleAccess = useMemo(() => resolvePortalModules(member, { ofxBridge: ofxBridgeAccess, ...productAccess }), [member, ofxBridgeAccess, productAccess]);
  const displayName = member?.nom || session?.user?.email?.split('@')[0] || 'Collaborateur';

  async function signIn(event) {
    event.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      if (data?.user?.user_metadata?.access_status === 'pending' && data?.user?.user_metadata?.invited_by_platform !== true) {
        await supabase.auth.signOut();
        setError('Votre demande d’accès est en attente de validation par un administrateur.');
      }
    } catch (err) {
      setError(err?.message === 'Invalid login credentials' ? 'Adresse e-mail ou mot de passe incorrect.' : (err?.message || 'Connexion impossible.'));
    } finally { setBusy(false); }
  }

  async function completePasswordSetup(event) {
    event.preventDefault();
    setError(''); setNotice('');
    if (password.length < 8) { setError('Le mot de passe doit contenir au moins 8 caractères.'); return; }
    if (password !== confirmPassword) { setError('Les deux mots de passe ne correspondent pas.'); return; }
    if (!session?.user) { setError('La session de réinitialisation a expiré. Ouvrez à nouveau le lien reçu par e-mail.'); return; }
    setBusy(true);
    try {
      const metadata = session.user.user_metadata || {};
      const isPlatformInvitation = requiresPlatformActivation || metadata.invited_by_platform === true;
      const { error: updateError } = await supabase.auth.updateUser({
        password,
        data: { ...metadata, invited_by_platform: isPlatformInvitation, password_setup_completed: true },
      });
      if (updateError) throw updateError;
      if (isPlatformInvitation) {
        // La RPC vérifie encore le marqueur d'invitation : ne le retirer qu'après activation.
        const { error: activationError } = await supabase.rpc('process_activate_invited_team_member');
        if (activationError) throw new Error(`Mot de passe enregistré, mais l'activation du compte n'a pas abouti : ${activationError.message}. Réessayez ou contactez l'administrateur.`);
        const { error: metadataError } = await supabase.auth.updateUser({ data: { ...metadata, invited_by_platform: false, password_setup_completed: true } });
        if (metadataError) console.warn('Le compte est activé, mais le nettoyage des métadonnées d’invitation reste à reprendre.', metadataError.message);
      }
      setRequiresPasswordSetup(false);
      setRequiresPlatformActivation(false);
      setProfileError(''); setProfileRevision(value => value + 1);
      setPassword(''); setConfirmPassword('');
      setNotice(isPlatformInvitation ? 'Votre mot de passe est enregistré et votre compte est activé.' : 'Votre mot de passe a été réinitialisé avec succès.');
    } catch (err) { setError(err?.message || 'Impossible d’enregistrer le mot de passe.'); }
    finally { setBusy(false); }
  }

  async function resetPassword() {
    setError(''); setNotice('');
    if (!email.trim()) { setError('Renseignez votre adresse e-mail avant de demander une réinitialisation.'); return; }
    setBusy(true);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (resetError) throw resetError;
      setNotice('Si cette adresse est connue, un e-mail de réinitialisation vient d’être envoyé.');
    } catch (err) { setError(err?.message || 'Demande de réinitialisation impossible.'); }
    finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    try { await supabase.auth.signOut(); }
    finally { setSession(null); setMember(null); setBusy(false); }
  }

  if (!isConfigured) return <StatusScreen title="Configuration requise" message="La connexion Supabase n’est pas configurée. Vérifiez les variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY." />;
  if (!authReady) return <StatusScreen title="NOVACAB 360" message="Initialisation de votre espace sécurisé…" loading />;
  if (!session) return <Login email={email} setEmail={setEmail} password={password} setPassword={setPassword} confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword} busy={busy} error={error} notice={notice} onSubmit={signIn} onReset={resetPassword} />;
  if (requiresPasswordSetup) return <Login email={session.user?.email || email} setEmail={setEmail} password={password} setPassword={setPassword} confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword} busy={busy} error={error} notice={notice} onSubmit={completePasswordSetup} passwordSetup />;
  if (profileLoading) return <StatusScreen title="Vérification de vos accès" message="Contrôle de votre profil et de vos habilitations…" loading />;
  if (profileError || !member) return <StatusScreen title="Accès non disponible" message={profileError || 'Profil Novacab introuvable.'} action={signOut} actionLabel="Se déconnecter" />;

  const modules = [
    { id: 'compta', title: 'NOVACAB Compta', description: 'Gestion comptable, dossiers clients, suivi annuel et production.', icon: Building2, href: COMPTA_URL, available: moduleAccess.compta, tone: 'blue', tag: 'Espace collaborateur' },
    { id: 'process', title: 'NOVACAB Process', description: 'Pilotage du cabinet, administration, missions et organisation.', icon: BriefcaseBusiness, href: PROCESS_URL, available: moduleAccess.process, tone: 'violet', tag: 'Espace administration' },
    { id: 'ofx-bridge', title: 'OFX Bridge', description: 'Convertir les relevés bancaires PDF en fichiers OFX ou Excel.', icon: FileOutput, href: '/ofx-bridge/', available: moduleAccess.ofxBridge, tone: 'amber', tag: 'Outil bancaire' },
    { id: 'avis', title: 'NOVACAB Suivi Avis', description: 'Avis fiscaux, créances, AMR, échéances et actions à mener.', icon: FileSearch, href: '/suivi-avis/', available: moduleAccess.taxNotices, tone: 'cyan', tag: 'Logiciel indépendant' },
    { id: 'paperasse', title: 'Ressources du cabinet', description: 'Procédures internes, guides pratiques et comptes rendus des réunions.', icon: FolderOpen, href: safeTarget('/', 'paperasse'), available: moduleAccess.paperasse, tone: 'rose', tag: 'Espace du cabinet' },
    { id: 'temps', title: 'NOVACAB Temps', description: 'Saisie individuelle des temps, suivi hebdomadaire, activités internes et absences.', icon: Clock3, href: '/temps/', available: moduleAccess.timeTracking, tone: 'teal', tag: 'Espace collaborateur' },
    { id: 'facturation', title: 'NOVACAB Facturation', description: 'Devis, factures, suivi des règlements et encaissements.', icon: Wallet, href: '/facturation/', available: moduleAccess.facturation, tone: 'teal', tag: 'Espace financier' },
  ];


  return <PlatformDashboard
    member={member}
    displayName={displayName}
    modules={modules}
    superAdmin={isSuperAdmin(member)}
    cabinetAdmin={hasPortalAdminAccess(member) && !isSuperAdmin(member)}
    onSignOut={signOut}
    busy={busy}
  />;
}

function PlatformDashboard({ member, displayName, modules, superAdmin, cabinetAdmin, onSignOut, busy }) {
  const [navExpanded, setNavExpanded] = useState(false);
  const [view, setView] = useState(() => new URLSearchParams(window.location.search).get('space') === 'paperasse' ? 'paperasse' : 'overview');
  const families = [
    { id:'accounting', title:'Gestion comptable', description:'Traitement comptable, fiscalité et révision', icon:Building2, tone:'blue', items:['process','compta'] },
    { id:'legal', title:'Gestion juridique', description:'Assemblées annuelles et suivi des avis fiscaux', icon:Scale, tone:'amber', items:['ago','avis'] },
    { id:'finance', title:'Facturation & règlements', description:'Préparation des factures, suivi et encaissements', icon:Wallet, tone:'teal', items:['facturation'] },
    { id:'banking', title:'Solutions bancaires', description:'Lecture et conversion des relevés bancaires', icon:Landmark, tone:'purple', items:['ofx-bridge'] },
    { id:'automation', title:'Automatisation', description:'Gain de temps, fiabilité et contrôle', icon:Bot, tone:'orange', items:['auto-saisie','revision'] },
    { id:'documents', title:'Gestion documentaire', description:'Classement, stockage et suivi des pièces', icon:FolderOpen, tone:'rose', items:['paperasse'] },
    { id:'organisation', title:'Organisation du cabinet', description:'Temps de travail et suivi des activités', icon:Clock3, tone:'teal', items:['temps'] },
  ];
  // La famille Automatisation reste réservée au Super Admin tant que ses logiciels sont en préparation.
  const visibleFamilies = families.filter(f => f.id !== 'automation' || superAdmin);
  const all = [
    ...modules,
    {id:'auto-saisie',title:'NOVACAB Auto-Saisie',description:'Automatisation supervisée des imputations.',available:false,href:null,icon:Bot,status:'En préparation'},
    {id:'revision',title:'NOVACAB Révision',description:'Contrôle des comptes et détection des anomalies.',available:false,href:null,icon:ClipboardList,status:'En préparation'},
    
  ];
  const byId = Object.fromEntries(all.map(item => [item.id,item]));
  const [, bump] = useState(0);
  useEffect(() => subscribe(() => bump(n => n + 1)), []);
  useEffect(() => { setAvailable(all.filter(item => item.available && item.id !== 'paperasse').map(item => shellId(item.id))); }, [all.map(item => item.available ? item.id : '').join('|')]);
  const favorites = getFavorites();
  const byShell = Object.fromEntries(all.map(item => [shellId(item.id), item]));
  const shortcutOf = (id, page) => { const item = byShell[id]; const app = appById(id); return item && item.available && item.href && app ? { id, item, app, page } : null; };
  const favoriteCards = favorites.map(id => shortcutOf(id)).filter(Boolean);
  const enabled = all.filter(item => item.available).length;
  const title = ({cabinet:'Gestion des cabinets',catalog:'Catalogue des logiciels',rights:'Utilisateurs & droits',subscriptions:'Abonnements & licences',settings:'Paramètres plateforme'})[view];

  return <div className="platform-shell">
    <header className="platform-topbar">
      <a className="platform-brand" href="/" aria-label="Accueil NOVACAB 360"><img className="platform-logo-mark" src="/novacab-mark.svg" alt=""/><span><b>NOVACAB <em>360</em></b><small>VOTRE PLATEFORME DE GESTION</small></span></a>
      <div className="platform-search"><Search size={17}/><span>Rechercher un cabinet, un logiciel, une fonctionnalité…</span></div>
      <div className="platform-user"><span className="platform-bell"><Bell size={18}/></span><span className="platform-avatar">{initials(displayName)}</span><span><b>{displayName}</b><small>{superAdmin?'Super Admin':cabinetAdmin?'Administrateur de cabinet':'Collaborateur'}</small></span><button className="platform-logout" onClick={onSignOut} disabled={busy} title="Déconnexion"><LogOut size={17}/></button></div>
    </header>
    <div className="platform-layout">
      <aside className={`platform-sidebar novacab-nav-rail ${navExpanded ? 'nav-expanded' : 'nav-collapsed'}`}><button type="button" className="nav-rail-toggle" aria-label={navExpanded ? "Réduire la navigation" : "Ouvrir la navigation"} aria-expanded={navExpanded} onClick={()=>setNavExpanded(value=>!value)}><PanelLeftClose size={18}/></button>
        <div className="platform-side-label">PLATEFORME</div>
        <button className={`platform-nav ${view==='overview'?'active':''}`} onClick={()=>{setView('overview');setNavExpanded(false);}}><LayoutGrid size={18}/>Accueil</button>
        {superAdmin && <>
          <button className={`platform-nav ${view==='cabinet'?'active':''}`} onClick={()=>{setView('cabinet');setNavExpanded(false);}}><Building2 size={18}/>Mes cabinets</button>
          <button className={`platform-nav ${view==='catalog'?'active':''}`} onClick={()=>{setView('catalog');setNavExpanded(false);}}><FolderOpen size={18}/>Catalogue des logiciels</button>
          <button className={`platform-nav ${view==='rights'?'active':''}`} onClick={()=>{setView('rights');setNavExpanded(false);}}><Users size={18}/>Utilisateurs & droits</button>
          <button className={`platform-nav ${view==='subscriptions'?'active':''}`} onClick={()=>{setView('subscriptions');setNavExpanded(false);}}><SlidersHorizontal size={18}/>Abonnements & licences</button>
          <button className={`platform-nav ${view==='settings'?'active':''}`} onClick={()=>{setView('settings');setNavExpanded(false);}}><Settings size={18}/>Paramètres plateforme</button>
        </>}
        {cabinetAdmin && <>
          <button className={`platform-nav ${view==='team'?'active':''}`} onClick={()=>setView('team')}><Users size={18}/>Collaborateurs</button>
          <button className={`platform-nav ${view==='dossiers'?'active':''}`} onClick={()=>setView('dossiers')}><FolderOpen size={18}/>Dossiers du cabinet</button>
          <button className={`platform-nav ${view==='cabinet-software'?'active':''}`} onClick={()=>setView('cabinet-software')}><LayoutGrid size={18}/>Logiciels autorisés</button>
          <button className={`platform-nav ${view==='activity'?'active':''}`} onClick={()=>setView('activity')}><ClipboardList size={18}/>Activité</button>
        </>}
        <div className="platform-side-divider"/><div className="platform-side-label">FAMILLES DE LOGICIELS</div>
        {visibleFamilies.map(f=>{const I=f.icon;return <button key={f.id} className="platform-family-nav" onClick={()=>{setView('overview');document.getElementById(`family-${f.id}`)?.scrollIntoView({behavior:'smooth',block:'center'});}}><span className={`family-mini ${f.tone}`}><I size={15}/></span>{f.title}<ChevronRight size={15}/></button>;})}
        <div className="platform-sidebar-bottom"><ShieldCheck size={18}/><span><b>Socle NOVACAB</b><small>Accès selon habilitations</small></span></div>
      </aside>
      <main className="platform-content">
        {view==='paperasse' ? <CabinetResourcesPage supabase={supabase} member={member} displayName={displayName} onBack={()=>setView('overview')}/> : view==='overview' ? <>
          <section className="platform-hero"><div><div className="platform-eyebrow">{superAdmin?'ESPACE D’ADMINISTRATION GLOBALE':cabinetAdmin?'ADMINISTRATION DE VOTRE CABINET':'VOTRE ENVIRONNEMENT DE TRAVAIL'}</div><h1>Bonjour {displayName.split(' ')[0]},</h1><p>{superAdmin?'Pilotez vos cabinets et organisez les logiciels NOVACAB depuis un seul endroit.':cabinetAdmin?'Gérez votre équipe et les dossiers de votre cabinet dans le périmètre autorisé.':'Retrouvez les logiciels autorisés pour votre cabinet depuis un seul portail.'}</p></div>
            {superAdmin&&<div className="hero-summary"><div><Building2 size={21}/><b>Multi-cabinets</b><small>Plateforme centralisée</small></div><div><LayoutGrid size={21}/><b>{enabled} accès actifs</b><small>Sur votre profil actuel</small></div></div>}
          </section>
          {superAdmin&&<section className="platform-metrics">
            <button onClick={()=>{setView('cabinet');setNavExpanded(false);}}><span className="metric-icon blue"><Building2 size={21}/></span><span><small>Gestion des cabinets</small><b>Ouvrir l’espace</b></span><ChevronRight size={17}/></button>
            <button onClick={()=>{setView('catalog');setNavExpanded(false);}}><span className="metric-icon teal"><LayoutGrid size={21}/></span><span><small>Catalogue central</small><b>{all.length} fiches logicielles</b></span><ChevronRight size={17}/></button>
            <button onClick={()=>{setView('rights');setNavExpanded(false);}}><span className="metric-icon purple"><Users size={21}/></span><span><small>Habilitations</small><b>Gestion des accès</b></span><ChevronRight size={17}/></button>
          </section>}
          <section className="nc-shortcuts" aria-label="Accès rapides">
            <div><h2>Mes favoris</h2>{favoriteCards.length>0?<div className="nc-shortcut-row">{favoriteCards.map(({id,item,app})=><a key={`f-${id}`} className="nc-shortcut" href={item.href} target="_blank" rel="noopener noreferrer" onClick={()=>recordVisit(id)}><span className="nc-pastille" style={{background:app.color,width:34,height:34}} aria-hidden="true">{app.glyph}</span><span><b>{item.title}</b><small>{item.tag}</small></span></a>)}</div>:<p className="nc-shortcuts-tip">Cliquez sur l’étoile d’un logiciel ci-dessous pour l’épingler ici. Astuce : Ctrl+K pour rechercher un client, une page ou un logiciel.</p>}</div>
          </section>
          <section className="platform-family-section"><div className="platform-section-heading"><div><h2>Vos logiciels par famille</h2><p>Une organisation évolutive pour accueillir de nouveaux logiciels.</p></div><span className="platform-count">{enabled} logiciels accessibles</span></div>
            <div className="platform-family-grid">
              {visibleFamilies.map(f=>{const I=f.icon;const items=f.items.map(id=>byId[id]).filter(Boolean);const count=items.filter(x=>x.available).length;return <article className={`platform-family-card ${f.tone}`} id={`family-${f.id}`} key={f.id}>
                <div className="family-heading"><span className={`family-icon ${f.tone}`}><I size={22}/></span><div><h3>{f.title}</h3><p>{f.description}</p></div><ChevronRight className="family-chevron" size={18}/></div>
                <div className="family-app-list">{items.map(item=>{const Icon=item.icon||LayoutGrid;return item.available&&item.id==='paperasse'?<button className="family-app available" onClick={()=>setView('paperasse')} key={item.id}><span className={`app-mini ${f.tone}`}><Icon size={17}/></span><span className="family-app-copy"><b>{item.title}</b><small>{item.description}</small></span><ArrowUpRight size={16}/></button>:item.available&&item.href?<div className="family-app-wrap" key={item.id}><a className="family-app available" href={item.href} target="_blank" rel="noopener noreferrer" onClick={()=>recordVisit(shellId(item.id))}><span className={`app-mini ${f.tone}`}><Icon size={17}/></span><span className="family-app-copy"><b>{item.title}</b><small>{item.description}</small></span><ArrowUpRight size={16}/></a>{appById(shellId(item.id))&&<button type="button" className={`nc-star${favorites.includes(shellId(item.id))?' on':''}`} aria-pressed={favorites.includes(shellId(item.id))} title={favorites.includes(shellId(item.id))?'Retirer des favoris':'Ajouter aux favoris'} onClick={()=>toggleFavorite(shellId(item.id))}><Star size={15} fill={favorites.includes(shellId(item.id))?'currentColor':'none'}/></button>}</div>:<div className="family-app unavailable" key={item.id}><span className={`app-mini ${f.tone}`}><Icon size={17}/></span><span className="family-app-copy"><b>{item.title}</b><small>{item.status||'Non attribué à ce profil'}</small></span><LockKeyhole size={14}/></div>;})}</div>
                <div className="family-card-footer"><span>{count} accessible{count>1?'s':''}</span>{superAdmin&&<button onClick={()=>{setView('catalog');setNavExpanded(false);}}>Gérer <ChevronRight size={14}/></button>}</div>
              </article>;})}
              {superAdmin&&<button className="add-software-card" onClick={()=>{setView('catalog');setNavExpanded(false);}}><span><Plus size={27}/></span><b>Ajouter un logiciel</b><small>Enregistrer un nouvel outil dans le catalogue</small></button>}
            </div>
          </section>
          {superAdmin?<section className="platform-bottom-grid">
            <article className="platform-panel"><div className="panel-title"><div><h2>Centre de contrôle</h2><p>Administration générale de la plateforme.</p></div><ShieldCheck size={21}/></div><div className="admin-action-list">
              <button onClick={()=>{setView('cabinet');setNavExpanded(false);}}><Building2 size={18}/><span><b>Créer et gérer les cabinets</b><small>Espaces et rattachements</small></span><ChevronRight size={16}/></button>
              <button onClick={()=>{setView('catalog');setNavExpanded(false);}}><LayoutGrid size={18}/><span><b>Attribuer les logiciels</b><small>Familles et disponibilité</small></span><ChevronRight size={16}/></button>
              <button onClick={()=>{setView('rights');setNavExpanded(false);}}><Users size={18}/><span><b>Définir les droits</b><small>Permissions et rôles</small></span><ChevronRight size={16}/></button>
              <button onClick={()=>{setView('subscriptions');setNavExpanded(false);}}><SlidersHorizontal size={18}/><span><b>Gérer les licences</b><small>Abonnements et périmètres</small></span><ChevronRight size={16}/></button>
            </div></article>
            <article className="platform-panel platform-note"><div className="note-symbol"><LockKeyhole size={22}/></div><h2>Une plateforme multi-cabinets</h2><p>Chaque cabinet disposera de son propre périmètre, de ses logiciels autorisés et de ses utilisateurs. Les administrateurs locaux géreront leurs équipes dans les limites fixées par le Super Admin.</p><div className="note-foot"><CheckCircle2 size={16}/> Séparation des données à garantir côté serveur (RLS)</div></article>
          </section>:cabinetAdmin?<section className="platform-bottom-grid">
            <article className="platform-panel"><div className="panel-title"><div><h2>Gestion de votre cabinet</h2><p>Actions disponibles dans les limites fixées par NOVACAB.</p></div><Building2 size={21}/></div><div className="admin-action-list">
              <button onClick={()=>setView('team')}><Users size={18}/><span><b>Gérer les collaborateurs</b><small>Équipe et affectations individuelles</small></span><ChevronRight size={16}/></button>
              <button onClick={()=>setView('dossiers')}><FolderOpen size={18}/><span><b>Organiser les dossiers</b><small>Accès aux dossiers du cabinet</small></span><ChevronRight size={16}/></button>
              <button onClick={()=>setView('cabinet-software')}><LayoutGrid size={18}/><span><b>Consulter les logiciels autorisés</b><small>Fonctionnalités disponibles pour le cabinet</small></span><ChevronRight size={16}/></button>
              <button onClick={()=>setView('activity')}><ClipboardList size={18}/><span><b>Consulter l’activité</b><small>Suivi des opérations de l’équipe</small></span><ChevronRight size={16}/></button>
            </div></article>
            <article className="platform-panel platform-note"><div className="note-symbol"><ShieldCheck size={22}/></div><h2>Votre périmètre d’administration</h2><p>Vous gérez les utilisateurs et dossiers de votre cabinet. Les logiciels, licences et autorisations maximales restent contrôlés par le Super Admin NOVACAB.</p><div className="note-foot"><CheckCircle2 size={16}/> Vos droits restent limités à votre cabinet</div></article>
          </section>:<section className="platform-panel member-info"><ShieldCheck size={20}/><div><b>Vos accès sont personnalisés</b><p>Les logiciels affichés dépendent des autorisations attribuées à votre profil et à votre cabinet.</p></div></section>}
        </>:<PlatformAdminPage key={view} view={view} member={member} superAdmin={superAdmin} supabase={supabase} onBack={()=>setView('overview')}/>}
        <footer className="platform-footer"><span>NOVACAB 360 · Plateforme modulaire multi-cabinets</span><span><ShieldCheck size={14}/> Accès selon habilitations</span></footer>
      </main>
    </div>
  </div>;
}


function PlatformAdminPage({view,member,superAdmin,supabase,onBack}) {
  const [rows,setRows]=useState([]); const [families,setFamilies]=useState([]); const [loading,setLoading]=useState(true);
  const [error,setError]=useState(''); const [notice,setNotice]=useState(''); const [filter,setFilter]=useState('');
  const [draft,setDraft]=useState({}); const [saving,setSaving]=useState(false);
  const [invite,setInvite]=useState({nom:'',email:'',role:'collaborateur',portefeuille_id:member?.portefeuille_id||''});
  const [cabinetOptions,setCabinetOptions]=useState([]); const [softwareOptions,setSoftwareOptions]=useState([]); const [teamOverrides,setTeamOverrides]=useState([]); const [cabinetGrants,setCabinetGrants]=useState([]);
  const titles={cabinet:'Gestion des cabinets',catalog:'Catalogue des logiciels',rights:'Utilisateurs & droits',subscriptions:'Abonnements & licences',settings:'Paramètres plateforme',team:'Collaborateurs',dossiers:'Dossiers du cabinet','cabinet-software':'Logiciels autorisés',activity:'Activité du cabinet'};
  const cabinetId=member?.portefeuille_id;
  const configs={
    cabinet:{table:'portefeuilles',select:'id,nom,domaine,is_active,created_at',order:'nom'},
    catalog:{table:'novacab_platform_software',select:'slug,family_slug,label,description,launch_path,lifecycle_status,is_active,sort_order',order:'sort_order'},
    rights:{table:'team',select:'id,nom,email,role,roles,statut,portefeuille_id,cabinet_nom,auth_user_id',order:'nom'},
    subscriptions:{table:'cabinet_subscriptions',select:'portefeuille_id,plan_code,status,trial_started_at,trial_ends_at,current_period_end,updated_at',order:'updated_at'},
    team:{table:'team',select:'id,nom,email,telephone,role,roles,statut,portefeuille_id,auth_user_id',order:'nom'},
    dossiers:{table:'clients',select:'id,data,created_at,portefeuille_id',order:'created_at'},
    'cabinet-software':{table:'novacab_cabinet_software_access',select:'portefeuille_id,software_slug,is_enabled,updated_at',order:'software_slug'},
    activity:{table:'activity_log',select:'id,client_id,portefeuille_id,type,message,auteur_id,metadata,created_at',order:'created_at'},
    settings:{table:'novacab_platform_settings',select:'setting_key,setting_value,description,updated_at',order:'setting_key'},
  };
  async function load(){setLoading(true);setError('');try{
    const c=configs[view]; if(!c)throw new Error('Rubrique inconnue.');
    let q=supabase.from(c.table).select(c.select).order(c.order,{ascending:true}).limit(500);
    if(!superAdmin && ['team','dossiers','cabinet-software','activity'].includes(view)) q=q.eq('portefeuille_id',cabinetId);
    if(view==='rights' && superAdmin){};
    const {data,error:e}=await q; if(e)throw e;let loaded=data||[];
    if(view==='cabinet-software'){const [software,grants]=await Promise.all([supabase.from('novacab_platform_software').select('slug,label,lifecycle_status,is_active').order('sort_order'),supabase.from('novacab_cabinet_software_access').select('portefeuille_id,software_slug,is_enabled,updated_at').eq('portefeuille_id',cabinetId)]);if(software.error)throw software.error;if(grants.error)throw grants.error;loaded=(software.data||[]).map(sw=>({...sw,portefeuille_id:cabinetId,software_slug:sw.slug,is_enabled:(grants.data||[]).find(g=>g.software_slug===sw.slug)?.is_enabled===true}));}
    setRows(loaded);
    if(view==='catalog'){const f=await supabase.from('novacab_platform_families').select('slug,label').order('sort_order');if(f.error)throw f.error;setFamilies(f.data||[]);}
    if(view==='rights' && superAdmin){const cabs=await supabase.from('portefeuilles').select('id,nom,is_active').order('nom');if(cabs.error)throw cabs.error;setCabinetOptions(cabs.data||[]);}
    if(view==='subscriptions' && superAdmin){
      const [cabs,sw,grants]=await Promise.all([
        supabase.from('portefeuilles').select('id,nom,is_active').order('nom'),
        supabase.from('novacab_platform_software').select('slug,label,lifecycle_status,is_active').order('sort_order'),
        supabase.from('novacab_cabinet_software_access').select('portefeuille_id,software_slug,is_enabled,updated_at')
      ]);
      if(cabs.error)throw cabs.error;if(sw.error)throw sw.error;if(grants.error)throw grants.error;
      setCabinetOptions(cabs.data||[]);setSoftwareOptions(sw.data||[]);setCabinetGrants(grants.data||[]);
      const existing = new Map(loaded.map(row=>[row.portefeuille_id,row]));
      loaded = (cabs.data||[]).map(cabinet => existing.get(cabinet.id) || ({
        portefeuille_id:cabinet.id, plan_code:null, status:null, trial_started_at:null,
        trial_ends_at:null, current_period_end:null, updated_at:null, _subscription_missing:true,
      }));
      setRows(loaded);
    }
    if(['rights','team'].includes(view)){const [sw,ov]=await Promise.all([supabase.from('novacab_platform_software').select('slug,label,lifecycle_status,is_active,launch_path').eq('is_active',true).order('sort_order'),supabase.from('novacab_team_software_access').select('team_id,software_slug,is_enabled,permissions').in('team_id',loaded.map(m=>m.id).filter(Boolean))]);if(sw.error)throw sw.error;if(ov.error)throw ov.error;setSoftwareOptions(sw.data||[]);setTeamOverrides(ov.data||[]);const portfolioIds=[...new Set(loaded.map(m=>m.portefeuille_id).filter(Boolean))];if(portfolioIds.length){const cg=await supabase.from('novacab_cabinet_software_access').select('portefeuille_id,software_slug,is_enabled').in('portefeuille_id',portfolioIds);if(cg.error)throw cg.error;setCabinetGrants(cg.data||[]);}else setCabinetGrants([]);}
  }catch(e){setError(e.message||'Chargement impossible.');}finally{setLoading(false);}}
  useEffect(()=>{load();},[view,cabinetId]);
  async function update(table,match,values,message){
    if(table==='novacab_platform_software' && values.lifecycle_status==='available'){
      const current=rows.find(row=>row.slug===match.slug);
      const path=String(current?.launch_path||'').trim();
      if(!path || !path.startsWith('/') || path.startsWith('//')){setError('Un logiciel ne peut être déclaré disponible qu’avec un chemin interne valide (ex. /process/).');return;}
    }
    setSaving(true);setError('');setNotice('');try{const payload=table==='portefeuilles'?values:{...values,updated_at:new Date().toISOString()};const {error:e}=await supabase.from(table).update(payload).match(match);if(e)throw e;setNotice(message);await load();}catch(e){setError(e.message||'Modification impossible.');}finally{setSaving(false);}
  }
  async function saveSetting(e){e.preventDefault();let value;try{value=JSON.parse(draft.setting_value||'{}');}catch{setError('La valeur doit être un JSON valide.');return;}setSaving(true);try{const user=(await supabase.auth.getUser()).data.user;const {error:e}=await supabase.from('novacab_platform_settings').upsert({setting_key:String(draft.setting_key||'').trim(),setting_value:value,description:draft.description||'',updated_by:user?.id,updated_at:new Date().toISOString()},{onConflict:'setting_key'});if(e)throw e;setDraft({});setNotice('Paramètre plateforme enregistré.');await load();}catch(e){setError(e.message||'Enregistrement impossible.');}finally{setSaving(false);}}
  async function createCabinet(e){e.preventDefault();const id=String(draft.id||'').trim().toLowerCase().replace(/[^a-z0-9-]/g,'-');const nom=String(draft.nom||'').trim();if(!id||!nom){setError('Identifiant et nom du cabinet requis.');return;}setSaving(true);try{const {error:e}=await supabase.from('portefeuilles').insert({id,nom,domaine:draft.domaine||null});if(e)throw e;setDraft({});setNotice('Cabinet créé.');await load();}catch(e){setError(e.message||'Création impossible.');}finally{setSaving(false);}}
  async function createSoftware(e){
    e.preventDefault();const slug=String(draft.slug||'').trim().toLowerCase();
    const path=String(draft.launch_path||'').trim();const lifecycle=draft.lifecycle_status||'planned';
    if(!slug||!draft.label||!draft.family_slug){setError('Identifiant, libellé et famille requis.');return;}
    if(path && (!path.startsWith('/') || path.startsWith('//'))){setError('Le chemin de lancement doit être une URL interne commençant par / .');return;}
    if(lifecycle==='available'&&!path){setError('Un logiciel disponible doit disposer d’un chemin de lancement interne.');return;}
    setSaving(true);try{const {error:e}=await supabase.from('novacab_platform_software').insert({slug,family_slug:draft.family_slug,label:String(draft.label).trim(),description:String(draft.description||'').trim(),launch_path:path||null,lifecycle_status:lifecycle,is_active:true,sort_order:100});if(e)throw e;setDraft({});setNotice('Logiciel ajouté au catalogue.');await load();}catch(e){setError(e.message||'Création impossible.');}finally{setSaving(false);}
  }
  async function sendInvitation(e){e.preventDefault();setSaving(true);setError('');setNotice('');try{const payload={nom:String(invite.nom||'').trim(),email:String(invite.email||'').trim().toLowerCase(),role:invite.role};let result;if(superAdmin){if(!invite.portefeuille_id)throw new Error('Sélectionnez un cabinet.');const response=await supabase.functions.invoke('novacab-platform-invite-team-member',{body:{...payload,portefeuilleId:invite.portefeuille_id,roles:[invite.role]}});if(response.error)throw response.error;if(response.data?.error)throw new Error(response.data.error);result=response.data;}else{const response=await supabase.functions.invoke('novacab-invite-team-member',{body:{...payload,portefeuille_id:cabinetId}});if(response.error)throw response.error;if(response.data?.error)throw new Error(response.data.error);result=response.data;}setInvite({nom:'',email:'',role:'collaborateur',portefeuille_id:member?.portefeuille_id||''});setNotice(result?.alreadyInvited?'Une invitation est déjà en attente pour cette adresse.':'Invitation transmise à Supabase Auth. Le collaborateur recevra un e-mail pour définir son mot de passe.');await load();}catch(e){setError(e.message||'Invitation impossible.');}finally{setSaving(false);}}
  async function grantCabinet(row,enabled){setSaving(true);setError('');try{const user=(await supabase.auth.getUser()).data.user;const payload={portefeuille_id:row.portefeuille_id,software_slug:row.software_slug,is_enabled:enabled,granted_by:user?.id,updated_at:new Date().toISOString()};const {error:e}=await supabase.from('novacab_cabinet_software_access').upsert(payload,{onConflict:'portefeuille_id,software_slug'});if(e)throw e;setNotice('Autorisation du cabinet mise à jour.');await load();}catch(e){setError(e.message||'Modification impossible.');}finally{setSaving(false);}}
  async function grantIndividual(team,software,enabled){setSaving(true);setError('');try{const user=(await supabase.auth.getUser()).data.user;const {error:e}=await supabase.from('novacab_team_software_access').upsert({team_id:team.id,software_slug:software.slug,is_enabled:enabled,updated_by:user?.id,updated_at:new Date().toISOString()},{onConflict:'team_id,software_slug'});if(e)throw e;setNotice(`Accès individuel ${enabled?'accordé':'retiré'} : ${software.label} — ${team.nom}.`);await load();}catch(e){setError(e.message||'Modification du droit individuel impossible.');}finally{setSaving(false);}}
  const visible=rows.filter(r=>JSON.stringify(r).toLowerCase().includes(filter.toLowerCase()));
  const field=(label,key,placeholder='')=><label className="platform-form-field"><span>{label}</span><input value={draft[key]||''} placeholder={placeholder} onChange={e=>setDraft(v=>({...v,[key]:e.target.value}))}/></label>;
  return <section className="admin-placeholder-page platform-data-page"><div className="platform-eyebrow">{superAdmin?'CENTRE DE CONTRÔLE · SUPER ADMIN':'ESPACE DE GESTION · VOTRE CABINET'}</div><h1>{titles[view]}</h1><p className="admin-page-intro">Données réelles du cabinet et de la plateforme. Les modifications restent soumises aux autorisations Supabase.</p>
    {error&&<div className="platform-alert error">{error}</div>}{notice&&<div className="platform-alert success">{notice}</div>}
    {view==='cabinet'&&superAdmin&&<form className="platform-create-form" onSubmit={createCabinet}>{field('Identifiant unique','id','ex. axe-experts')}{field('Nom du cabinet','nom','Nom affiché')}{field('Domaine / site','domaine','ex. axe-experts.fr')}<button disabled={saving}>Créer le cabinet</button></form>}
    {(view==='rights'&&superAdmin || view==='team'&&!superAdmin)&&<form className="platform-create-form platform-invite-form" onSubmit={sendInvitation}><div className="platform-form-heading"><b>Inviter un collaborateur</b><span>L’invitation est créée côté serveur ; aucune clé privilégiée n’est exposée dans le navigateur.</span></div><label className="platform-form-field"><span>Nom et prénom</span><input required maxLength={160} value={invite.nom} onChange={e=>setInvite(v=>({...v,nom:e.target.value}))} placeholder="Nom du collaborateur"/></label><label className="platform-form-field"><span>Adresse e-mail</span><input required type="email" maxLength={254} value={invite.email} onChange={e=>setInvite(v=>({...v,email:e.target.value}))} placeholder="nom@cabinet.fr"/></label>{superAdmin&&<label className="platform-form-field"><span>Cabinet de rattachement</span><select required value={invite.portefeuille_id} onChange={e=>setInvite(v=>({...v,portefeuille_id:e.target.value}))}><option value="">Choisir un cabinet</option>{cabinetOptions.filter(c=>c.is_active!==false).map(c=><option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>}<label className="platform-form-field"><span>Rôle principal</span><select value={invite.role} onChange={e=>setInvite(v=>({...v,role:e.target.value}))}><option value="collaborateur">Collaborateur</option><option value="collaborateur_assistant">Collaborateur assistant</option><option value="directeur_mission">Directeur de mission</option><option value="chef_mission">Chef de mission</option><option value="gestionnaire_paie">Gestionnaire de paie</option><option value="expert">Expert</option><option value="admin">Administrateur</option></select></label><button disabled={saving||!invite.nom.trim()||!invite.email.trim()|| (superAdmin&&!invite.portefeuille_id)}>{saving?'Envoi en cours…':'Envoyer l’invitation'}</button></form>}
    {view==='catalog'&&superAdmin&&<form className="platform-create-form" onSubmit={createSoftware}>{field('Identifiant logiciel','slug','ex. novacab-social')}{field('Libellé','label','Nom du logiciel')}<label className="platform-form-field"><span>Famille</span><select value={draft.family_slug||''} onChange={e=>setDraft(v=>({...v,family_slug:e.target.value}))}><option value="">Choisir</option>{families.map(f=><option key={f.slug} value={f.slug}>{f.label}</option>)}</select></label>{field('URL de lancement','launch_path','/chemin/')}<label className="platform-form-field"><span>Disponibilité</span><select value={draft.lifecycle_status||'planned'} onChange={e=>setDraft(v=>({...v,lifecycle_status:e.target.value}))}><option value="planned">En préparation</option><option value="available">Disponible</option><option value="coming_soon">Prochainement</option></select></label><button disabled={saving}>Ajouter au catalogue</button></form>}
    {view==='settings'&&superAdmin&&<><form className="platform-create-form" onSubmit={saveSetting}>{field('Clé du paramètre','setting_key','ex. platform.maintenance')}{field('Description','description','Usage du paramètre')}<label className="platform-form-field"><span>Valeur JSON</span><textarea rows={2} value={draft.setting_value||'{}'} onChange={e=>setDraft(v=>({...v,setting_value:e.target.value}))}/></label><button disabled={saving}>Enregistrer le paramètre</button></form><div className="platform-table-wrap"><table><thead><tr><th>Clé</th><th>Description</th><th>Valeur</th><th>Mis à jour</th></tr></thead><tbody>{visible.map(r=><tr key={r.setting_key}><td><b>{r.setting_key}</b></td><td>{r.description||'—'}</td><td><code>{JSON.stringify(r.setting_value)}</code></td><td>{new Date(r.updated_at).toLocaleString('fr-FR')}</td></tr>)}</tbody></table></div></>}
    {view==='subscriptions'&&superAdmin&&<>
      <div className="platform-note" style={{marginBottom:16}}><b>Abonnement et droits logiciels</b><p>Le statut d’abonnement est une information administrative. Les accès aux logiciels sont accordés séparément, cabinet par cabinet. Aucune opération de paiement n’est déclenchée depuis cet écran.</p></div>
      <div className="platform-table-wrap"><table><thead><tr><th>Cabinet</th><th>Offre</th><th>Statut</th><th>Fin d’essai</th><th>Fin de période</th><th>Licences logicielles</th></tr></thead><tbody>{visible.map(r=>{const cabinet=cabinetOptions.find(c=>c.id===r.portefeuille_id);const expiry=r.current_period_end?new Date(r.current_period_end):null;return <tr key={r.portefeuille_id}><td><b>{cabinet?.nom||r.portefeuille_id}</b><small>{r.portefeuille_id}{cabinet?.is_active===false?' · Cabinet suspendu':''}</small></td><td>{r.plan_code||'—'}</td><td>{r._subscription_missing?<span className="platform-status-muted">Non configuré</span>:<select disabled={saving} value={r.status||''} onChange={e=>update('cabinet_subscriptions',{portefeuille_id:r.portefeuille_id},{status:e.target.value},'Statut abonnement mis à jour.')}><option value="trialing">Essai</option><option value="active">Actif</option><option value="past_due">Impayé</option><option value="cancelled">Résilié</option><option value="expired">Expiré</option></select>}</td><td>{r.trial_ends_at?new Date(r.trial_ends_at).toLocaleDateString('fr-FR'):'—'}</td><td>{expiry? <span>{expiry.toLocaleDateString('fr-FR')}{expiry.getTime()<Date.now()?' · échéance passée':''}</span>:'—'}</td><td><details className="platform-license-details"><summary>Gérer les logiciels</summary><div className="platform-license-list">{softwareOptions.map(sw=>{const grant=cabinetGrants.find(g=>g.portefeuille_id===r.portefeuille_id&&g.software_slug===sw.slug);const enabled=grant?.is_enabled===true;const eligible=sw.is_active===true&&sw.lifecycle_status==='available';return <label key={sw.slug} title={!eligible?'Logiciel non disponible dans le catalogue':''}><input type="checkbox" checked={enabled} disabled={saving||!eligible} onChange={e=>grantCabinet({portefeuille_id:r.portefeuille_id,software_slug:sw.slug,label:sw.label},e.target.checked)}/><span>{sw.label}<small>{sw.lifecycle_status==='available'?'Disponible':sw.lifecycle_status==='planned'?'En préparation':sw.lifecycle_status==='coming_soon'?'Prochainement':'Retiré'}</small></span></label>;})}</div></details></td></tr>;})}</tbody></table></div>
    </>}
    {view==='catalog'&&<div className="platform-table-wrap"><table><thead><tr><th>Logiciel</th><th>Famille</th><th>Cycle de vie</th><th>Visible</th></tr></thead><tbody>{visible.map(r=><tr key={r.slug}><td><b>{r.label}</b><small>{r.slug}</small></td><td>{families.find(f=>f.slug===r.family_slug)?.label||r.family_slug}</td><td><select value={r.lifecycle_status} onChange={e=>update('novacab_platform_software',{slug:r.slug},{lifecycle_status:e.target.value},'Cycle de vie modifié.')}><option value="available">Disponible</option><option value="planned">En préparation</option><option value="coming_soon">Prochainement</option><option value="retired">Retiré</option></select></td><td><input type="checkbox" checked={r.is_active} onChange={e=>update('novacab_platform_software',{slug:r.slug},{is_active:e.target.checked},'Visibilité mise à jour.')}/></td></tr>)}</tbody></table></div>}
    {['cabinet','team','rights','dossiers','cabinet-software'].includes(view) && <div className="platform-table-wrap">
      <table>
        <thead><tr>{(view === 'cabinet' ? ['Identifiant','Cabinet','Domaine','Statut'] : view === 'dossiers' ? ['Dossier','Cabinet','Créé le'] : view === 'cabinet-software' ? ['Cabinet','Logiciel','Autorisé'] : ['Collaborateur','E-mail','Rôle','Statut','Cabinet',...(view==='rights'||view==='team'?['Accès individuels']:[])]).map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{visible.map(r => <tr key={r.id || `${r.portefeuille_id || ''}-${r.software_slug || ''}`}>
          {view === 'cabinet' ? <>
            <td>{r.id}</td><td><b>{r.nom}</b></td><td>{r.domaine || '—'}</td>
            <td><label className="platform-status-toggle"><input type="checkbox" checked={r.is_active !== false} onChange={e => update('portefeuilles', { id: r.id }, { is_active: e.target.checked }, e.target.checked ? 'Cabinet activé.' : 'Cabinet suspendu.')} /><span>{r.is_active === false ? 'Suspendu' : 'Actif'}</span></label></td>
          </> : view === 'dossiers' ? <>
            <td>{r.data?.nom || r.data?.raison_sociale || r.id}</td><td>{r.portefeuille_id || '—'}</td><td>{new Date(r.created_at).toLocaleDateString('fr-FR')}</td>
          </> : view === 'cabinet-software' ? <>
            <td>{r.portefeuille_id}</td><td>{r.label || r.software_slug}<small>{r.lifecycle_status || ''}</small></td><td><input type="checkbox" checked={r.is_enabled} disabled={!superAdmin} onChange={e => grantCabinet(r, e.target.checked)} /></td>
          </> : <>
            <td><b>{r.nom}</b></td><td>{r.email || '—'}</td>
            <td>{view === 'rights' ? <select value={r.role} onChange={e => update('team', { id: r.id }, { role: e.target.value, roles: [e.target.value] }, 'Rôle collaborateur mis à jour.')}><option value="collaborateur">Collaborateur</option><option value="collaborateur_assistant">Collaborateur assistant</option><option value="gestionnaire_paie">Gestionnaire de paie</option><option value="chef_mission">Chef de mission</option><option value="directeur_mission">Directeur de mission</option><option value="expert">Expert</option><option value="admin">Administrateur</option></select> : r.role}</td>
            <td>{view === 'rights' ? <select value={r.statut} onChange={e => update('team', { id: r.id }, { statut: e.target.value }, 'Statut collaborateur mis à jour.')}><option value="actif">Actif</option><option value="inactif">Inactif</option><option value="suspendu">Suspendu</option></select> : r.statut}</td>
            <td>{r.cabinet_nom || r.portefeuille_id || '—'}</td>
            {view === 'rights' || view === 'team' ? <td><details className="platform-individual-access"><summary>Gérer les accès ({softwareOptions.filter(sw=>{const override=teamOverrides.find(x=>x.team_id===r.id&&x.software_slug===sw.slug);const cabinetGrant=cabinetGrants.some(g=>g.portefeuille_id===r.portefeuille_id&&g.software_slug===sw.slug&&g.is_enabled===true);return cabinetGrant&&sw.is_active===true&&sw.lifecycle_status==='available'&&(override?override.is_enabled===true:true);}).length})</summary><div className="platform-individual-access-list">{softwareOptions.map(sw=>{const override=teamOverrides.find(x=>x.team_id===r.id&&x.software_slug===sw.slug);const cabinetGrant=cabinetGrants.some(g=>g.portefeuille_id===r.portefeuille_id&&g.software_slug===sw.slug&&g.is_enabled===true);const eligible=cabinetGrant&&sw.is_active===true&&sw.lifecycle_status==='available'&&!!sw.launch_path&&sw.launch_path.startsWith('/')&&!sw.launch_path.startsWith('//');const effectiveAccess=eligible&&(override?override.is_enabled===true:true);return <label key={sw.slug}><span>{sw.label}{!cabinetGrant?' · non attribué au cabinet':!eligible?' · logiciel indisponible':!override?' · hérité du cabinet':''}</span><input type="checkbox" checked={effectiveAccess} disabled={saving||r.statut!=='actif'||!eligible} onChange={e=>grantIndividual(r,sw,e.target.checked)}/></label>;})}</div></details></td>:null}
          </>}
        </tr>)}</tbody>
      </table>
    </div>}
    {view==='activity'&&<div className="platform-table-wrap"><table><thead><tr><th>Date</th><th>Type</th><th>Message</th><th>Dossier</th></tr></thead><tbody>{visible.map(r=><tr key={r.id}><td>{new Date(r.created_at).toLocaleString('fr-FR')}</td><td>{r.type||'—'}</td><td>{r.message||'—'}</td><td>{r.client_id||'—'}</td></tr>)}</tbody></table></div>}
    {loading&&<p className="platform-loading"><LoaderCircle size={17}/> Chargement des données…</p>}{!loading&&visible.length===0&&view!=='activity'&&<div className="platform-empty-state">Aucune donnée à afficher pour ce périmètre.</div>}
    {view!=='activity'&&<div className="platform-list-toolbar"><input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Filtrer les résultats…"/><span>{visible.length} résultat(s)</span></div>}
    <button className="back-overview" onClick={onBack}>← Retour à l’accueil</button>
  </section>;
}

// Doit rester identique à private.novacab_is_cabinet_resource_manager() (migration 20270210140000).
const CABINET_RESOURCE_MANAGER_ROLES=['admin','super_admin','expert','directeur','directeur_mission','directeur_de_mission','chef_mission','chef_de_mission'];
const RESOURCE_CATEGORIES=[['guide','Guide'],['banque','Banque'],['organisation','Organisation']];
const resourceSlug=title=>String(title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'ressource';
function CabinetResourcesPage({ supabase, member, displayName, onBack }) {
  const [tab,setTab]=useState('resources');
  const [resources,setResources]=useState([]);
  const [meetings,setMeetings]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [search,setSearch]=useState('');
  const [category,setCategory]=useState('all');
  const [meetingSearch,setMeetingSearch]=useState('');
  const [meetingCategory,setMeetingCategory]=useState('all');
  const [editing,setEditing]=useState(null);
  const [showResourceForm,setShowResourceForm]=useState(false);
  const [resourceForm,setResourceForm]=useState({title:'',category:'guide',description:''});
  const [saving,setSaving]=useState(false);
  const [uploading,setUploading]=useState('');
  const [form,setForm]=useState({title:'',meeting_date:new Date().toISOString().slice(0,10),category:'reunion_equipe'});
  const roles=[member?.role,...(Array.isArray(member?.roles)?member.roles:[])].map(v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[ -]+/g,'_'));
  const manager=roles.some(v=>CABINET_RESOURCE_MANAGER_ROLES.includes(v));
  const cabinet=member?.portefeuille_id;
  async function load(){setLoading(true);setError('');try{
    const [r,m]=await Promise.all([
      supabase.from('novacab_cabinet_resources').select('*').eq('portefeuille_id',cabinet).order('sort_order'),
      supabase.from('novacab_cabinet_meetings').select('*').eq('portefeuille_id',cabinet).is('archived_at',null).order('meeting_date',{ascending:false})
    ]);
    if(r.error)throw r.error;if(m.error)throw m.error;setResources(r.data||[]);setMeetings(m.data||[]);
  }catch(e){setError(e.message||'Chargement impossible.');}finally{setLoading(false);}}
  useEffect(()=>{if(cabinet)load();},[cabinet]);
  async function openResource(resource){if(!resource.storage_path){setNotice('Le PDF de cette ressource doit encore être déposé par un responsable du cabinet.');return;}try{const {data,error:e}=await supabase.storage.from('novacab-cabinet-resources').createSignedUrl(resource.storage_path,120);if(e)throw e;window.open(data.signedUrl,'_blank','noopener,noreferrer');}catch(e){setError(e.message||'Ouverture impossible.');}}
  async function uploadResource(resource,file){if(!file)return;if(file.type!=='application/pdf'){setError('Seuls les fichiers PDF sont acceptés.');return;}if(file.size>20*1024*1024){setError('Le PDF dépasse la limite de 20 Mo.');return;}setUploading(resource.id);setError('');try{const path=`${cabinet}/${resource.slug}.pdf`;const {error:e}=await supabase.storage.from('novacab-cabinet-resources').upload(path,file,{contentType:'application/pdf',upsert:true});if(e)throw e;const {error:updateError}=await supabase.from('novacab_cabinet_resources').update({storage_path:path,file_name:file.name,updated_at:new Date().toISOString()}).eq('id',resource.id);if(updateError)throw updateError;setNotice(`Ressource « ${resource.title} » mise à jour.`);await load();}catch(e){setError(e.message||'Dépôt impossible.');}finally{setUploading('');}}
  async function createResource(file){if(!file)return;if(file.type!=='application/pdf'){setError('Seuls les fichiers PDF sont acceptés.');return;}if(file.size>20*1024*1024){setError('Le PDF dépasse la limite de 20 Mo.');return;}const title=resourceForm.title.trim();if(title.length<2){setError('Renseignez le titre de la ressource avant de déposer le PDF.');return;}setUploading('new-resource');setError('');setNotice('');let createdId=null;try{const slug=`${resourceSlug(title)}-${Date.now().toString(36).slice(-4)}`;const path=`${cabinet}/${slug}.pdf`;const nextOrder=resources.reduce((m,r)=>Math.max(m,Number(r.sort_order)||0),0)+10;const {data:created,error:insertError}=await supabase.from('novacab_cabinet_resources').insert({portefeuille_id:cabinet,slug,title,category:resourceForm.category,description:resourceForm.description.trim(),file_name:file.name,sort_order:nextOrder}).select().single();if(insertError)throw insertError;createdId=created.id;const {error:uploadError}=await supabase.storage.from('novacab-cabinet-resources').upload(path,file,{contentType:'application/pdf',upsert:false});if(uploadError)throw uploadError;const {error:updateError}=await supabase.from('novacab_cabinet_resources').update({storage_path:path,updated_at:new Date().toISOString()}).eq('id',created.id);if(updateError)throw updateError;setNotice(`Ressource « ${title} » ajoutée.`);setResourceForm({title:'',category:'guide',description:''});setShowResourceForm(false);await load();}catch(e){if(createdId)await supabase.from('novacab_cabinet_resources').delete().eq('id',createdId);setError(e.message||'Ajout impossible.');}finally{setUploading('');}}
  function resetForm(){setEditing(null);setForm({title:'',meeting_date:new Date().toISOString().slice(0,10),category:'reunion_equipe'});}
  async function uploadMeetingPdf(file){if(!file)return;if(file.type!=='application/pdf'){setError('Seuls les fichiers PDF sont acceptés.');return;}if(file.size>20*1024*1024){setError('Le PDF dépasse la limite de 20 Mo.');return;}if(!form.title.trim()){setError('Renseignez le titre de la réunion avant de déposer le PDF.');return;}setUploading('new-meeting');setError('');setNotice('');try{const user=(await supabase.auth.getUser()).data.user;const {data:created,error:insertError}=await supabase.from('novacab_cabinet_meetings').insert({portefeuille_id:cabinet,title:form.title.trim(),meeting_date:form.meeting_date,category:form.category,participants:[],summary:'',decisions:'',action_items:[],created_by:user?.id,created_by_name:displayName,updated_by:user?.id}).select().single();if(insertError)throw insertError;const path=`${cabinet}/reunions/${created.id}.pdf`;const {error:uploadError}=await supabase.storage.from('novacab-cabinet-resources').upload(path,file,{contentType:'application/pdf',upsert:true});if(uploadError){await supabase.from('novacab_cabinet_meetings').delete().eq('id',created.id);throw uploadError;}const {error:updateError}=await supabase.from('novacab_cabinet_meetings').update({storage_path:path,file_name:file.name,updated_at:new Date().toISOString()}).eq('id',created.id);if(updateError){await supabase.storage.from('novacab-cabinet-resources').remove([path]);await supabase.from('novacab_cabinet_meetings').delete().eq('id',created.id);throw updateError;}setNotice('Compte rendu PDF ajouté à la bibliothèque des réunions.');resetForm();await load();}catch(e){setError(e.message||'Dépôt du compte rendu impossible.');}finally{setUploading('');}}
  async function openMeetingPdf(meeting){if(!meeting.storage_path){setNotice('Le PDF de ce compte rendu reste à déposer.');return;}try{const {data,error:e}=await supabase.storage.from('novacab-cabinet-resources').createSignedUrl(meeting.storage_path,120);if(e)throw e;window.open(data.signedUrl,'_blank','noopener,noreferrer');}catch(e){setError(e.message||'Ouverture impossible.');}}
  async function archiveMeeting(m){if(!confirm('Archiver ce compte rendu ?'))return;const {error:e}=await supabase.from('novacab_cabinet_meetings').update({archived_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',m.id);if(e)setError(e.message);else{setNotice('Compte rendu archivé.');await load();}}
  const filtered=resources.filter(r=>(category==='all'||r.category===category)&&`${r.title} ${r.description}`.toLowerCase().includes(search.toLowerCase()));
  const meetingCategories=[['all','Toutes'],['reunion_equipe','Équipe'],['production','Production'],['fiscalite','Fiscalité'],['juridique','Juridique'],['social','Social'],['organisation','Organisation'],['autre','Autre']];
  const meetingLabel=key=>meetingCategories.find(([id])=>id===key)?.[1]||'Équipe';
  const filteredMeetings=meetings.filter(m=>(meetingCategory==='all'||m.category===meetingCategory)&&`${m.title} ${m.file_name||''}`.toLowerCase().includes(meetingSearch.toLowerCase()));
  const categories=[['all','Toutes'],['guide','Guides'],['banque','Banque'],['organisation','Organisation']];
  return <section className="cabinet-resources-page">
    <div className="cabinet-resources-head"><button className="back-overview" onClick={onBack}>← Retour au portail</button><div className="platform-eyebrow">ESPACE INTERNE · {member?.cabinet_nom||'VOTRE CABINET'}</div><h1>Gestion documentaire</h1><p>Retrouvez les ressources, procédures et comptes rendus partagés par le cabinet.</p></div>
    <div className="cabinet-doc-tabs"><button className={tab==='resources'?'active':''} onClick={()=>setTab('resources')}><FolderOpen size={16}/> Ressources du cabinet <span>{resources.length}</span></button><button className={tab==='meetings'?'active':''} onClick={()=>setTab('meetings')}><Users size={16}/> Réunions du cabinet <span>{meetings.length}</span></button></div>
    {error&&<div className="cabinet-doc-alert error">{error}</div>}{notice&&<div className="cabinet-doc-alert success">{notice}</div>}
    {tab==='resources'?<>
      <div className="cabinet-doc-toolbar"><div><h2>Bibliothèque des ressources</h2><p>Documents de référence et modes opératoires communs à l’équipe.</p></div><div className="cabinet-doc-toolbar-actions"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher une ressource…" aria-label="Rechercher une ressource"/>{manager&&<button type="button" className="cabinet-upload-button" onClick={()=>setShowResourceForm(v=>!v)} aria-expanded={showResourceForm}><Plus size={15}/> {showResourceForm?'Fermer':'Ajouter une ressource'}</button>}</div></div>
      {manager&&showResourceForm&&<form className="cabinet-meeting-form" onSubmit={e=>e.preventDefault()}><div className="cabinet-meeting-form-title"><div><h3>Ajouter une ressource</h3><p>Renseignez la fiche, puis déposez le PDF : la ressource est consultable par toute l’équipe dès l’ajout.</p></div></div><div className="cabinet-meeting-fields"><label>Titre de la ressource<input required maxLength={180} value={resourceForm.title} onChange={e=>setResourceForm({...resourceForm,title:e.target.value})} placeholder="Ex. Procédure de relance des factures clients"/></label><label>Catégorie<select value={resourceForm.category} onChange={e=>setResourceForm({...resourceForm,category:e.target.value})}>{RESOURCE_CATEGORIES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Description (facultatif)<input maxLength={300} value={resourceForm.description} onChange={e=>setResourceForm({...resourceForm,description:e.target.value})} placeholder="À quoi sert ce document"/></label></div><div className="cabinet-meeting-submit"><span>Fichier PDF · 20 Mo maximum</span><label className="cabinet-upload-button">{uploading==='new-resource'?'Dépôt en cours…':'Choisir et ajouter le PDF'}<input type="file" accept="application/pdf,.pdf" onChange={e=>{createResource(e.target.files?.[0]);e.target.value='';}} disabled={!!uploading}/></label></div></form>}
      <div className="cabinet-doc-filters">{categories.map(([id,label])=><button key={id} className={category===id?'active':''} onClick={()=>setCategory(id)}>{label}</button>)}</div>
      {loading?<div className="cabinet-doc-empty">Chargement des ressources…</div>:<div className="cabinet-resource-grid">{filtered.map(r=><article className="cabinet-resource-card" key={r.id}><div className={`cabinet-resource-icon ${r.category}`}><FolderOpen size={20}/></div><div className="cabinet-resource-copy"><span className="cabinet-resource-tag">{r.category==='banque'?'BANQUE':r.category==='guide'?'GUIDE':'ORGANISATION'}</span><h3>{r.title}</h3><p>{r.description}</p><small>{r.storage_path?(r.file_name||'Document PDF'):'PDF non déposé'} · PDF</small></div><div className="cabinet-resource-actions"><button onClick={()=>openResource(r)} disabled={!r.storage_path} title={r.storage_path?'Ouvrir le PDF':'Le PDF n’a pas encore été déposé par un responsable du cabinet'}><FileSearch size={15}/> {r.storage_path?'Consulter':'PDF à déposer'}</button>{manager&&<label className="cabinet-upload-button">{uploading===r.id?'Dépôt…':'Ajouter / remplacer le PDF'}<input type="file" accept="application/pdf,.pdf" onChange={e=>uploadResource(r,e.target.files?.[0])} disabled={!!uploading}/></label>}</div></article>)}{!filtered.length&&<div className="cabinet-doc-empty">Aucune ressource ne correspond à votre recherche.</div>}</div>}
      {!manager&&resources.some(r=>!r.storage_path)&&<div className="cabinet-doc-hint">Certaines ressources n’ont pas encore de PDF. Un responsable du cabinet (expert, directeur, directeur de mission ou chef de mission) doit les déposer pour qu’elles soient consultables.</div>}
      {manager&&resources.some(r=>!r.storage_path)&&<div className="cabinet-doc-hint">Les fiches des quatre ressources sont créées. Déposez les PDF d’origine une seule fois depuis un profil responsable pour les rendre consultables à toute l’équipe. Les fichiers sont conservés dans un stockage privé du cabinet.</div>}
    </>:<>
      <div className="cabinet-doc-toolbar"><div><h2>Comptes rendus des réunions</h2><p>Bibliothèque des comptes rendus PDF du cabinet, sur le même principe que les ressources internes.</p></div><input value={meetingSearch} onChange={e=>setMeetingSearch(e.target.value)} placeholder="Rechercher un compte rendu…" aria-label="Rechercher un compte rendu"/></div><div className="cabinet-doc-filters">{meetingCategories.map(([id,label])=><button key={id} className={meetingCategory===id?'active':''} onClick={()=>setMeetingCategory(id)}>{label}</button>)}</div>
      {manager&&<form id="meeting-form" className="cabinet-meeting-form" onSubmit={e=>e.preventDefault()}><div className="cabinet-meeting-form-title"><div><h3>Ajouter un compte rendu PDF</h3><p>Déposez le compte rendu préparé après la réunion. Aucun texte n’est à rédiger dans NOVACAB.</p></div></div><div className="cabinet-meeting-fields"><label>Intitulé de la réunion<input required maxLength={180} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ex. Réunion d’équipe – organisation de la production"/></label><label>Date de la réunion<input type="date" required value={form.meeting_date} onChange={e=>setForm({...form,meeting_date:e.target.value})}/></label><label>Thème de la réunion<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{meetingCategories.filter(([id])=>id!=='all').map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div><div className="cabinet-meeting-submit"><span>Fichier PDF · 20 Mo maximum</span><label className="cabinet-upload-button">{uploading==='new-meeting'?'Dépôt en cours…':'Choisir et ajouter le PDF'}<input type="file" accept="application/pdf,.pdf" onChange={e=>{uploadMeetingPdf(e.target.files?.[0]);e.target.value='';}} disabled={!!uploading}/></label></div></form>}
      <div className="cabinet-resource-grid">{loading?<div className="cabinet-doc-empty">Chargement des réunions…</div>:filteredMeetings.map(m=><article className="cabinet-resource-card" key={m.id}><div className="cabinet-resource-icon organisation"><FileText size={20}/></div><div className="cabinet-resource-copy"><span className="cabinet-resource-tag">{meetingLabel(m.category).toUpperCase()} · {new Date(`${m.meeting_date}T12:00:00`).toLocaleDateString('fr-FR')}</span><h3>{m.title}</h3><p>Compte rendu PDF de la réunion du cabinet.</p><small>{m.file_name||'PDF à ajouter'} · PDF</small></div><div className="cabinet-resource-actions"><button onClick={()=>openMeetingPdf(m)} disabled={!m.storage_path}><FileSearch size={15}/> Consulter</button>{manager&&<><label className="cabinet-upload-button">{uploading===m.id?'Dépôt…':'Ajouter / remplacer le PDF'}<input type="file" accept="application/pdf,.pdf" onChange={e=>{const file=e.target.files?.[0];if(file){(async()=>{setUploading(m.id);try{if(file.type!=='application/pdf'||file.size>20*1024*1024)throw new Error('PDF invalide ou supérieur à 20 Mo.');const path=`${cabinet}/reunions/${m.id}.pdf`;const {error:upErr}=await supabase.storage.from('novacab-cabinet-resources').upload(path,file,{contentType:'application/pdf',upsert:true});if(upErr)throw upErr;const {error:dbErr}=await supabase.from('novacab_cabinet_meetings').update({storage_path:path,file_name:file.name,updated_at:new Date().toISOString()}).eq('id',m.id);if(dbErr)throw dbErr;setNotice('PDF du compte rendu remplacé.');await load();}catch(err){setError(err.message||'Dépôt impossible.');}finally{setUploading('');}})();}e.target.value='';}} disabled={!!uploading}/></label><button onClick={()=>archiveMeeting(m)}>Archiver</button></>}</div></article>)}{!loading&&!meetings.length&&<div className="cabinet-doc-empty">Aucun compte rendu PDF ajouté pour le moment.</div>}{!loading&&meetings.length>0&&!filteredMeetings.length&&<div className="cabinet-doc-empty">Aucun compte rendu ne correspond à la recherche.</div>}</div>
    </>}
  </section>;
}

function Login({ email, setEmail, password, setPassword, confirmPassword, setConfirmPassword, busy, error, notice, onSubmit, onReset, passwordSetup = false }) {
  const [showPassword, setShowPassword] = useState(false);
  return <>
    <div className="login-page">
      <section className="login-left">
        <div className="brand login-brand"><img src="/novacab-mark.svg" alt="NOVACAB"/><div className="brand-wordmark"><strong>NOVACAB</strong><small>LA SUITE MÉTIER DES CABINETS</small></div></div>
        <div className="login-pitch"><span className="eyebrow"><ShieldCheck size={14}/> ACCÈS SÉCURISÉ</span><h1>{passwordSetup ? <>Sécurisez votre<br/><em>compte.</em></> : <>Tous vos outils.<br/><em>Un seul portail.</em></>}</h1><p>{passwordSetup ? 'Choisissez un nouveau mot de passe pour finaliser votre accès.' : 'Un environnement de travail unifié pour simplifier le quotidien des équipes et de l’administration.'}</p><div className="pitch-points"><div><KeyRound size={17}/> Une connexion unique</div><div><ShieldCheck size={17}/> Des accès selon votre rôle</div><div><CheckCircle2 size={17}/> Un socle métier partagé</div></div></div>
        <div className="login-copyright">NOVACAB 360 · PORTAIL DU CABINET</div>
      </section>
      <section className="login-right">
        <button type="button" className="login-theme" aria-label="Basculer le thème" title="Basculer le thème" onClick={() => { document.documentElement.dataset.theme = 'light'; }}>◐</button>
        <div className="login-card">
          <div className="login-card-brand"><img src="/novacab-mark.svg" alt="NOVACAB"/><strong>NOVACAB</strong></div>
          <h2>{passwordSetup ? 'Créer votre mot de passe' : 'Bienvenue dans votre espace'}</h2>
          <p>{passwordSetup ? 'Choisissez un mot de passe personnel pour sécuriser votre accès.' : 'Connectez-vous pour accéder aux applications NOVACAB autorisées pour votre profil.'}</p>
          <form onSubmit={onSubmit} className="auth-form">
            {!passwordSetup && <label>Adresse e-mail<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="nom@cabinet.fr"/></label>}
            <label>{passwordSetup ? 'Nouveau mot de passe' : 'Mot de passe'}<input type={showPassword ? 'text' : 'password'} autoComplete={passwordSetup ? 'new-password' : 'current-password'} minLength={passwordSetup ? 8 : undefined} required value={password} onChange={event => setPassword(event.target.value)} placeholder={passwordSetup ? '8 caractères minimum' : 'Votre mot de passe'}/></label>
            {passwordSetup && <label>Confirmer le mot de passe<input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Confirmez votre mot de passe"/></label>}
            <button type="button" className="auth-link" onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}</button>
            <button className="login-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18}/> : null}{passwordSetup ? 'Enregistrer mon mot de passe' : <>Se connecter <ChevronRight size={17}/></>}</button>
          </form>
          {error && <div className="message error" role="alert">{error}</div>}{notice && <div className="message success" role="status">{notice}</div>}
          {!passwordSetup && <button className="auth-link" onClick={onReset} disabled={busy}>Mot de passe oublié ?</button>}
          <div className="auth-foot"><ShieldCheck size={15}/> Authentification centralisée via Supabase · Aucun mot de passe n’est stocké par le portail.</div>
        </div>
      </section>
    </div>
    <nav className="login-switch" aria-label="Applications NOVACAB"><a href="/" aria-current="page">NOVACAB 360</a><a href="/compta/">Compta</a><a href="/process/">Process</a><a href="/facturation/">Facturation</a><a href="/temps/">Temps</a><a href="/suivi-avis/">Suivi Avis</a></nav>
  </>;
}

function StatusScreen({ title, message, loading = false, action, actionLabel }) {
  return <div className="status-screen"><div className="status-card"><div className="status-symbol">{loading ? <LoaderCircle className="spin" size={25}/> : <ShieldCheck size={25}/>}</div><div className="eyebrow">NOVACAB 360</div><h1>{title}</h1><p>{message}</p>{action && <button className="login-submit" onClick={action}>{actionLabel || 'Continuer'}</button>}</div></div>;
}
