import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Banknote, Building2, CheckCircle2, ChevronDown, ChevronUp, Eye, FileWarning, Flame, History,
  Lock, Plus, ShieldAlert, Sparkles, Trash2, UserRound, X,
} from 'lucide-react';
import { supabase } from './supabase';
import { mapSharedMissionToCompta } from './missionsRepository';
import {
  FLAG_CATEGORIES, FLAG_SEVERITIES, FLAG_STATUSES, ACTION_STATUSES, PAYMENT_STATES, PIECE_STATES, OBLIGATION_STATES, RISK_BANDS,
  COMPLEXITY, COOPERATION, isOpenFlag, severityRank, flagState, planProgress, needsEscalation, transitionFlag, planFromPlaybook,
  invoiceBalance, invoiceState, clientOverview, detectSignals, rankClients,
} from './followLogic';
import { todayStr } from './missionsLogic';
import { PageHeading, Stat, Feedback, Empty, ClientSelect, MemberSelect, useNames, formatDate, formatDateTime, norm, newId, activeClients } from './missionsShared';
import './follow.css';

const TABLES = {
  flags: 'dossier_flags', actions: 'dossier_flag_actions', invoices: 'fee_invoices', profiles: 'dossier_client_profile',
  documents: 'mission_documents', missions: 'novacab_missions', timeEntries: 'mission_time_entries', closings: 'annual_closings', taxes: 'tax_declarations',
};
const REQUIRED = ['dossier_flags', 'dossier_flag_actions', 'fee_invoices', 'dossier_client_profile'];
const SEV_TONE = { critique: 'tone-red', elevee: 'tone-amber', vigilance: 'tone-blue', info: 'tone-grey' };
const eur = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Number(n) || 0);
const RESTRICTED_ROLES = ['admin', 'super_admin', 'expert', 'associe', 'associé', 'direction', 'directeur', 'referent_lcb', 'referent_lcb_ft', 'referent_lcbft', 'lcb_ft'];
const canSeeRestricted = member => [member?.role, ...(Array.isArray(member?.roles) ? member.roles : [])]
  .map(x => String(x || '').toLowerCase().replace(/[ -]+/g, '_')).some(r => RESTRICTED_ROLES.includes(r));

const Badge = ({ tone = 'grey', children }) => <span className={`mi-badge tone-${tone}`}>{children}</span>;
const SevBadge = ({ gravite }) => <span className={`mi-badge ${SEV_TONE[gravite] || 'tone-grey'}`}>{FLAG_SEVERITIES[gravite]?.label || gravite}</span>;

// ---------------------------------------------------------------------------
// Chargement : toutes les tables (portefeuille) ou celles d'un seul dossier (fiche client). RLS côté serveur.
// ---------------------------------------------------------------------------
export function useFollowData(clientId = null, enabled = true) {
  const [data, setData] = useState({});
  const [unavailable, setUnavailable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!enabled) return;
    if (!supabase) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    setError(''); // rechargement silencieux : l'écran reste affiché pendant l'actualisation
    const keys = Object.keys(TABLES);
    const results = await Promise.all(keys.map(k => {
      let q = supabase.from(TABLES[k]).select('*');
      if (clientId) q = q.eq('client_id', String(clientId));
      return q.limit(5000);
    }));
    const next = {}, missing = [];
    keys.forEach((k, i) => { if (results[i].error) { next[k] = []; missing.push(TABLES[k]); } else next[k] = results[i].data || []; });
    if (next.missions?.length) {
      const ids = next.missions.map(m => m.id);
      const [taskResult, eventResult] = await Promise.all([
        supabase.from('novacab_mission_tasks').select('*').in('mission_id', ids).is('archived_at', null),
        supabase.from('novacab_mission_events').select('*').in('mission_id', ids).is('archived_at', null),
      ]);
      next.missions = next.missions.map(m => mapSharedMissionToCompta(m, taskResult.data || [], eventResult.data || []));
      if (taskResult.error) missing.push('novacab_mission_tasks');
      if (eventResult.error) missing.push('novacab_mission_events');
    }
    setData(next); setUnavailable(missing); setLoading(false);
  }, [clientId, enabled]);
  useEffect(() => { load(); }, [load]);
  return { data, unavailable, loading, error, reload: load };
}

/** Regroupe les lignes par dossier. */
export function groupByClient(data) {
  const map = new Map();
  const slot = id => { const k = String(id); if (!map.has(k)) map.set(k, { flags: [], actions: [], invoices: [], documents: [], missions: [], timeEntries: [], closings: [], taxes: [], profile: null }); return map.get(k); };
  const push = (key, rows) => (rows || []).forEach(r => slot(r.client_id)[key].push(r));
  ['flags', 'actions', 'invoices', 'documents', 'missions', 'timeEntries', 'closings', 'taxes'].forEach(k => push(k, data[k]));
  (data.profiles || []).forEach(p => { slot(p.client_id).profile = p; });
  return map;
}

