import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, Building2, ClipboardList, Database, RefreshCw, ShieldCheck, Users, Plus, Pencil, X, Save, Mail } from 'lucide-react';
import { inspectClientAssignments } from '../assignments/access';
import { openPlatform, platformCalls } from './platformApi';
import './platform.css';

const TABS = [
  ['overview', 'Vue d’ensemble', Activity],
  ['cabinets', 'Cabinets', Building2],
  ['users', 'Utilisateurs', Users],
  ['checks', 'Contrôles', AlertTriangle],
  ['health', 'État technique', Database],
  ['audit', 'Audit', ClipboardList],
];
const LOADERS = { cabinets: platformCalls.cabinets, users: platformCalls.users, checks: async () => { const [integrity, users] = await Promise.all([platformCalls.integrity(), platformCalls.users()]); return { integrity, users }; }, health: platformCalls.health, audit: platformCalls.audit };
const HEADERS = {
  cabinets: ['Cabinet', 'Domaine', 'Membres actifs', 'Dossiers actifs', 'Sans affectation', 'Dernière activité', 'Actions'],
  users: ['Nom', 'E-mail', 'Rôle(s)', 'Statut', 'Cabinet', 'Compte', 'Dernière connexion', 'Actions'],
  checks: ['Contrôle', 'Identifiant', 'Élément', 'SIREN'],
  audit: ['Date', 'Utilisateur', 'Action', 'Cible', 'Détail'],
};
const formatDate = value => value ? new Date(value).toLocaleString('fr-FR') : 'Indisponible';

function DataTable({ type, rows, onEditCabinet, onEditUserRoles }) {
  if (!rows?.length) return <div className="platform-empty">Aucun résultat à afficher.</div>;
  return <div className="platform-table-wrap"><table className="platform-table"><thead><tr>{HEADERS[type].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id || row.anomaly_id || `${row.portefeuille_id || row.email || row.action}-${index}`}>
    {type === 'cabinets' && <><td>{row.nom || row.cabinet || row.portefeuille_id || 'Cabinet sans nom'}</td><td>{row.domaine || '—'}</td><td>{row.membres_actifs ?? 0}</td><td>{row.dossiers_actifs ?? 0}</td><td>{row.dossiers_sans_affectation ?? 0}</td><td>{formatDate(row.derniere_activite)}</td><td><button type="button" className="platform-icon-action" onClick={() => onEditCabinet?.(row)} aria-label={`Modifier ${row.nom || 'le cabinet'}`}><Pencil size={14}/> Modifier</button></td></>}
    {type === 'users' && <><td>{row.nom || 'Sans nom'}</td><td>{row.email || '—'}</td><td>{Array.isArray(row.roles) ? row.roles.join(', ') : row.roles || '—'}</td><td>{row.statut || '—'}</td><td>{row.cabinet || '—'}</td><td>{row.compte ? 'Oui' : 'Non'}</td><td>{formatDate(row.derniere_connexion)}</td><td><button type="button" className="platform-icon-action" onClick={() => onEditUserRoles?.(row)} disabled={!row.membre_id} aria-label={`Modifier les rôles de ${row.nom || row.email || 'cet utilisateur'}`}><Pencil size={14}/> Modifier les rôles</button></td></>}
    {type === 'checks' && <><td>{row.check_label}</td><td>{row.anomaly_id}</td><td>{row.label}</td><td>{row.siren || '—'}</td></>}
    {type === 'audit' && <><td>{formatDate(row.created_at)}</td><td>{row.user_id}</td><td>{row.action}</td><td>{row.cible || '—'}</td><td><code>{JSON.stringify(row.detail || {})}</code></td></>}
  </tr>)}</tbody></table></div>;
}

