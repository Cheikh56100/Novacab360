import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight, BriefcaseBusiness, Building2, CalendarCheck,
  CheckCircle2, ChevronRight, FileSearch, KeyRound,
  LayoutGrid, LoaderCircle, LogOut, Mail, ShieldCheck, Sparkles,
} from 'lucide-react';
import { watchSupabaseSession } from '@novacab/auth';
import { createNovacabSupabaseClient } from '@novacab/database';
import { isActiveMember, resolvePortalModules, requiresPortalPasswordSetup } from './access.js';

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
      if (!cancelled) setMember(data);
    })().catch(err => {
      if (!cancelled) {
        setMember(null);
        setProfileError(err?.message || 'Vérification du profil impossible.');
      }
    }).finally(() => { if (!cancelled) setProfileLoading(false); });
    return () => { cancelled = true; };
  }, [session?.user?.id, profileRevision]);

  const moduleAccess = useMemo(() => resolvePortalModules(member), [member]);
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
        data: { ...metadata, invited_by_platform: false, password_setup_completed: true },
      });
      if (updateError) throw updateError;
      if (isPlatformInvitation) {
        const { error: activationError } = await supabase.rpc('process_activate_invited_team_member');
        if (activationError) throw new Error(`Mot de passe enregistré, mais l'activation du compte n'a pas abouti : ${activationError.message}. Réessayez ou contactez l'administrateur.`);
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
    { id: 'avis', title: 'Suivi Avis', description: 'Consultation des avis, échéances fiscales et actions à suivre.', icon: FileSearch, href: safeTarget(PROCESS_URL, 'suivi-avis'), available: moduleAccess.taxNotices, tone: 'cyan', tag: 'Module intégré à Process' },
    { id: 'ago', title: 'Suivi AGE / AGO', description: 'Assemblées, échéances et suivi des formalités annuelles.', icon: CalendarCheck, href: safeTarget(PROCESS_URL, 'age-ago'), available: moduleAccess.annualFilings, tone: 'amber', tag: 'Module intégré à Process' },
  ];

  return <div className="portal-shell">
    <header className="portal-topbar">
      <a className="brand" href="/" aria-label="Accueil NOVACAB 360"><span className="brand-mark">N</span><span><b>NOVACAB</b><small>360 · PORTAIL DU CABINET</small></span></a>
      <div className="topbar-right"><span className="secure-label"><ShieldCheck size={15}/> Connexion sécurisée</span><div className="user-chip"><span className="avatar">{initials(displayName)}</span><span><b>{displayName}</b><small>{member.role || 'Collaborateur'}</small></span></div><button className="icon-button" onClick={signOut} disabled={busy} title="Déconnexion" aria-label="Déconnexion"><LogOut size={18}/></button></div>
    </header>
    <main className="portal-main">
      <section className="welcome-block"><div><div className="eyebrow"><Sparkles size={14}/> VOTRE ENVIRONNEMENT DE TRAVAIL</div><h1>Bonjour {displayName.split(' ')[0]},</h1><p>Retrouvez vos applications et vos outils depuis un seul point d’entrée.</p></div><div className="welcome-mark"><LayoutGrid size={34}/></div></section>
      <section className="module-section"><div className="section-heading"><div><h2>Vos espaces de travail</h2><p>Les applications affichées correspondent à votre profil d’accès.</p></div><span className="module-count">{modules.filter(item => item.available).length} espaces disponibles</span></div>
        <div className="module-grid">{modules.map(item => {
          const Icon = item.icon;
          return <a key={item.id} className={`module-card ${item.available ? '' : 'module-disabled'}`} href={item.available ? item.href : undefined} aria-disabled={!item.available} onClick={event => { if (!item.available) event.preventDefault(); }}>
            <div className={`module-icon ${item.tone}`}><Icon size={23}/></div><span className="module-tag">{item.tag}</span><h3>{item.title}</h3><p>{item.description}</p><div className="module-footer">{item.available ? <><span>Ouvrir l’espace</span><ArrowUpRight size={17}/></> : <><span>Accès réservé à l’administration</span><ShieldCheck size={16}/></>}</div>
          </a>;
        })}</div>
      </section>
      <section className="portal-info"><div className="info-icon"><CheckCircle2 size={20}/></div><div><b>Un seul compte, plusieurs espaces</b><p>Votre session NOVACAB est commune aux applications hébergées sur le même domaine. Vos droits sur les données restent contrôlés par les applications et Supabase.</p></div></section>
      <footer className="portal-footer"><span>NOVACAB 360 · Environnement professionnel</span><span><KeyRound size={13}/> Accès selon habilitations</span></footer>
    </main>
  </div>;
}

