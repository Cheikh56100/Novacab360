import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, Sun, Moon, UserRound, Bell, Monitor, LifeBuoy, Info, SlidersHorizontal } from 'lucide-react';
import { supabase } from './supabase';
import './clients/client-creation.css';

const META = {
 profile:['Mon profil','Informations personnelles et professionnelles',UserRound],
 security:['Sécurité','Mot de passe et protection du compte',Lock],
 preferences:['Préférences','Langue et préférences de navigation',SlidersHorizontal],
 notifications:['Notifications','Préférences de notifications Novacab',Bell],
 
 sessions:['Sessions actives','Appareils et connexions de votre compte',Monitor],
 help:['Aide & support','Assistance et demandes de support',LifeBuoy],
 about:['À propos','Informations sur Novacab Process',Info],
};

export default function SettingsPage({ member, section='profile', theme='light', setTheme=()=>{}, session }) {
 const [error,setError]=useState(''),[note,setNote]=useState(null);
 const [newPassword,setNewPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState('');
 const [title,subtitle,Icon]=META[section]||META.profile;
 async function changePassword(e){e.preventDefault();setError('');setNote(null);if(newPassword.length<8){setError('Le mot de passe doit contenir au moins 8 caractères.');return;}if(newPassword!==confirmPassword){setError('Les mots de passe ne correspondent pas.');return;}const {error:e2}=await supabase.auth.updateUser({password:newPassword});if(e2)setError(e2.message);else{setNote({ok:true,text:'Mot de passe modifié.'});setNewPassword('');setConfirmPassword('');}}
 const accountName=member?.nom||session?.user?.user_metadata?.full_name||session?.user?.email?.split('@')[0]||'Collaborateur';
 return <div className="page-heading-wrap">
  <div className="page-heading"><div><div className="eyebrow">ESPACE COLLABORATEUR · NOVACAB PROCESS</div><h1>{title}</h1><p>{subtitle}</p></div></div>
  {error&&<div className="bridge-error"><AlertCircle size={16}/><span>{error}</span></div>}{note&&<div className={`ldm-toast ${note.ok?'ok':'ko'}`}>{note.ok?<CheckCircle2 size={15}/>:<AlertCircle size={15}/>}<span>{note.text}</span></div>}
  {section==='profile'&&<section className="panel ldm-card profile-section-card"><div className="profile-settings-identity"><span className="top-avatar">{accountName.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase()}</span><div><h3>{accountName}</h3><p>{member?.role||'Collaborateur'} · {member?.cabinetNom||member?.cabinet_nom||'Axe experts'}</p></div></div><div className="ldm-fields"><label className="ldm-f"><span>Nom et prénom</span><input className="form-input" value={accountName} readOnly/></label><label className="ldm-f"><span>Adresse e-mail</span><input className="form-input" value={session?.user?.email||''} readOnly/></label><label className="ldm-f"><span>Fonction</span><input className="form-input" value={member?.role||'Collaborateur'} readOnly/></label><label className="ldm-f"><span>Cabinet / pôle</span><input className="form-input" value={member?.cabinetNom||member?.cabinet_nom||'Axe experts'} readOnly/></label></div><p className="muted small">Les coordonnées et informations professionnelles sont consultables ici. Les modifications de rôle et d’adresse e-mail restent réservées aux administrateurs.</p></section>}
  {section==='security'&&<section className="panel ldm-card profile-section-card"><h3>Modifier le mot de passe</h3><form className="ldm-fields" onSubmit={changePassword}><label className="ldm-f"><span>Nouveau mot de passe</span><input className="form-input" type="password" minLength="8" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></label><label className="ldm-f"><span>Confirmer le mot de passe</span><input className="form-input" type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required/></label><div className="ldm-actions"><button className="primary-button" type="submit">Modifier le mot de passe</button></div></form><div className="ldm-notice lock"><Lock size={15}/><span>L’authentification à deux facteurs reste facultative et dépend des méthodes activées pour votre compte.</span></div></section>}
  {section==='preferences'&&<section className="panel ldm-card profile-section-card"><h3>Préférences de travail</h3><div className="ldm-fields"><label className="ldm-f"><span>Langue</span><select className="form-input" defaultValue="fr"><option value="fr">Français</option></select></label><label className="ldm-f"><span>Page d’accueil</span><select className="form-input" defaultValue="overview"><option value="overview">Vue d’ensemble</option><option value="performance">Pilotage & Performance</option><option value="clients">Clients Novacab</option><option value="strategic">Budget</option></select></label></div><p className="muted small">La mémorisation du choix de page d’accueil sera activée avec les préférences personnelles persistantes.</p></section>}
  {section==='notifications'&&<section className="panel ldm-card profile-section-card"><h3>Notifications dans Novacab</h3><p>Les notifications sont consultables depuis la cloche de la barre supérieure. Aucun envoi par e-mail n’est effectué.</p><div className="ldm-notice"><Bell size={16}/><span>Ouvrez la cloche pour consulter les notifications reçues et accéder aux éléments concernés.</span></div></section>}
  {section==='appearance'&&<section className="panel ldm-card profile-section-card"><h3>Affichage de l’application</h3><div className="ldm-notice"><Sun size={16}/><span>Novacab Process utilise désormais une interface claire unique.</span></div></section>}
  {section==='sessions'&&<section className="panel ldm-card profile-section-card"><h3>Session actuelle</h3><div className="ldm-notice"><Monitor size={16}/><span>Connecté avec {session?.user?.email||'votre compte'} · Cette session est active sur cet appareil.</span></div><p className="muted small">La liste multi-appareils et la fermeture à distance nécessitent une table de sessions dédiée ; elles ne sont pas simulées ici.</p></section>}
  {section==='help'&&<section className="panel ldm-card profile-section-card"><h3>Assistance</h3><p>Pour signaler un problème ou demander une aide, contactez l’administrateur du cabinet depuis les canaux internes prévus.</p><div className="ldm-notice"><LifeBuoy size={16}/><span>Le formulaire de tickets et le suivi des demandes seront ajoutés dans une prochaine évolution.</span></div></section>}
  {section==='about'&&<section className="panel ldm-card profile-section-card"><h3>NOVACAB PROCESS</h3><p>Plateforme de pilotage administratif et opérationnel du cabinet.</p><div className="settings-account"><span>Application</span><strong>Novacab Process</strong><span>Version</span><strong>0.6.238</strong></div></section>}
 </div>;
}