export default function PlatformPage({ workspace }) {
  const [tab, setTab] = useState('overview');
  const [results, setResults] = useState({});
  const [states, setStates] = useState({});
  const [refreshKey, setRefreshKey] = useState(0);
  const [auditCursor, setAuditCursor] = useState(null);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditLoadingMore, setAuditLoadingMore] = useState(false);
  const [openError, setOpenError] = useState('');
  const [cabinetDialog, setCabinetDialog] = useState(null);
  const [cabinetForm, setCabinetForm] = useState({ nom: '', domaine: '' });
  const [cabinetSaving, setCabinetSaving] = useState(false);
  const [cabinetError, setCabinetError] = useState('');
  const [roleDialog, setRoleDialog] = useState(null);
  const [roleForm, setRoleForm] = useState([]);
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleError, setRoleError] = useState('');
  const [roleSuccess, setRoleSuccess] = useState('');
  const [inviteDialog, setInviteDialog] = useState(false);
  const [inviteForm, setInviteForm] = useState({ nom: '', email: '', portefeuilleId: '', roles: ['collaborateur'] });
  const [inviteSaving, setInviteSaving] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  useEffect(() => { openPlatform().catch(error => setOpenError(error.message || 'Ouverture Plateforme impossible.')); }, []);
  useEffect(() => {
    if (tab === 'overview') {
      let cancelled = false;
      setStates(current => ({ ...current, overview: { loading: true, error: '' } }));
      Promise.all([platformCalls.cabinets(), platformCalls.users(), platformCalls.health()]).then(([cabinets, users, health]) => {
        if (!cancelled) { setResults(current => ({ ...current, cabinets, users, health })); setStates(current => ({ ...current, overview: { loading: false, error: '' } })); }
      }).catch(error => { if (!cancelled) setStates(current => ({ ...current, overview: { loading: false, error: error.message || 'Chargement impossible.' } })); });
      return () => { cancelled = true; };
    }
    const loader = LOADERS[tab];
    if (!loader) return undefined;
    let cancelled = false;
    setStates(current => ({ ...current, [tab]: { loading: true, error: '' } }));
    loader().then(data => { if (!cancelled) { setResults(current => ({ ...current, [tab]: data })); if (tab === 'audit') { setAuditCursor(data?.length ? `${data[data.length - 1].created_at}|${data[data.length - 1].id}` : null); setAuditHasMore((data || []).length === 50); } setStates(current => ({ ...current, [tab]: { loading: false, error: '' } })); } })
      .catch(error => { if (!cancelled) setStates(current => ({ ...current, [tab]: { loading: false, error: error.message || 'Chargement impossible.' } })); });
    return () => { cancelled = true; };
  }, [tab, refreshKey]);

  async function loadMoreAudit() {
    if (!auditCursor || auditLoadingMore) return;
    setAuditLoadingMore(true);
    try {
      const next = await platformCalls.audit(50, auditCursor);
      setResults(current => ({ ...current, audit: [...(current.audit || []), ...(next || [])] }));
      setAuditCursor(next?.length ? `${next[next.length - 1].created_at}|${next[next.length - 1].id}` : auditCursor);
      setAuditHasMore((next || []).length === 50);
    } catch (error) { setStates(current => ({ ...current, audit: { loading: false, error: error.message || 'Chargement impossible.' } })); }
    finally { setAuditLoadingMore(false); }
  }

  const checkTeam = (results.checks?.users || []).map(person => ({ id: person.membre_id, nom: person.nom, statut: person.statut }));
  const localAssignmentIssues = useMemo(() => inspectClientAssignments(workspace?.clients || [], checkTeam.length ? checkTeam : (workspace?.teamMembers || (workspace?.member ? [workspace.member] : []))), [workspace, results.checks?.users]);
  const activeState = states[tab] || {};
  const rows = tab === 'checks' ? (results.checks?.integrity || []) : (results[tab] || []);
  const checkRows = tab === 'checks' ? [...(Array.isArray(rows) ? rows : []), ...localAssignmentIssues.map(issue => ({ check_label: `Affectation — ${issue.role}`, anomaly_id: issue.clientId, label: `${issue.clientName} · ${issue.assignedName || issue.assignedId} (${issue.issue})`, siren: '' }))] : rows;
  const health = results.health || {};
  const overviewLoading = states.overview?.loading;

  const roleOptions = [['admin','Administrateur'],['expert','Expert-comptable'],['directeur_mission','Directeur de mission'],['chef_mission','Chef de mission'],['collaborateur','Collaborateur comptable'],['collaborateur_assistant','Collaborateur assistant'],['gestionnaire_paie','Gestionnaire de paie']];
  function startEditUserRoles(row) {
    const current = Array.isArray(row.roles) ? row.roles.filter(role => roleOptions.some(([value]) => value === role)) : [];
    setRoleError(''); setRoleSuccess(''); setRoleForm(current.length ? current.slice(0, 3) : ['collaborateur']);
    setRoleDialog({ id: row.membre_id, nom: row.nom || row.email || 'Utilisateur', currentRoles: current });
  }
  async function saveUserRoles(event) {
    event.preventDefault();
    if (!roleDialog || !roleForm.length || roleForm.length > 3) { setRoleError('Sélectionnez entre un et trois rôles.'); return; }
    setRoleSaving(true); setRoleError('');
    try {
      await platformCalls.updateUserRoles(roleDialog.id, roleForm[0], roleForm);
      setRoleDialog(null); setRoleSuccess('Les rôles ont été mis à jour.'); setRefreshKey(value => value + 1);
    } catch (error) { setRoleError(error.message || 'Modification des rôles impossible.'); }
    finally { setRoleSaving(false); }
  }
  async function startInviteUser() {
    setInviteError(''); setInviteSuccess('');
    try { const cabinets = results.cabinets || await platformCalls.cabinets(); if (!results.cabinets) setResults(current => ({ ...current, cabinets })); if (!cabinets.length) { setInviteError('Créez d’abord un cabinet avant d’inviter un utilisateur.'); return; } setInviteForm({ nom: '', email: '', portefeuilleId: cabinets[0].portefeuille_id, roles: ['collaborateur'] }); setInviteDialog(true); }
    catch (error) { setInviteError(error.message || 'Chargement des cabinets impossible.'); }
  }
  async function sendInvite(event) {
    event.preventDefault();
    if (!inviteForm.nom.trim() || !inviteForm.email.trim() || !inviteForm.portefeuilleId || !inviteForm.roles.length) { setInviteError('Renseignez le nom, l’e-mail, le cabinet et au moins un rôle.'); return; }
    setInviteSaving(true); setInviteError('');
    try { const result = await platformCalls.inviteUser({ ...inviteForm, nom: inviteForm.nom.trim(), email: inviteForm.email.trim() }); setInviteDialog(false); setInviteSuccess(result.message || 'Invitation envoyée.'); setRefreshKey(value => value + 1); }
    catch (error) { setInviteError(error.message || 'Envoi de l’invitation impossible.'); }
    finally { setInviteSaving(false); }
  }
  function startCreateCabinet() { setCabinetForm({ nom: '', domaine: '' }); setCabinetError(''); setCabinetDialog({ mode: 'create' }); }
  function startEditCabinet(row) { setCabinetForm({ nom: row.nom || '', domaine: row.domaine || '' }); setCabinetError(''); setCabinetDialog({ mode: 'edit', id: row.portefeuille_id || row.id }); }
  async function saveCabinet(event) {
    event.preventDefault();
    if (!cabinetForm.nom.trim()) { setCabinetError('Le nom du cabinet est obligatoire.'); return; }
    setCabinetSaving(true); setCabinetError('');
    try {
      if (cabinetDialog.mode === 'create') await platformCalls.createCabinet(cabinetForm.nom.trim(), cabinetForm.domaine.trim());
      else await platformCalls.updateCabinet(cabinetDialog.id, cabinetForm.nom.trim(), cabinetForm.domaine.trim());
      setCabinetDialog(null); setRefreshKey(value => value + 1);
    } catch (error) { setCabinetError(error.message || 'Enregistrement impossible.'); }
    finally { setCabinetSaving(false); }
  }

  return <div className="platform-page">
    <div className="platform-banner"><ShieldCheck size={19}/><div><strong>Mode Plateforme — actions tracées</strong><span>Espace propriétaire du logiciel · Administration sécurisée des cabinets</span></div></div>
    <div className="platform-heading"><div><div className="eyebrow">PILOTAGE DE LA PLATEFORME</div><h1>Plateforme</h1><p>Vue transversale des cabinets, comptes, contrôles et de la santé technique.</p></div><span className="platform-readonly">Consultation et administration des cabinets</span></div>
    <div className="platform-tabs" role="tablist" aria-label="Sections Plateforme">{TABS.map(([id, label, Icon]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><Icon size={16}/>{label}</button>)}</div>
    {(openError || activeState.error) && <div className="platform-error" role="alert">{openError || activeState.error}</div>}
    {tab === 'overview' && <section className="platform-overview">
      {overviewLoading ? <div className="platform-loading">Chargement de la synthèse…</div> : activeState.error ? null : <>
        <div className="platform-kpis"><article><span>Cabinets</span><strong>{results.cabinets?.length ?? 0}</strong></article><article><span>Comptes référencés</span><strong>{results.users?.length ?? 0}</strong></article><article><span>Migrations consultables</span><strong>{Array.isArray(health.migrations) ? health.migrations.length : '—'}</strong></article><article><span>État du diagnostic</span><strong>{health.migrations_status || 'Indisponible'}</strong></article></div>
        <p className="platform-note">Les indicateurs sont calculés à partir des référentiels partagés. Aucune donnée de dossier confidentielle ou financière n’est affichée.</p>
      </>}
    </section>}
    {['cabinets', 'users', 'checks', 'audit'].includes(tab) && <section className="platform-panel">
      <div className="platform-panel-head"><h2>{TABS.find(item => item[0] === tab)?.[1]}</h2><div className="platform-panel-actions">{tab === 'cabinets' && <button type="button" className="platform-primary" onClick={startCreateCabinet}><Plus size={14}/> Nouveau cabinet</button>}{tab === 'users' && <button type="button" className="platform-primary" onClick={startInviteUser}><Mail size={14}/> Inviter un utilisateur</button>}<button type="button" className="platform-refresh" onClick={() => setRefreshKey(value => value + 1)} disabled={activeState.loading}><RefreshCw size={14}/> Actualiser</button></div></div>
      {tab === 'users' && roleSuccess && <div className="platform-success" role="status">{roleSuccess}</div>}{tab === 'users' && inviteSuccess && <div className="platform-success" role="status">{inviteSuccess}</div>}{tab === 'users' && inviteError && !inviteDialog && <div className="platform-error" role="alert">{inviteError}</div>}
      {activeState.loading ? <div className="platform-loading">Chargement…</div> : <DataTable type={tab} rows={tab === 'checks' ? checkRows : rows} onEditCabinet={startEditCabinet} onEditUserRoles={startEditUserRoles}/>}
      {tab === 'audit' && !activeState.loading && <><p className="platform-note">Journal append-only · affichage paginé.</p>{auditHasMore && <button type="button" className="platform-refresh" onClick={loadMoreAudit} disabled={auditLoadingMore}>{auditLoadingMore ? 'Chargement…' : 'Charger les événements suivants'}</button>}</>}
    </section>}
    {tab === 'health' && <section className="platform-panel"><div className="platform-panel-head"><h2>État technique</h2><button type="button" className="platform-refresh" onClick={() => setRefreshKey(value => value + 1)} disabled={activeState.loading}><RefreshCw size={14}/> Actualiser</button></div>{activeState.loading ? <div className="platform-loading">Vérification…</div> : <><div className="platform-health-grid">{Object.entries(health.objects || {}).map(([name, present]) => <article key={name}><span>{name}</span><strong className={present ? 'ok' : 'missing'}>{present ? 'Présent' : 'Absent'}</strong></article>)}</div><div className="platform-migration-status">Migrations : <strong>{health.migrations_status || 'Indisponible'}</strong></div>{Array.isArray(health.migrations) && <ul className="platform-migration-list">{health.migrations.map((migration, index) => <li key={index}>{migration.version || migration.name || JSON.stringify(migration)}</li>)}</ul>}</>}</section>}
    {roleDialog && <div className="platform-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !roleSaving) setRoleDialog(null); }}><section className="platform-modal" role="dialog" aria-modal="true" aria-labelledby="platform-roles-title"><div className="platform-modal-head"><div><span className="eyebrow">ADMINISTRATION PLATEFORME</span><h2 id="platform-roles-title">Modifier les rôles</h2><p className="platform-note">{roleDialog.nom}</p></div><button type="button" className="platform-modal-close" onClick={() => setRoleDialog(null)} disabled={roleSaving} aria-label="Fermer"><X size={18}/></button></div><form onSubmit={saveUserRoles} className="platform-cabinet-form"><fieldset className="platform-role-options"><legend>Rôles cumulables — {roleForm.length}/3</legend>{roleOptions.map(([value,label]) => <label key={value}><input type="checkbox" checked={roleForm.includes(value)} disabled={!roleForm.includes(value) && roleForm.length >= 3} onChange={event => setRoleForm(current => event.target.checked ? [...current, value] : current.filter(role => role !== value))}/><span>{label}</span></label>)}</fieldset><p className="platform-note">Le premier rôle sélectionné devient le rôle principal. Le rôle super_admin ne peut pas être attribué ni modifié depuis cet écran.</p>{roleError && <div className="platform-error" role="alert">{roleError}</div>}<div className="platform-modal-actions"><button type="button" className="platform-refresh" onClick={() => setRoleDialog(null)} disabled={roleSaving}>Annuler</button><button type="submit" className="platform-primary" disabled={roleSaving || !roleForm.length}><Save size={14}/>{roleSaving ? 'Enregistrement…' : 'Enregistrer les rôles'}</button></div></form></section></div>}
    {inviteDialog && <div className="platform-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !inviteSaving) setInviteDialog(false); }}><section className="platform-modal" role="dialog" aria-modal="true" aria-labelledby="platform-invite-title"><div className="platform-modal-head"><div><span className="eyebrow">ADMINISTRATION PLATEFORME</span><h2 id="platform-invite-title">Inviter un utilisateur</h2></div><button type="button" className="platform-modal-close" onClick={() => setInviteDialog(false)} disabled={inviteSaving} aria-label="Fermer"><X size={18}/></button></div><form onSubmit={sendInvite} className="platform-cabinet-form"><label>Nom et prénom<input autoFocus maxLength={160} value={inviteForm.nom} onChange={event => setInviteForm(current => ({ ...current, nom: event.target.value }))} placeholder="Nom du collaborateur" required/></label><label>Adresse e-mail<input type="email" maxLength={254} value={inviteForm.email} onChange={event => setInviteForm(current => ({ ...current, email: event.target.value }))} placeholder="prenom@cabinet.fr" required/></label><label>Cabinet<select value={inviteForm.portefeuilleId} onChange={event => setInviteForm(current => ({ ...current, portefeuilleId: event.target.value }))} required><option value="">Sélectionner un cabinet</option>{(results.cabinets || []).map(cabinet => <option key={cabinet.portefeuille_id} value={cabinet.portefeuille_id}>{cabinet.nom}</option>)}</select></label><fieldset className="platform-role-options"><legend>Rôles cumulables</legend>{roleOptions.map(([value,label]) => <label key={value}><input type="checkbox" checked={inviteForm.roles.includes(value)} disabled={!inviteForm.roles.includes(value) && inviteForm.roles.length >= 3} onChange={event => setInviteForm(current => ({ ...current, roles: event.target.checked ? [...current.roles, value] : current.roles.filter(role => role !== value) }))}/><span>{label}</span></label>)}</fieldset><p className="platform-note">Une invitation sera envoyée par e-mail. Le collaborateur définira lui-même son mot de passe. Le rôle super_admin est exclu de cette interface.</p>{inviteError && <div className="platform-error" role="alert">{inviteError}</div>}<div className="platform-modal-actions"><button type="button" className="platform-refresh" onClick={() => setInviteDialog(false)} disabled={inviteSaving}>Annuler</button><button type="submit" className="platform-primary" disabled={inviteSaving}><Mail size={14}/>{inviteSaving ? 'Envoi…' : 'Envoyer l’invitation'}</button></div></form></section></div>}
    {cabinetDialog && <div className="platform-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !cabinetSaving) setCabinetDialog(null); }}><section className="platform-modal" role="dialog" aria-modal="true" aria-labelledby="platform-cabinet-title"><div className="platform-modal-head"><div><span className="eyebrow">ADMINISTRATION PLATEFORME</span><h2 id="platform-cabinet-title">{cabinetDialog.mode === 'create' ? 'Créer un cabinet' : 'Modifier le cabinet'}</h2></div><button type="button" className="platform-modal-close" onClick={() => setCabinetDialog(null)} disabled={cabinetSaving} aria-label="Fermer"><X size={18}/></button></div><form onSubmit={saveCabinet} className="platform-cabinet-form"><label>Nom du cabinet<input autoFocus maxLength={160} value={cabinetForm.nom} onChange={event => setCabinetForm(current => ({ ...current, nom: event.target.value }))} placeholder="Nom du cabinet" required/></label><label>Domaine (facultatif)<input maxLength={180} value={cabinetForm.domaine} onChange={event => setCabinetForm(current => ({ ...current, domaine: event.target.value }))} placeholder="cabinet.fr"/></label>{cabinetError && <div className="platform-error" role="alert">{cabinetError}</div>}<div className="platform-modal-actions"><button type="button" className="platform-refresh" onClick={() => setCabinetDialog(null)} disabled={cabinetSaving}>Annuler</button><button type="submit" className="platform-primary" disabled={cabinetSaving}><Save size={14}/>{cabinetSaving ? 'Enregistrement…' : 'Enregistrer'}</button></div></form></section></div>}
    <div className="platform-future-note">Cette livraison active la création et la modification des cabinets, l’invitation des utilisateurs et la modification de leurs rôles cumulables. La suspension reste désactivée jusqu’à la sécurisation complète des accès directs et des sessions.</div>
  </div>;
}