function Login({ email, setEmail, password, setPassword, confirmPassword, setConfirmPassword, busy, error, notice, onSubmit, onReset, passwordSetup = false }) {
  return <div className="login-shell"><div className="login-panel"><div className="login-brand"><span className="brand-mark">N</span><div><b>NOVACAB</b><small>360 · PORTAIL DU CABINET</small></div></div><div className="login-intro"><span className="eyebrow"><ShieldCheck size={14}/> ACCÈS SÉCURISÉ</span><h1>{passwordSetup ? <>Sécurisez votre<br/>compte.</> : <>Bienvenue dans<br/>votre espace.</>}</h1><p>{passwordSetup ? 'Choisissez un nouveau mot de passe pour finaliser votre accès.' : 'Connectez-vous pour accéder aux applications NOVACAB autorisées pour votre profil.'}</p></div><form onSubmit={onSubmit} className="login-form">{!passwordSetup && <label>Adresse e-mail<div className="field-wrap"><Mail size={17}/><input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="nom@cabinet.fr"/></div></label>}<label>{passwordSetup ? 'Nouveau mot de passe' : 'Mot de passe'}<div className="field-wrap"><KeyRound size={17}/><input type="password" autoComplete={passwordSetup ? 'new-password' : 'current-password'} minLength={passwordSetup ? 8 : undefined} required value={password} onChange={event => setPassword(event.target.value)} placeholder={passwordSetup ? '8 caractères minimum' : 'Votre mot de passe'}/></div></label>{passwordSetup && <label>Confirmer le mot de passe<div className="field-wrap"><KeyRound size={17}/><input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Confirmez votre mot de passe"/></div></label>}<button className="login-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18}/> : null}{passwordSetup ? 'Enregistrer mon mot de passe' : <>Se connecter <ChevronRight size={17}/></>}</button></form>{error && <div className="message error">{error}</div>}{notice && <div className="message success">{notice}</div>}{!passwordSetup && <button className="reset-button" onClick={onReset} disabled={busy}>Mot de passe oublié ?</button>}<div className="login-security"><ShieldCheck size={16}/><span>Authentification centralisée via Supabase. Aucun mot de passe n’est stocké par le portail.</span></div></div><div className="login-aside"><div className="aside-glow"/><div className="aside-content"><span className="aside-kicker">LE CABINET, CONNECTÉ</span><h2>Tous vos outils.<br/>Un seul portail.</h2><p>Un environnement de travail unifié pour simplifier le quotidien des équipes et de l’administration.</p><div className="aside-points"><span><CheckCircle2 size={17}/> Une connexion unique</span><span><CheckCircle2 size={17}/> Des accès selon votre rôle</span><span><CheckCircle2 size={17}/> Un socle métier partagé</span></div></div><div className="aside-bottom">NOVACAB 360 <span>·</span> VERSION PORTAIL 0.1.1</div></div></div>;
}

function StatusScreen({ title, message, loading = false, action, actionLabel }) {
  return <div className="status-screen"><div className="status-card"><div className="status-symbol">{loading ? <LoaderCircle className="spin" size={25}/> : <ShieldCheck size={25}/>}</div><div className="eyebrow">NOVACAB 360</div><h1>{title}</h1><p>{message}</p>{action && <button className="login-submit" onClick={action}>{actionLabel || 'Continuer'}</button>}</div></div>;
}
