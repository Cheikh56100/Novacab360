import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Bell, CheckCircle2, Flame, History, ListChecks, ShieldAlert, Sparkles } from 'lucide-react';
import FollowPage, { groupByClient } from '../FollowPage';
import AlertsPage from '../AlertsPage';
import { rankClients } from '../followLogic';
import { buildAlerts, todayStr } from '../missionsLogic';
import { PageHeading, Stat, Feedback, Empty, useNames, formatDate, norm, activeClients } from '../missionsShared';
import { useSuiviData, FOLLOW_TABLE_NAMES, ALERT_TABLE_NAMES, RETIRED_SOURCES } from './suiviData';
import { buildActionQueue, queueStats, LEVEL_LABEL } from './actionQueue';
import './suivi.css';
import ProblematicsPanel from '../ProblematicsPanel';

const TONE = { critique: 'tone-red', important: 'tone-amber', info: 'tone-blue' };
const KIND_LABEL = { alerte: 'Alerte', point: 'Point à suivre', proposition: 'Proposition', revision: 'Révision' };

/**
 * Passerelle unique « Suivi des dossiers et alertes ».
 * - Un seul chargement de données pour les trois vues (les deux anciennes pages chargeaient chacune leurs tables).
 * - « À traiter » : liste unique, dédoublonnée, de tout ce qui demande une intervention.
 * - « Dossiers sensibles » : l'ancienne page Dossiers à suivre, intégralement conservée.
 * - « Alertes détaillées » : l'ancienne page Alertes & Anomalies, intégralement conservée.
 */