// ===========================================================================
// Page « Dossiers à suivre » (tout le portefeuille accessible)
// ===========================================================================
export default function FollowPage({ clients, teamMembers, member, session, shared = null, embedded = false, focusClientId = null }) {
  const today = todayStr();
  // `shared` : données déjà chargées par la page « Suivi des dossiers et alertes » (un seul chargement pour les deux vues).
  const own = useFollowData(null, !shared);
  const { data, unavailable, loading, error, reload } = shared || own;
  const { clientName, memberName } = useNames(clients, teamMembers);
  const [view, setView] = useState('dossiers');
  const [scope, setScope] = useState('follow');
  const [band, setBand] = useState('all');
  const [sev, setSev] = useState('all');
  const [cat, setCat] = useState('all');
  const [who, setWho] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(focusClientId ? String(focusClientId) : null);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { if (focusClientId) setSelected(String(focusClientId)); }, [focusClientId]);

  const grouped = useMemo(() => groupByClient(data), [data]);
  const active = useMemo(() => activeClients(clients), [clients]);
  const ranking = useMemo(() => rankClients(active.map(c => c.id), grouped, today), [active, grouped, today]);
  const proposalsTotal = useMemo(() => ranking.reduce((s, r) => s + r.proposals, 0), [ranking]);

  const needsFollow = r => r.overview.risk.band !== 'sain' || r.proposals > 0 || ['lent', 'impayes', 'risque'].includes(r.overview.fees.etat)
    || r.overview.pieces.etat === 'defaillant' || r.overview.company.etat === 'retard';
  const rows = useMemo(() => {
    const q = norm(query.trim());
    return ranking.filter(r => (scope === 'all' || needsFollow(r)) && (band === 'all' || r.overview.risk.band === band) && (!q || norm(clientName(r.client_id)).includes(q)));
  }, [ranking, scope, band, query, clientName]);

  const openFlags = useMemo(() => (data.flags || []).filter(isOpenFlag), [data.flags]);
  const actionsByFlag = useMemo(() => { const m = new Map(); (data.actions || []).forEach(a => (m.get(String(a.flag_id)) || m.set(String(a.flag_id), []).get(String(a.flag_id))).push(a)); return m; }, [data.actions]);
  const accessible = useMemo(() => new Set(clients.map(c => String(c.id))), [clients]);
  const visibleFlags = useMemo(() => {
    const q = norm(query.trim());
    return openFlags.filter(f => accessible.has(String(f.client_id)) && (sev === 'all' || f.gravite === sev) && (cat === 'all' || f.categorie === cat)
      && (who === 'all' || String(f.responsable_id) === (who === 'me' ? String(member?.id) : who))
      && (!q || norm([clientName(f.client_id), f.titre, f.description].join(' ')).includes(q)))
      .sort((a, b) => severityRank(a.gravite) - severityRank(b.gravite) || String(a.echeance || '9999').localeCompare(String(b.echeance || '9999')));
  }, [openFlags, accessible, sev, cat, who, query, member?.id, clientName]);

  const kpi = useMemo(() => ({
    critiques: ranking.filter(r => r.overview.risk.band === 'critique').length,
    graves: openFlags.filter(f => accessible.has(String(f.client_id)) && ['critique', 'elevee'].includes(f.gravite)).length,
    retards: openFlags.filter(f => accessible.has(String(f.client_id)) && flagState(f, today).state === 'late').length,
    echu: ranking.reduce((s, r) => s + r.overview.fees.echu, 0),
  }), [ranking, openFlags, accessible, today]);

  const selectedClient = selected ? clients.find(c => String(c.id) === String(selected)) : null;
  const onDone = msg => { setNotice(msg || ''); reload(); };

  return <>
    {(() => {
      const action = <button className="primary-button" onClick={() => setShowForm(v => !v)}><Plus size={15} /> Nouveau point à suivre</button>;
      return embedded
        ? <div className="suivi-subhead"><p>Repérez les dossiers sensibles : contrôles, LCB-FT, paiement des honoraires, pièces, obligations du client. Novacab propose des plans de régularisation ; ils sont réalisés en dehors de Novacab.</p>{action}</div>
        : <PageHeading eyebrow="PILOTAGE DES DOSSIERS" title="Dossiers à suivre"
          description="Repérez les dossiers sensibles : contrôles, LCB-FT, paiement des honoraires, pièces, obligations du client. Novacab propose des plans de régularisation ; ils sont réalisés en dehors de Novacab."
          action={action} />;
    })()}
    <Feedback error={error} notice={notice} />
    {unavailable.some(t => REQUIRED.includes(t)) && <div className="inline-error"><AlertTriangle size={16} />Tables manquantes : {unavailable.filter(t => REQUIRED.includes(t)).join(', ')}. Exécutez la migration « Dossiers à suivre » (20261125) dans Supabase.</div>}
    {unavailable.some(t => !REQUIRED.includes(t)) && <div className="detail-note"><History size={15} />Sources non disponibles (calculs partiels) : {unavailable.filter(t => !REQUIRED.includes(t)).join(', ')}.</div>}

    {showForm && <NewFlagForm clients={clients} teamMembers={teamMembers} member={member} session={session} today={today} onCancel={() => setShowForm(false)} onCreated={() => { setShowForm(false); onDone('Point à suivre créé.'); }} />}

    <section className="stats-grid planning-stats">
      <Stat icon={Flame} label="Dossiers critiques" value={kpi.critiques} detail="Niveau de risque « critique »" tone="red" onClick={() => { setView('dossiers'); setBand(band === 'critique' ? 'all' : 'critique'); }} active={band === 'critique'} />
      <Stat icon={ShieldAlert} label="Points élevés / critiques" value={kpi.graves} detail="Plan de régularisation requis" tone="amber" onClick={() => { setView('points'); setSev(sev === 'critique' ? 'all' : 'critique'); }} />
      <Stat icon={FileWarning} label="Échéances dépassées" value={kpi.retards} detail="Points ouverts en retard" tone="red" />
      <Stat icon={Banknote} label="Honoraires échus" value={eur(kpi.echu)} detail="Factures non réglées" tone="blue" />
      <Stat icon={Sparkles} label="Propositions" value={proposalsTotal} detail="Points détectés à valider" tone="blue" />
    </section>

    <section className="panel">
      <div className="panel-heading">
        <div><h3>{view === 'dossiers' ? 'Dossiers classés par sensibilité' : 'Points de vigilance ouverts'}</h3><p>{view === 'dossiers' ? 'Cliquez sur un dossier pour voir sa situation et ses plans de régularisation.' : 'Tous les points ouverts des dossiers que vous pouvez consulter.'}</p></div>
        <div className="mi-tabs">
          <button className={view === 'dossiers' ? 'selected' : ''} onClick={() => setView('dossiers')}>Par dossier</button>
          <button className={view === 'points' ? 'selected' : ''} onClick={() => setView('points')}>Par point</button>
        </div>
      </div>
      <div className="planning-filters">
        <input type="search" placeholder="Rechercher un client ou un point…" value={query} onChange={e => setQuery(e.target.value)} />
        {view === 'dossiers' ? <>
          <select value={scope} onChange={e => setScope(e.target.value)}><option value="follow">Dossiers à suivre</option><option value="all">Tous les dossiers</option></select>
          <select value={band} onChange={e => setBand(e.target.value)}><option value="all">Tous niveaux de risque</option>{Object.entries(RISK_BANDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        </> : <>
          <select value={sev} onChange={e => setSev(e.target.value)}><option value="all">Toutes gravités</option>{Object.entries(FLAG_SEVERITIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <select value={cat} onChange={e => setCat(e.target.value)}><option value="all">Toutes catégories</option>{Object.entries(FLAG_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <select value={who} onChange={e => setWho(e.target.value)}><option value="all">Tous responsables</option><option value="me">Mes points</option>{teamMembers.map(t => <option key={t.id} value={String(t.id)}>{t.nom}</option>)}</select>
        </>}
      </div>

      {loading ? <div className="attention-empty"><strong>Chargement…</strong></div>
        : view === 'dossiers'
          ? (rows.length === 0 ? <Empty icon={CheckCircle2} title="Aucun dossier à suivre" text="Aucun dossier ne correspond aux filtres, ou tout est en ordre." /> :
            <div className="table-wrap"><table className="mi-table">
              <thead><tr><th>Dossier</th><th>Risque</th><th>Honoraires</th><th>Pièces</th><th>Son entreprise</th><th>Points ouverts</th><th>À valider</th></tr></thead>
              <tbody>{rows.map(r => {
                const o = r.overview, pay = PAYMENT_STATES[o.fees.etat], pc = PIECE_STATES[o.pieces.etat], co = OBLIGATION_STATES[o.company.etat], rb = RISK_BANDS[o.risk.band];
                return <tr key={r.client_id} className="mi-row" onClick={() => setSelected(String(selected) === r.client_id ? null : r.client_id)}>
                  <td><strong>{clientName(r.client_id)}</strong></td>
                  <td><Badge tone={rb.tone}>{rb.label}</Badge></td>
                  <td><Badge tone={pay.tone}>{pay.label}</Badge>{o.fees.echu > 0 && <small className="mi-sub">{eur(o.fees.echu)} échus</small>}</td>
                  <td><Badge tone={pc.tone}>{pc.label}</Badge></td>
                  <td><Badge tone={co.tone}>{co.label}</Badge></td>
                  <td>{o.risk.open || '—'}</td>
                  <td>{r.proposals ? <Badge tone="blue">{r.proposals}</Badge> : '—'}</td>
                </tr>;
              })}</tbody></table></div>)
          : (visibleFlags.length === 0 ? <Empty icon={CheckCircle2} title="Aucun point ouvert" text="Aucun point de vigilance ne correspond aux filtres." /> :
            <div className="table-wrap"><table className="mi-table">
              <thead><tr><th>Gravité</th><th>Dossier</th><th>Point</th><th>Catégorie</th><th>Responsable</th><th>Échéance</th><th>Plan</th></tr></thead>
              <tbody>{visibleFlags.map(f => {
                const st = flagState(f, today), pp = planProgress(actionsByFlag.get(String(f.id)) || [], today);
                return <tr key={f.id} className="mi-row" onClick={() => { setSelected(String(f.client_id)); }}>
                  <td><SevBadge gravite={f.gravite} /></td>
                  <td><strong>{clientName(f.client_id)}</strong></td>
                  <td>{f.confidentialite === 'restreint' && <Lock size={12} />} {f.titre}<small className="mi-sub">{FLAG_STATUSES[f.statut]}</small></td>
                  <td>{FLAG_CATEGORIES[f.categorie]?.label}</td>
                  <td>{memberName(f.responsable_id)}</td>
                  <td>{f.echeance ? formatDate(f.echeance) : '—'}{st.state === 'late' && <small className="mi-late-text"> · {st.days} j de retard</small>}</td>
                  <td>{pp.total ? `${pp.done}/${pp.total}${pp.late ? ` · ${pp.late} en retard` : ''}` : needsEscalation(f, [], today) ? <span className="mi-late-text">Aucun plan</span> : '—'}</td>
                </tr>;
              })}</tbody></table></div>)}
    </section>

    {selectedClient && <ClientFollowPanel key={selectedClient.id} client={selectedClient} clients={clients} teamMembers={teamMembers} member={member} session={session}
      slice={grouped.get(String(selectedClient.id)) || {}} onChanged={onDone} onClose={() => setSelected(null)} />}
  </>;
}

// ===========================================================================
// Onglet « À suivre » de la fiche client (charge uniquement ce dossier)
// ===========================================================================
export function ClientFollowTab({ client, clients, teamMembers, member, session }) {
  const { data, unavailable, loading, error, reload } = useFollowData(client.id);
  const slice = useMemo(() => groupByClient(data).get(String(client.id)) || {}, [data, client.id]);
  if (loading) return <section className="panel client-detail-panel"><div className="attention-empty"><strong>Chargement…</strong></div></section>;
  return <>
    <Feedback error={error} />
    {unavailable.some(t => REQUIRED.includes(t)) && <div className="inline-error"><AlertTriangle size={16} />Tables manquantes : exécutez la migration « Dossiers à suivre » (20261125).</div>}
    <ClientFollowPanel client={client} clients={clients || [client]} teamMembers={teamMembers} member={member} session={session} slice={slice} onChanged={() => reload()} />
  </>;
}

// ===========================================================================
// Panneau d'un dossier : synthèse, points, propositions, honoraires, profil
// ===========================================================================
export function ClientFollowPanel({ client, clients, teamMembers, member, session, slice, onChanged, onClose }) {
  const today = todayStr();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [ignored, setIgnored] = useState(() => new Set());
  const [showClosed, setShowClosed] = useState(false);
  const { memberName } = useNames(clients, teamMembers);
  const restricted = canSeeRestricted(member);
  const actor = member?.nom || session?.user?.email || null;

  const flags = slice.flags || [];
  const actionsByFlag = useMemo(() => { const m = new Map(); (slice.actions || []).forEach(a => (m.get(String(a.flag_id)) || m.set(String(a.flag_id), []).get(String(a.flag_id))).push(a)); return m; }, [slice.actions]);
  const overview = useMemo(() => clientOverview({ ...slice, flags, actions: slice.actions || [] }, today), [slice, flags, today]);
  const proposals = useMemo(() => detectSignals({ ...slice, flags, overview }, today).filter(p => !ignored.has(p.source_key)), [slice, flags, overview, today, ignored]);
  const open = flags.filter(isOpenFlag).sort((a, b) => severityRank(a.gravite) - severityRank(b.gravite));
  const closed = flags.filter(f => !isOpenFlag(f));
  const base = { portefeuille_id: member?.portefeuille_id || client.portefeuille_id || null, client_id: String(client.id) };

  const run = async (fn, message) => {
    setError(''); setNotice('');
    try { await fn(); if (message) setNotice(message); await onChanged?.(); } catch (e) { setError(e.message || 'Opération impossible.'); }
  };
  const logAccess = (flag, action) => { if (flag.confidentialite === 'restreint') supabase.from('dossier_flag_access_log').insert({ portefeuille_id: flag.portefeuille_id, client_id: flag.client_id, flag_id: flag.id, action }).then(() => {}, () => {}); };

  const openProposal = (p, withPlan) => run(async () => {
    const flag = { id: newId(), ...base, categorie: p.categorie, gravite: p.gravite, titre: p.titre, description: p.description, origine: 'auto', source_key: p.source_key,
      confidentialite: FLAG_CATEGORIES[p.categorie]?.restreint ? 'restreint' : 'equipe', responsable_id: member?.id ? String(member.id) : null,
      echeance: ['elevee', 'critique'].includes(p.gravite) ? planFromPlaybook(p.categorie, today).at(-1).echeance : null,
      historique: [{ date: today, at: new Date().toISOString(), by: actor, label: 'Point détecté par Novacab et ouvert', comment: '' }], created_by: session.user.id };
    const { error: e } = await supabase.from('dossier_flags').insert(flag);
    if (e) throw e;
    if (withPlan) await insertPlan(flag, planFromPlaybook(p.categorie, today, flag.responsable_id));
    logAccess(flag, 'creation');
  }, 'Point ouvert.');

  async function insertPlan(flag, steps) {
    if (!steps.length) return;
    const rows = steps.map(s => ({ id: newId(), flag_id: flag.id, portefeuille_id: flag.portefeuille_id, client_id: flag.client_id, ordre: s.ordre, libelle: s.libelle, echeance: s.echeance, responsable_id: s.responsable_id || null, statut: 'a_faire', created_by: session.user.id }));
    const { error: e } = await supabase.from('dossier_flag_actions').insert(rows);
    if (e) throw e;
  }

  const ov = overview, pay = PAYMENT_STATES[ov.fees.etat], pc = PIECE_STATES[ov.pieces.etat], rb = RISK_BANDS[ov.risk.band], co = OBLIGATION_STATES[ov.company.etat];

  return <section className="panel client-detail-panel fw-panel">
    <div className="panel-heading">
      <div><h3>{client.nom} — situation du dossier</h3><p>Synthèse, points de vigilance et plans de régularisation.</p></div>
      <Badge tone={rb.tone}>Risque : {rb.label}</Badge>
      <button className="secondary-button" onClick={() => setShowForm(v => !v)}><Plus size={14} /> Point à suivre</button>
      {onClose && <button className="icon-button" onClick={onClose} title="Fermer"><X size={16} /></button>}
    </div>
    <Feedback error={error} notice={notice} />
    {ov.risk.reasons.length > 0 && <div className="detail-note"><ShieldAlert size={15} />{ov.risk.reasons.join(' · ')}</div>}

    {/* Synthèse : trois regards sur le dossier */}
    <div className="fw-grid">
      <article className="fw-card">
        <header><Building2 size={15} /><h4>Envers son entreprise</h4><Badge tone={co.tone}>{co.label}</Badge></header>
        <ul className="fw-kv">{ov.company.items.map(i => <li key={i.id}><span>{i.label}</span><strong><Badge tone={OBLIGATION_STATES[i.state].tone}>{OBLIGATION_STATES[i.state].label}</Badge></strong><small>{i.detail}</small></li>)}</ul>
      </article>
      <article className="fw-card">
        <header><Banknote size={15} /><h4>Envers le cabinet</h4></header>
        <ul className="fw-kv">
          <li><span>Honoraires</span><strong><Badge tone={pay.tone}>{pay.label}</Badge></strong><small>{ov.fees.total ? `Encours ${eur(ov.fees.encours)} · échu ${eur(ov.fees.echu)}${ov.fees.maxLate ? ` · retard max ${ov.fees.maxLate} j` : ''}${ov.fees.avgDelay !== null ? ` · règle en moyenne à ${ov.fees.avgDelay >= 0 ? '+' : ''}${ov.fees.avgDelay} j` : ''}` : 'Ajoutez les factures d’honoraires pour suivre le paiement.'}</small></li>
          <li><span>Pièces</span><strong><Badge tone={pc.tone}>{pc.label}</Badge></strong><small>{ov.pieces.total ? `${ov.pieces.missing} manquante(s)${ov.pieces.maxLate ? ` (retard max ${ov.pieces.maxLate} j)` : ''}${ov.pieces.relances ? ` · ${ov.pieces.relances} relance(s)` : ''}${ov.pieces.refused ? ` · ${ov.pieces.refused} non conforme(s)` : ''}${ov.pieces.onTimePct !== null ? ` · ${ov.pieces.onTimePct} % reçues à temps` : ''}` : 'Aucune pièce suivie dans « Documents ».'}</small></li>
          <li><span>Réactivité</span><strong>{ov.cooperation.level ? <Badge tone={{ reactif: 'green', a_relancer: 'amber', difficile: 'red' }[ov.cooperation.level]}>{COOPERATION[ov.cooperation.level]}</Badge> : <Badge>Non évaluée</Badge>}</strong><small>{ov.cooperation.reasons.join(' · ') || (ov.cooperation.manual ? 'Appréciation du cabinet.' : '')}</small></li>
        </ul>
      </article>
      <ProfileCard overview={ov} slice={slice} base={base} session={session} run={run} />
    </div>

    {showForm && <NewFlagForm fixedClient={client} clients={clients} teamMembers={teamMembers} member={member} session={session} today={today}
      onCancel={() => setShowForm(false)} onCreated={() => { setShowForm(false); setNotice('Point à suivre créé.'); onChanged?.(); }} />}

    {proposals.length > 0 && <div className="fw-block">
      <h4><Sparkles size={15} /> Points détectés par Novacab — à valider</h4>
      <p className="detail-note"><History size={14} />Ces propositions sont calculées à partir des données déjà saisies. Elles ne deviennent des points suivis qu’après votre validation.</p>
      <ul className="fw-list">{proposals.map(p => <li key={p.source_key} className="fw-item">
        <div><SevBadge gravite={p.gravite} /> <strong>{p.titre}</strong><small className="mi-sub">{FLAG_CATEGORIES[p.categorie]?.label} · {p.description}</small></div>
        <div className="mi-row-actions">
          <button className="primary-button" onClick={() => openProposal(p, true)}>Ouvrir avec le plan type</button>
          <button className="secondary-button" onClick={() => openProposal(p, false)}>Ouvrir sans plan</button>
          <button className="text-button" onClick={() => setIgnored(s => new Set(s).add(p.source_key))}>Ignorer</button>
        </div>
      </li>)}</ul>
    </div>}

    <div className="fw-block">
      <h4><ShieldAlert size={15} /> Points de vigilance ouverts ({open.length})</h4>
      {open.length === 0 ? <Empty icon={CheckCircle2} title="Aucun point ouvert" text="Aucun point de vigilance n’est ouvert sur ce dossier." />
        : <ul className="fw-list">{open.map(f => <FlagCard key={f.id} flag={f} actions={(actionsByFlag.get(String(f.id)) || []).sort((a, b) => a.ordre - b.ordre)} teamMembers={teamMembers} memberName={memberName} member={member} session={session} actor={actor} today={today} run={run} insertPlan={insertPlan} logAccess={logAccess} base={base} />)}</ul>}
      {closed.length > 0 && <button className="text-button" onClick={() => setShowClosed(v => !v)}>{showClosed ? <ChevronUp size={13} /> : <ChevronDown size={13} />} {closed.length} point(s) régularisé(s) ou clos</button>}
      {showClosed && <ul className="fw-list">{closed.map(f => <FlagCard key={f.id} flag={f} actions={(actionsByFlag.get(String(f.id)) || []).sort((a, b) => a.ordre - b.ordre)} teamMembers={teamMembers} memberName={memberName} member={member} session={session} actor={actor} today={today} run={run} insertPlan={insertPlan} logAccess={logAccess} base={base} />)}</ul>}
    </div>

    <FeesBlock invoices={slice.invoices || []} base={base} session={session} today={today} run={run} />
  </section>;
}

// ---------------------------------------------------------------------------
// Profil (complexité et coopération : calcul automatique, ajustable)
// ---------------------------------------------------------------------------
function ProfileCard({ overview, slice, base, session, run }) {
  const p = slice.profile;
  const [notes, setNotes] = useState(p?.notes || '');
  const save = patch => run(async () => {
    const row = { ...base, complexite: p?.complexite ?? null, cooperation: p?.cooperation ?? null, notes: p?.notes ?? null, ...patch, updated_by: session.user.id };
    const { error } = await supabase.from('dossier_client_profile').upsert(row, { onConflict: 'client_id' });
    if (error) throw error;
  }, 'Profil enregistré.');
  const cx = overview.complexity;
  return <article className="fw-card">
    <header><UserRound size={15} /><h4>Profil du client</h4></header>
    <ul className="fw-kv">
      <li><span>Complexité</span>
        <strong><select value={p?.complexite || ''} onChange={e => save({ complexite: e.target.value || null })}><option value="">Auto : {COMPLEXITY[cx.auto]}</option>{Object.entries(COMPLEXITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></strong>
        <small>{cx.reasons.join(' · ') || 'Aucun signal de complexité.'}</small></li>
      <li><span>Coopération</span>
        <strong><select value={p?.cooperation || ''} onChange={e => save({ cooperation: e.target.value || null })}><option value="">Auto{overview.cooperation.auto ? ` : ${COOPERATION[overview.cooperation.auto]}` : ''}</option>{Object.entries(COOPERATION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></strong></li>
      <li className="fw-notes"><span>Notes du cabinet</span>
        <textarea rows="2" value={notes} onChange={e => setNotes(e.target.value)} onBlur={() => notes !== (p?.notes || '') && save({ notes: notes.trim() || null })} placeholder="Interlocuteur, habitudes, précautions…" /></li>
    </ul>
  </article>;
}

// ---------------------------------------------------------------------------
// Un point de vigilance : détail, plan, historique, actions
// ---------------------------------------------------------------------------
function FlagCard({ flag, actions, teamMembers, memberName, member, session, actor, today, run, insertPlan, logAccess, base }) {
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(null); // { kind, text, gravite, date }
  const [step, setStep] = useState({ libelle: '', echeance: '', responsable_id: '' });
  const open = isOpenFlag(flag);
  const st = flagState(flag, today), pp = planProgress(actions, today), escal = needsEscalation(flag, actions, today);
  const toggle = () => { if (!expanded) logAccess(flag, 'consultation'); setExpanded(v => !v); };

  const update = (patch, msg) => run(async () => {
    const { error } = await supabase.from('dossier_flags').update(patch).eq('id', flag.id);
    if (error) throw error;
    setPending(null);
  }, msg);

  const apply = (kind, input = {}) => {
    const r = transitionFlag(flag, kind, input, { actions, today, by: actor });
    if (!r.ok) return run(async () => { throw new Error(r.error); });
    logAccess(flag, 'modification');
    return update(r.patch, 'Point mis à jour.');
  };

  const addStep = e => {
    e.preventDefault();
    if (!step.libelle.trim()) return run(async () => { throw new Error('Décrivez l’étape.'); });
    run(async () => {
      const { error } = await supabase.from('dossier_flag_actions').insert({ id: newId(), flag_id: flag.id, portefeuille_id: flag.portefeuille_id, client_id: flag.client_id, ordre: actions.length + 1, libelle: step.libelle.trim(), echeance: step.echeance || null, responsable_id: step.responsable_id || flag.responsable_id || null, created_by: session.user.id });
      if (error) throw error;
      setStep({ libelle: '', echeance: '', responsable_id: '' });
    });
  };
  const setActionStatus = (a, statut) => run(async () => {
    const { error } = await supabase.from('dossier_flag_actions').update({ statut, date_fait: statut === 'fait' ? today : null }).eq('id', a.id);
    if (error) throw error;
  });
  const removeStep = a => run(async () => { const { error } = await supabase.from('dossier_flag_actions').delete().eq('id', a.id); if (error) throw error; });
  const proposePlan = () => run(() => insertPlan(flag, planFromPlaybook(flag.categorie, today, flag.responsable_id)), 'Plan type ajouté : adaptez-le au dossier.');
  const deleteFlag = () => { if (!window.confirm('Supprimer définitivement ce point et son plan ?')) return; logAccess(flag, 'suppression'); run(async () => { const { error } = await supabase.from('dossier_flags').delete().eq('id', flag.id); if (error) throw error; }, 'Point supprimé.'); };

  const form = pending && <div className="mi-resolve">
    {pending.kind === 'regravity' && <select value={pending.gravite || ''} onChange={e => setPending(p => ({ ...p, gravite: e.target.value }))}><option value="">Nouvelle gravité</option>{Object.entries(FLAG_SEVERITIES).filter(([k]) => k !== flag.gravite).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
    {pending.kind === 'regularize' && <input type="date" max={today} value={pending.date || ''} onChange={e => setPending(p => ({ ...p, date: e.target.value }))} title="Date de régularisation" />}
    <input autoFocus placeholder={{ regularize: 'Comment la situation a-t-elle été régularisée ?', watch: 'Pourquoi la surveiller ?', reopen: 'Pourquoi rouvrir ?', regravity: 'Motif du changement', close: 'Commentaire (facultatif)' }[pending.kind]}
      value={pending.text} onChange={e => setPending(p => ({ ...p, text: e.target.value }))} />
    <button className="primary-button" onClick={() => apply(pending.kind, pending.kind === 'regularize' ? { resolution: pending.text, date: pending.date } : pending.kind === 'regravity' ? { gravite: pending.gravite, comment: pending.text } : { comment: pending.text })}>Valider</button>
    <button className="text-button" onClick={() => setPending(null)}>Annuler</button>
  </div>;

  return <li className={`fw-item fw-flag ${open ? '' : 'fw-closed'}`}>
    <div className="fw-flag-top" onClick={toggle}>
      <div>
        <SevBadge gravite={flag.gravite} /> {flag.confidentialite === 'restreint' && <span className="mi-badge tone-grey" title="Visible des seuls profils habilités"><Lock size={11} /> Restreint</span>} <strong>{flag.titre}</strong>
        <small className="mi-sub">{FLAG_CATEGORIES[flag.categorie]?.label} · {FLAG_STATUSES[flag.statut]} · {memberName(flag.responsable_id)}{flag.echeance ? ` · échéance ${formatDate(flag.echeance)}` : ''}{flag.origine === 'auto' ? ' · détecté automatiquement' : ''}</small>
        {st.state === 'late' && <small className="mi-late-text">Échéance dépassée de {st.days} jour(s)</small>}
        {escal && <small className="mi-late-text">Escalade : aucun plan de régularisation — informer l’associé</small>}
      </div>
      <div className="fw-flag-side">{pp.total > 0 && <span className="mi-sub">Plan {pp.done}/{pp.total}{pp.late ? ` · ${pp.late} en retard` : ''}</span>}{expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</div>
    </div>
    {expanded && <div className="fw-flag-body">
      {flag.description && <p>{flag.description}</p>}
      {flag.resolution && <p className="detail-note"><CheckCircle2 size={14} />Régularisé le {formatDate(flag.date_regularisation)} : {flag.resolution}</p>}

      <h5>Plan de régularisation</h5>
      {actions.length === 0 ? <p className="mi-sub">Aucune étape. {open && <button className="text-button" onClick={proposePlan}>Proposer le plan type « {FLAG_CATEGORIES[flag.categorie]?.label} »</button>}</p>
        : <ul className="fw-steps">{actions.map(a => <li key={a.id} className={`fw-step st-${a.statut}`}>
          <select value={a.statut} onChange={e => setActionStatus(a, e.target.value)} disabled={!open}>{Object.entries(ACTION_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <span className="fw-step-label">{a.libelle}<small className="mi-sub">{memberName(a.responsable_id)}{a.echeance ? ` · ${formatDate(a.echeance)}` : ''}{a.statut !== 'fait' && a.statut !== 'abandonne' && a.echeance && a.echeance < today ? ' · en retard' : ''}</small></span>
          {open && <button className="icon-button" title="Supprimer l’étape" onClick={() => removeStep(a)}><Trash2 size={13} /></button>}
        </li>)}</ul>}
      {open && <form className="fw-addstep" onSubmit={addStep}>
        <input placeholder="Ajouter une étape…" value={step.libelle} onChange={e => setStep(s => ({ ...s, libelle: e.target.value }))} />
        <input type="date" value={step.echeance} onChange={e => setStep(s => ({ ...s, echeance: e.target.value }))} />
        <button className="secondary-button" type="submit"><Plus size={13} /> Ajouter</button>
      </form>}

      <div className="mi-row-actions fw-actions">
        {open && flag.statut !== 'plan_en_cours' && <button className="secondary-button" onClick={() => apply('start_plan')}>Lancer le plan</button>}
        {open && flag.statut !== 'surveille' && <button className="secondary-button" onClick={() => setPending({ kind: 'watch', text: '' })}><Eye size={13} /> Surveiller</button>}
        {open && <button className="primary-button" onClick={() => setPending({ kind: 'regularize', text: '', date: today })}>Régulariser</button>}
        {open && <button className="text-button" onClick={() => setPending({ kind: 'regravity', text: '', gravite: '' })}>Changer la gravité</button>}
        {flag.statut === 'regularise' && <button className="secondary-button" onClick={() => setPending({ kind: 'close', text: '' })}>Clore</button>}
        {!open && <button className="text-button" onClick={() => setPending({ kind: 'reopen', text: '' })}>Rouvrir</button>}
        <button className="text-button" onClick={deleteFlag}><Trash2 size={13} /> Supprimer</button>
      </div>
      {form}

      {(flag.historique || []).length > 0 && <details className="mi-history"><summary><History size={13} /> Historique ({flag.historique.length})</summary>
        <ul>{[...flag.historique].reverse().map((h, i) => <li key={i}><strong>{h.label}</strong> <span className="mi-sub">{formatDateTime(h.at) || formatDate(h.date)}{h.by ? ` · ${h.by}` : ''}</span>{h.comment && <div>{h.comment}</div>}</li>)}</ul>
      </details>}
    </div>}
  </li>;
}

// ---------------------------------------------------------------------------
// Honoraires : factures, règlements, relances
// ---------------------------------------------------------------------------
function FeesBlock({ invoices, base, session, today, run }) {
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ reference: '', libelle: '', date_emission: today, date_echeance: '', montant_ttc: '' });
  const [pay, setPay] = useState(null); // { id, montant }
  const sorted = [...invoices].sort((a, b) => String(b.date_emission).localeCompare(String(a.date_emission)));
  const STATE_LABEL = { soldee: ['Réglée', 'green'], a_echoir: ['À échoir', 'grey'], echue: ['Échue', 'red'], litige: ['Litige', 'red'], irrecouvrable: ['Irrécouvrable', 'red'], annulee: ['Annulée', 'grey'] };

  const add = e => {
    e.preventDefault();
    const amount = Number(String(f.montant_ttc).replace(',', '.'));
    if (!f.reference.trim() || !f.date_echeance || !(amount >= 0) || f.montant_ttc === '') return run(async () => { throw new Error('Référence, échéance et montant sont obligatoires.'); });
    if (f.date_echeance < f.date_emission) return run(async () => { throw new Error('L’échéance ne peut pas précéder l’émission.'); });
    run(async () => {
      const { error } = await supabase.from('fee_invoices').insert({ id: newId(), ...base, reference: f.reference.trim(), libelle: f.libelle.trim() || null, date_emission: f.date_emission, date_echeance: f.date_echeance, montant_ttc: amount, created_by: session.user.id });
      if (error) throw error;
      setF({ reference: '', libelle: '', date_emission: today, date_echeance: '', montant_ttc: '' }); setAdding(false);
    }, 'Facture ajoutée.');
  };
  const patch = (i, p, msg) => run(async () => { const { error } = await supabase.from('fee_invoices').update(p).eq('id', i.id); if (error) throw error; }, msg);
  const registerPayment = i => {
    const amount = Number(String(pay.montant).replace(',', '.'));
    if (!(amount > 0)) return run(async () => { throw new Error('Saisissez un montant supérieur à zéro.'); });
    if (amount > invoiceBalance(i) + 0.001) return run(async () => { throw new Error('Le règlement dépasse le solde de la facture.'); });
    patch(i, { montant_regle: Math.round(((Number(i.montant_regle) || 0) + amount) * 100) / 100, date_dernier_reglement: today }, 'Règlement enregistré.'); setPay(null);
  };
  const remove = i => { if (window.confirm(`Supprimer la facture ${i.reference} ?`)) run(async () => { const { error } = await supabase.from('fee_invoices').delete().eq('id', i.id); if (error) throw error; }, 'Facture supprimée.'); };

  return <div className="fw-block">
    <h4><Banknote size={15} /> Honoraires du cabinet</h4>
    <p className="detail-note"><History size={14} />Saisie manuelle : Novacab suit le règlement, il ne facture pas. Les factures proviennent de votre outil de facturation.</p>
    {sorted.length === 0 ? <p className="mi-sub">Aucune facture suivie.</p> : <div className="table-wrap"><table className="mi-table">
      <thead><tr><th>Facture</th><th>Échéance</th><th>Montant</th><th>Solde</th><th>État</th><th>Relances</th><th /></tr></thead>
      <tbody>{sorted.map(i => {
        const s = invoiceState(i, today), [label, tone] = STATE_LABEL[s.state] || [s.state, 'grey'];
        return <React.Fragment key={i.id}><tr>
          <td><strong>{i.reference}</strong><small className="mi-sub">{i.libelle || formatDate(i.date_emission)}</small></td>
          <td>{formatDate(i.date_echeance)}{s.state === 'echue' && <small className="mi-late-text"> · {s.days} j</small>}</td>
          <td>{eur(i.montant_ttc)}</td><td>{eur(invoiceBalance(i))}</td>
          <td><Badge tone={tone}>{label}</Badge></td>
          <td>{i.nb_relances || 0}{i.derniere_relance ? <small className="mi-sub">{formatDate(i.derniere_relance)}</small> : null}</td>
          <td className="mi-row-actions">
            {invoiceBalance(i) > 0 && !['irrecouvrable', 'annulee'].includes(i.statut) && <>
              <button className="text-button" onClick={() => setPay({ id: i.id, montant: String(invoiceBalance(i)) })}>Règlement</button>
              <button className="text-button" onClick={() => patch(i, { nb_relances: (i.nb_relances || 0) + 1, derniere_relance: today }, 'Relance enregistrée.')}>Relancé</button>
              <select value={i.statut} onChange={e => patch(i, { statut: e.target.value }, 'Statut mis à jour.')}><option value="emise">Normale</option><option value="litige">En litige</option><option value="irrecouvrable">Irrécouvrable</option></select>
            </>}
            <button className="icon-button" title="Supprimer" onClick={() => remove(i)}><Trash2 size={13} /></button>
          </td></tr>
          {pay?.id === i.id && <tr><td colSpan="7"><div className="mi-resolve"><input type="text" inputMode="decimal" value={pay.montant} onChange={e => setPay({ ...pay, montant: e.target.value })} /><button className="primary-button" onClick={() => registerPayment(i)}>Enregistrer le règlement</button><button className="text-button" onClick={() => setPay(null)}>Annuler</button></div></td></tr>}
        </React.Fragment>;
      })}</tbody></table></div>}
    {adding ? <form className="fw-addinvoice" onSubmit={add}>
      <input placeholder="Référence *" value={f.reference} onChange={e => setF({ ...f, reference: e.target.value })} />
      <input placeholder="Libellé" value={f.libelle} onChange={e => setF({ ...f, libelle: e.target.value })} />
      <label>Émission<input type="date" value={f.date_emission} onChange={e => setF({ ...f, date_emission: e.target.value })} /></label>
      <label>Échéance *<input type="date" value={f.date_echeance} onChange={e => setF({ ...f, date_echeance: e.target.value })} /></label>
      <input placeholder="Montant TTC *" inputMode="decimal" value={f.montant_ttc} onChange={e => setF({ ...f, montant_ttc: e.target.value })} />
      <button className="primary-button" type="submit">Ajouter</button><button type="button" className="text-button" onClick={() => setAdding(false)}>Annuler</button>
    </form> : <button className="secondary-button" onClick={() => setAdding(true)}><Plus size={13} /> Ajouter une facture</button>}
  </div>;
}

// ---------------------------------------------------------------------------
// Création d'un point
// ---------------------------------------------------------------------------
function NewFlagForm({ clients, fixedClient = null, teamMembers, member, session, today, onCancel, onCreated }) {
  const restrictedOk = canSeeRestricted(member);
  const [f, setF] = useState({ client_id: fixedClient ? String(fixedClient.id) : '', categorie: 'controle_fiscal', gravite: 'vigilance', titre: '', description: '', responsable_id: member?.id ? String(member.id) : '', echeance: '', restreint: false, plan: true });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = p => setF(prev => ({ ...prev, ...p }));
  const lcb = Boolean(FLAG_CATEGORIES[f.categorie]?.restreint);
  const needsPlan = ['elevee', 'critique'].includes(f.gravite);

  async function submit(e) {
    e.preventDefault();
    if (!f.client_id) return setError('Sélectionnez le dossier concerné.');
    if (!f.titre.trim()) return setError('Donnez un titre au point.');
    if (lcb && !restrictedOk) return setError('Les points LCB-FT sont réservés aux associés, à la direction et au référent LCB-FT.');
    if (needsPlan && !f.echeance) return setError('Une échéance de régularisation est obligatoire pour une gravité élevée ou critique.');
    if (f.echeance && f.echeance < today) return setError('L’échéance ne peut pas être dans le passé.');
    setSaving(true); setError('');
    const client = clients.find(c => String(c.id) === String(f.client_id)) || fixedClient;
    const flag = { id: newId(), portefeuille_id: member?.portefeuille_id || client?.portefeuille_id || null, client_id: String(f.client_id), categorie: f.categorie, gravite: f.gravite, titre: f.titre.trim(),
      description: f.description.trim() || null, confidentialite: lcb || (f.restreint && restrictedOk) ? 'restreint' : 'equipe', responsable_id: f.responsable_id || null, echeance: f.echeance || null,
      historique: [{ date: today, at: new Date().toISOString(), by: member?.nom || null, label: 'Point créé', comment: '' }], created_by: session.user.id };
    const { error: err } = await supabase.from('dossier_flags').insert(flag);
    if (err) { setSaving(false); return setError(`Enregistrement impossible : ${err.message}`); }
    if (f.plan || needsPlan) {
      const steps = planFromPlaybook(f.categorie, today, flag.responsable_id).map(s => ({ id: newId(), flag_id: flag.id, portefeuille_id: flag.portefeuille_id, client_id: flag.client_id, ordre: s.ordre, libelle: s.libelle, echeance: s.echeance, responsable_id: s.responsable_id, created_by: session.user.id }));
      const { error: e2 } = await supabase.from('dossier_flag_actions').insert(steps);
      if (e2) { setSaving(false); return setError(`Point créé, mais le plan type n’a pas pu être ajouté : ${e2.message}`); }
    }
    setSaving(false); onCreated();
  }

  return <form className="panel planning-form" onSubmit={submit}>
    <div className="panel-heading"><div><h3>Nouveau point à suivre</h3><p>Signalez un contrôle, une anomalie ou une difficulté sur un dossier.</p></div><button type="button" className="icon-button" onClick={onCancel}><X size={16} /></button></div>
    <Feedback error={error} />
    <div className="planning-form-grid">
      {!fixedClient && <ClientSelect className="planning-span-2" clients={clients} value={f.client_id} onChange={v => set({ client_id: v })} />}
      <label>Catégorie<select value={f.categorie} onChange={e => set({ categorie: e.target.value })}>{Object.entries(FLAG_CATEGORIES).map(([k, v]) => <option key={k} value={k} disabled={v.restreint && !restrictedOk}>{v.label}{v.restreint && !restrictedOk ? ' (réservé)' : ''}</option>)}</select></label>
      <label>Gravité<select value={f.gravite} onChange={e => set({ gravite: e.target.value })}>{Object.entries(FLAG_SEVERITIES).map(([k, v]) => <option key={k} value={k}>{v.label} — {v.help}</option>)}</select></label>
      <label className="planning-span-2">Titre<input required value={f.titre} onChange={e => set({ titre: e.target.value })} placeholder="Ex. Avis de vérification de comptabilité reçu" /></label>
      <MemberSelect teamMembers={teamMembers} label="Responsable" value={f.responsable_id} onChange={v => set({ responsable_id: v })} />
      <label>Échéance de régularisation{needsPlan ? ' *' : ''}<input type="date" min={today} value={f.echeance} onChange={e => set({ echeance: e.target.value })} /></label>
      <label className="planning-span-2">Description<textarea rows="3" value={f.description} onChange={e => set({ description: e.target.value })} placeholder="Faits constatés, contexte, impact…" /></label>
      <label className="fw-check planning-span-2"><input type="checkbox" checked={f.plan || needsPlan} disabled={needsPlan} onChange={e => set({ plan: e.target.checked })} /> Ajouter le plan de régularisation type (à adapter ensuite){needsPlan ? ' — obligatoire à ce niveau' : ''}</label>
      {restrictedOk && <label className="fw-check planning-span-2"><input type="checkbox" checked={lcb || f.restreint} disabled={lcb} onChange={e => set({ restreint: e.target.checked })} /> <Lock size={12} /> Point restreint : visible des seuls associés, direction, experts et référent LCB-FT{lcb ? ' (obligatoire en LCB-FT)' : ''}</label>}
    </div>
    {lcb && <div className="detail-note"><ShieldAlert size={15} />LCB-FT : ne consignez ici que le statut de vigilance. Le contenu d’une éventuelle déclaration de soupçon ne doit pas figurer dans Novacab, et le client ne doit pas en être informé.</div>}
    <div className="edit-action-buttons"><button type="button" className="secondary-button" onClick={onCancel}>Annuler</button><button className="primary-button" disabled={saving}>{saving ? 'Enregistrement…' : 'Créer le point'}</button></div>
  </form>;
}
