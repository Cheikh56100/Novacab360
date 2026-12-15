import React, { useMemo, useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import { isActiveNovacabClient, isArchivedNovacabClient } from '../clientStatus';
import { buildPlatformStatistics, clientActivity } from '../strategic/budgetStatistics';

const cdmOf = client => String(client?.chefMissionName || '').trim() || 'Non attribué';
const collaboratorOf = client => String(client?.responsableName || '').trim() || 'Non attribué';
const transferStatus = client => ['transfere','transferee','transfert'].includes(String(client?.statutDossier || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
const currentYear = new Date().getFullYear();
const euroPct = (n, d) => d ? `${(n / d * 100).toFixed(1).replace('.', ',')} %` : '—';

export default function FeIndicatorsPanel({ workspace, followups = [], error = '' }) {
  const [cdm, setCdm] = useState('');
  const [collaborator, setCollaborator] = useState('');
  const [status, setStatus] = useState('active');
  const [activity, setActivity] = useState('');
  const clients = useMemo(() => (workspace?.clients || []).filter(client => !isArchivedNovacabClient(client) && !transferStatus(client)), [workspace?.clients]);
  const followupsByClient = useMemo(() => new Map(followups.map(row => [String(row.clientId ?? row.client_id), row])), [followups]);
  const activities = useMemo(() => [...new Set(clients.map(client => clientActivity(client, followupsByClient.get(String(client.id)))))].sort((a,b) => a.localeCompare(b, 'fr')), [clients, followupsByClient]);
  const cdms = useMemo(() => [...new Set(clients.map(cdmOf))].sort((a,b) => a.localeCompare(b, 'fr')), [clients]);
  const collaborators = useMemo(() => [...new Set(clients.map(collaboratorOf))].sort((a,b) => a.localeCompare(b, 'fr')), [clients]);
  const selected = useMemo(() => clients.filter(client =>
    (!cdm || cdmOf(client) === cdm) &&
    (!collaborator || collaboratorOf(client) === collaborator) &&
    (status === 'all' || (status === 'active' ? isActiveNovacabClient(client) : !isActiveNovacabClient(client))) &&
    (!activity || clientActivity(client, followupsByClient.get(String(client.id))) === activity)
  ), [clients, cdm, collaborator, status, activity, followupsByClient]);
  const statistics = useMemo(() => buildPlatformStatistics(followups, selected.map(client => client.id)), [followups, selected]);
  return <section className="adm-detail adm-fe-indicators">
    <div className="adm-detail-head"><div><h2>Indicateurs — Facturation électronique</h2><p>Répartition des plateformes choisies par les clients du périmètre sélectionné.</p></div><ChartNoAxesCombined size={22}/></div>
    <div className="indicator-filter-bar adm-fe-indicator-filters">
      <label><span>Exercice</span><select value={String(currentYear)} disabled><option value={String(currentYear)}>{currentYear} · situation actuelle</option></select></label>
      <label><span>CDM</span><select value={cdm} onChange={e => setCdm(e.target.value)}><option value="">Tous les CDM</option>{cdms.map(value => <option key={value}>{value}</option>)}</select></label>
      <label><span>Collaborateur</span><select value={collaborator} onChange={e => setCollaborator(e.target.value)}><option value="">Tous les collaborateurs</option>{collaborators.map(value => <option key={value}>{value}</option>)}</select></label>
      <label><span>Statut dossier</span><select value={status} onChange={e => setStatus(e.target.value)}><option value="active">Actifs uniquement</option><option value="inactive">Inactifs</option><option value="all">Tous les statuts inclus</option></select></label>
      <label><span>Activité</span><select value={activity} onChange={e => setActivity(e.target.value)}><option value="">Toutes les activités</option>{activities.map(value => <option key={value}>{value}</option>)}</select></label>
    </div>
    <p className="adm-muted">Les choix de plateformes disponibles sont un état actuel : l'historique des plateformes par exercice n'est pas enregistré. Le filtre Exercice est donc informatif et ne reconstitue pas les choix passés.</p>
    <div className="budget-segmentation-kpis adm-fe-platform-kpis"><div><strong>{statistics.withChoice}</strong><span>Clients avec choix renseigné</span></div><div><strong>{statistics.withoutChoice}</strong><span>Sans plateforme renseignée</span></div><div><strong>{selected.length}</strong><span>Dossiers dans le périmètre</span></div></div>
    {error && <div className="adm-note-line">Lecture du suivi plateformes indisponible : {error}</div>}
    <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Plateforme électronique</th><th className="num">Clients uniques</th><th className="num">Part des clients avec choix</th></tr></thead><tbody>
      {statistics.platforms.map(row => <tr key={row.name}><td><strong>{row.name}</strong></td><td className="num">{row.clients}</td><td className="num">{euroPct(row.clients, statistics.withChoice)}</td></tr>)}
      {!statistics.platforms.length && <tr><td colSpan="3" className="adm-empty">Aucune plateforme renseignée sur ce périmètre.</td></tr>}
    </tbody></table></div>
    <p className="adm-muted">Un client utilisant plusieurs plateformes est comptabilisé une fois dans chacune des plateformes choisies. Les pourcentages peuvent donc dépasser 100 % au total.</p>
  </section>;
}