export default function SuiviDossiersAlertesPage({ clients, teamMembers, member, session, onNavigate }) {
  const today = todayStr();
  const shared = useSuiviData();
  const { data, loading, error, unavailable } = shared;
  const { clientName, memberName } = useNames(clients, teamMembers);
  const [tab, setTab] = useState('todo');
  const [level, setLevel] = useState('all');
  const [who, setWho] = useState('all');
  const [query, setQuery] = useState('');
  const [focusClient, setFocusClient] = useState(null);

  const accessible = useMemo(() => new Set(clients.map(c => String(c.id))), [clients]);
  const active = useMemo(() => activeClients(clients), [clients]);

  const queue = useMemo(() => {
    if (loading) return [];
    const alerts = buildAlerts({ missions: data.missions, documents: data.documents, anomalies: data.anomalies, closings: data.closings, productions: data.productions }, today);
    const grouped = groupByClient(data);
    const ranking = rankClients(active.map(c => c.id), grouped, today);
    return { alerts, grouped, ranking };
  }, [loading, data, today, active]);

  const items = useMemo(() => {
    if (loading || !queue.alerts) return [];
    const signals = queue.ranking.flatMap(r => (r.signals || []).map(s => ({ ...s, client_id: r.client_id })));
    return buildActionQueue({ alerts: queue.alerts, flags: data.flags || [], signals, findings: data.findings || [], reviews: data.reviews || [] }, today)
      .filter(i => accessible.has(String(i.client_id)));
  }, [loading, queue, data, today, accessible]);

  const stats = useMemo(() => queueStats(items), [items]);
  const visible = useMemo(() => {
    const q = norm(query.trim());
    return items.filter(i => (level === 'all' || i.niveau === level)
      && (who === 'all' || (who === 'me' ? String(i.responsable_id) === String(member?.id) : String(i.responsable_id) === who))
      && (!q || norm([clientName(i.client_id), i.titre, i.detail].join(' ')).includes(q)));
  }, [items, level, who, query, member?.id, clientName]);

  const sharedFor = names => ({ ...shared, unavailable: unavailable.filter(t => names.includes(t)) });
  const open = item => {
    if (item.target?.type === 'dossier') { setFocusClient(item.client_id); setTab('dossiers'); return; }
    const page = item.target?.page;
    if (page && page !== 'follow' && page !== 'alerts') onNavigate?.(page);
    else setTab('alertes');
  };

  return <>
    <PageHeading eyebrow="PILOTAGE ET VIGILANCE" title="Suivi des dossiers et alertes"
      description="Tout ce qui nécessite une intervention, au même endroit : dossiers sensibles, alertes calculées, anomalies déclarées et anomalies de révision." />
    <Feedback error={error} />
    {unavailable.length > 0 && tab === 'todo' && <div className="detail-note mi-warn"><AlertTriangle size={15} /> Sources non disponibles : {unavailable.join(', ')}. Les autres sources restent prises en compte ; vérifiez que les migrations correspondantes ont été exécutées.</div>}

    <div className="suivi-tabs" role="tablist">
      <button role="tab" className={tab === 'todo' ? 'active' : ''} onClick={() => setTab('todo')}><ListChecks size={15} /> À traiter <span className="suivi-count">{loading ? '…' : stats.total}</span></button>
      <button role="tab" className={tab === 'dossiers' ? 'active' : ''} onClick={() => setTab('dossiers')}><ShieldAlert size={15} /> Dossiers sensibles</button>
      <button role="tab" className={tab === 'alertes' ? 'active' : ''} onClick={() => setTab('alertes')}><Bell size={15} /> Alertes détaillées</button>
      <button role="tab" className={tab === 'problemes' ? 'active' : ''} onClick={() => setTab('problemes')}><AlertTriangle size={15} /> Problématiques</button>
    </div>

    {tab === 'todo' && <>
      <div className="stats-grid planning-stats">
        <Stat icon={ListChecks} label="À traiter" value={loading ? '…' : stats.total} detail={stats.fusionnes ? `${stats.fusionnes} doublon(s) fusionné(s)` : 'Sans doublon'} tone="blue" onClick={() => setLevel('all')} active={level === 'all'} />
        <Stat icon={Flame} label="Critiques" value={loading ? '…' : stats.critique} detail="À traiter en priorité" tone="rose" onClick={() => setLevel('critique')} active={level === 'critique'} />
        <Stat icon={ShieldAlert} label="Importants" value={loading ? '…' : stats.important} detail="Retards et blocages" tone="violet" onClick={() => setLevel('important')} active={level === 'important'} />
        <Stat icon={Sparkles} label="À surveiller" value={loading ? '…' : stats.info} detail="Oublis possibles, validations" tone="green" onClick={() => setLevel('info')} active={level === 'info'} />
      </div>
      <section className="panel planning-board">
        <div className="planning-toolbar"><div className="planning-filters tax-filters">
          <div className="search-box"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un client, un sujet…" /></div>
          <select value={level} onChange={e => setLevel(e.target.value)}><option value="all">Tous les niveaux</option>{Object.entries(LEVEL_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select value={who} onChange={e => setWho(e.target.value)}><option value="all">Tous les responsables</option><option value="me">Mes éléments</option>{teamMembers.map(t => <option key={t.id} value={String(t.id)}>{t.nom}</option>)}</select>
        </div></div>
        {loading ? <div className="attention-empty">Analyse du suivi en cours…</div> : visible.length === 0
          ? <Empty icon={CheckCircle2} title="Rien à traiter" text={items.length === 0 ? 'Aucune alerte, aucun point de vigilance ni anomalie de révision ouverte.' : 'Aucun élément ne correspond à ces filtres.'} />
          : <ul className="suivi-queue">{visible.map(i => <li key={i.key} className={`suivi-item lvl-${i.niveau}`}>
            <div className="suivi-item-main">
              <div className="suivi-origins"><span className={`mi-badge ${TONE[i.niveau]}`}>{LEVEL_LABEL[i.niveau]}</span>{[...new Set(i.origins.map(o => o.kind))].map(k => <span key={k} className="mi-badge tone-grey">{KIND_LABEL[k]}</span>)}</div>
              <strong>{clientName(i.client_id)}</strong>
              <span className="mi-alert-title">{i.titre}</span>
              {i.detail && <p>{i.detail}</p>}
              <small>{i.responsable_id ? `Responsable : ${memberName(i.responsable_id)}` : 'Responsable non désigné'}{i.echeance ? ` · échéance ${formatDate(i.echeance)}` : ''}</small>
              {i.duplicates > 0 && <span className="suivi-merged">{i.origins.length} détections regroupées en un seul élément</span>}
            </div>
            <div className="suivi-item-actions"><button className="secondary-button" onClick={() => open(i)}>Ouvrir <ArrowRight size={13} /></button></div>
          </li>)}</ul>}
        <div className="planning-board-footer"><span>{visible.length} élément(s) affiché(s) sur {items.length}</span><button className="text-button" onClick={shared.reload}><History size={13} /> Actualiser</button></div>
      </section>
      {RETIRED_SOURCES.length > 0 && <div className="detail-note"><AlertTriangle size={15} /> Les anciennes données « Suivi de production », « Bilans & Liasses fiscales » et « Documents & Pièces comptables » sont conservées dans Supabase mais ne génèrent plus d’alertes, faute d’écran pour les mettre à jour. Le suivi des bilans et des pièces se fait dans les passerelles « Suivi des dépôts de bilans » et « Contrôle qualité ».</div>}
    </>}

    {tab === 'dossiers' && <FollowPage embedded shared={sharedFor(FOLLOW_TABLE_NAMES)} focusClientId={focusClient} clients={clients} teamMembers={teamMembers} member={member} session={session} />}
    {tab === 'alertes' && <AlertsPage embedded shared={sharedFor(ALERT_TABLE_NAMES)} clients={clients} teamMembers={teamMembers} member={member} session={session} onNavigate={onNavigate} />}
    {tab === 'problemes' && <ProblematicsPanel clients={clients} teamMembers={teamMembers} member={member} session={session} />}
  </>;
}
