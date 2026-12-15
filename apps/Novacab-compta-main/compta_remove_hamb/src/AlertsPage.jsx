import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Bell, BellRing, CheckCircle2, History, Plus, Save, ShieldAlert, ShieldCheck, X, Flame } from 'lucide-react';
import { supabase } from './supabase';
import { mapSharedMissionToCompta } from './missionsRepository';
import { ANOMALY_TYPES, ANOMALY_STATUSES, SEVERITIES, buildAlerts, todayStr } from './missionsLogic';
import { PageHeading, Stat, Feedback, Empty, ClientSelect, MemberSelect, useNames, norm, newId } from './missionsShared';

const SOURCES = { mission: 'Missions', document: 'Pièces (historique)', anomalie: 'Anomalies déclarées', bilan: 'Bilans (historique)', production: 'Production (historique)', revision: 'Révision comptable' };
const SOURCE_TABLES = {
  missions: 'novacab_missions', documents: 'mission_documents', anomalies: 'mission_anomalies', closings: 'annual_closings', productions: 'production_periods',
};
const LEVEL_TONE = { critique: 'tone-red', important: 'tone-amber', info: 'tone-blue' };

export default function AlertsPage({ clients, teamMembers, member, session, onNavigate, shared = null, embedded = false }) {
  const today = todayStr();
  const [ownData, setData] = useState({ missions: [], documents: [], anomalies: [], closings: [], productions: [] });
  const [ownUnavailable, setUnavailable] = useState([]);
  const [ownLoading, setLoading] = useState(!shared);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [level, setLevel] = useState('all');
  const [source, setSource] = useState('all');
  const [who, setWho] = useState('all');
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [resolving, setResolving] = useState(null); // { id, text }
  const { clientName, memberName } = useNames(clients, teamMembers);

  const load = useCallback(async () => {
    if (shared) { shared.reload?.(); return; }
    if (!supabase) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    setLoading(true); setError('');
    const keys = Object.keys(SOURCE_TABLES);
    const results = await Promise.all(keys.map(k => supabase.from(SOURCE_TABLES[k]).select('*').limit(5000)));
    const next = {}, missing = [];
    keys.forEach((k, i) => { if (results[i].error) { next[k] = []; missing.push(SOURCE_TABLES[k]); } else next[k] = results[i].data || []; });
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
  }, [shared]);
  useEffect(() => { if (!shared) load(); }, [load, shared]);
  const data = useMemo(() => shared ? { missions: shared.data.missions || [], documents: shared.data.documents || [], anomalies: shared.data.anomalies || [], closings: shared.data.closings || [], productions: shared.data.productions || [] } : ownData, [shared, ownData]);
  const unavailable = shared ? shared.unavailable.filter(t => Object.values(SOURCE_TABLES).includes(t)) : ownUnavailable;
  const loading = shared ? shared.loading : ownLoading;

  const accessible = useMemo(() => new Set(clients.map(c => String(c.id))), [clients]);
  const alerts = useMemo(() => buildAlerts(data, today).filter(a => accessible.has(String(a.client_id))), [data, today, accessible]);
  const counts = useMemo(() => ({ critique: alerts.filter(a => a.niveau === 'critique').length, important: alerts.filter(a => a.niveau === 'important').length, info: alerts.filter(a => a.niveau === 'info').length }), [alerts]);
  const visible = useMemo(() => {
    const q = norm(query.trim());
    return alerts.filter(a => (level === 'all' || a.niveau === level) && (source === 'all' || a.source === source)
      && (who === 'all' || (who === 'me' ? String(a.responsable_id) === String(member?.id) : String(a.responsable_id) === who))
      && (!q || norm([clientName(a.client_id), a.titre, a.type, a.detail].join(' ')).includes(q)));
  }, [alerts, level, source, who, query, member?.id, clientName]);

  async function updateAnomaly(a, patch, message) {
    setError(''); setNotice('');
    const { data: row, error: err } = await supabase.from('mission_anomalies').update(patch).eq('id', a.id).select('*').single();
    if (err) return setError(`Mise à jour impossible : ${err.message}`);
    if (shared) shared.reload?.(); else setData(prev => ({ ...prev, anomalies: prev.anomalies.map(x => x.id === row.id ? row : x) }));
    setNotice(message); setResolving(null);
  }
  const resolve = a => {
    if (!resolving?.text.trim()) return setError('Indiquez comment l’anomalie a été résolue.');
    updateAnomaly(a, { statut: 'resolue', resolution: resolving.text.trim(), date_resolution: today }, 'Anomalie marquée comme résolue.');
  };
  const go = a => { if (a.page && a.page !== 'alerts') onNavigate?.(a.page); };

  return <>
    {(() => {
      const action = <button className="primary-button" onClick={() => { setShowForm(true); setNotice(''); }}><Plus size={15} /> Déclarer une anomalie</button>;
      const description = 'Retards, oublis et blocages centralisés. Les alertes sont calculées automatiquement à partir du suivi des missions et des anomalies déclarées ; vous pouvez aussi déclarer une anomalie.';
      return embedded ? <div className="suivi-subhead"><p>{description}</p>{action}</div> : <PageHeading eyebrow="VIGILANCE" title="Alertes & Anomalies" description={description} action={action} />;
    })()}
    <Feedback error={error} notice={notice} />
    {unavailable.length > 0 && <div className="detail-note mi-warn"><AlertTriangle size={15} /> Sources non disponibles : {unavailable.join(', ')}. Vérifiez que les migrations correspondantes ont été exécutées ; les autres alertes restent calculées.</div>}
    <div className="stats-grid planning-stats">
      <Stat icon={Bell} label="Alertes actives" value={loading ? '…' : alerts.length} detail="Toutes sources" tone="blue" onClick={() => setLevel('all')} active={level === 'all'} />
      <Stat icon={Flame} label="Critiques" value={loading ? '…' : counts.critique} detail="À traiter en priorité" tone="rose" onClick={() => setLevel('critique')} active={level === 'critique'} />
      <Stat icon={ShieldAlert} label="Importantes" value={loading ? '…' : counts.important} detail="Retards et blocages" tone="violet" onClick={() => setLevel('important')} active={level === 'important'} />
      <Stat icon={BellRing} label="À surveiller" value={loading ? '…' : counts.info} detail="Oublis possibles" tone="green" onClick={() => setLevel('info')} active={level === 'info'} />
    </div>

    {showForm && <AnomalyForm clients={clients} teamMembers={teamMembers} member={member} session={session} today={today}
      onCancel={() => setShowForm(false)}
      onCreated={row => { if (shared) shared.reload?.(); else setData(prev => ({ ...prev, anomalies: [row, ...prev.anomalies] })); setShowForm(false); setNotice('Anomalie enregistrée.'); }} />}

    <section className="panel planning-board">
      <div className="planning-toolbar"><div className="planning-filters tax-filters">
        <div className="search-box"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un client, une alerte…" /></div>
        <select value={level} onChange={e => setLevel(e.target.value)}><option value="all">Tous les niveaux</option>{Object.entries(SEVERITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select value={source} onChange={e => setSource(e.target.value)}><option value="all">Toutes les sources</option>{Object.entries(SOURCES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select value={who} onChange={e => setWho(e.target.value)}><option value="all">Tous les responsables</option><option value="me">Mes alertes</option>{teamMembers.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}</select>
      </div></div>
      {loading ? <div className="attention-empty">Analyse du suivi en cours…</div> : visible.length === 0
        ? <Empty icon={CheckCircle2} title="Aucune alerte" text={alerts.length === 0 ? 'Aucun retard, oubli ou blocage détecté dans le suivi.' : 'Aucune alerte ne correspond à ces filtres.'} />
        : <ul className="mi-alerts">{visible.map(a => <li key={a.id} className={`mi-alert lvl-${a.niveau}`}>
          <div className="mi-alert-main">
            <div className="mi-alert-top"><span className={`mi-badge ${LEVEL_TONE[a.niveau]}`}>{SEVERITIES[a.niveau]}</span><span className="mi-alert-type">{a.type}</span><span className="mi-alert-src">{SOURCES[a.source]}</span></div>
            <strong>{clientName(a.client_id)}</strong>
            <span className="mi-alert-title">{a.titre}</span>
            <p>{a.detail}</p>
            <small>{a.responsable_id ? `Responsable : ${memberName(a.responsable_id)}` : 'Responsable non désigné'}</small>
            {a.anomaly && resolving?.id === a.anomaly.id && <div className="mi-resolve"><input autoFocus value={resolving.text} onChange={e => setResolving({ ...resolving, text: e.target.value })} placeholder="Comment l’anomalie a-t-elle été résolue ?" />
              <button className="primary-button" onClick={() => resolve(a.anomaly)}><Save size={13} /> Valider</button><button className="icon-button" onClick={() => setResolving(null)}><X size={14} /></button></div>}
          </div>
          <div className="mi-alert-actions">
            {a.anomaly ? <>
              {a.anomaly.statut === 'ouverte' && <button className="secondary-button" onClick={() => updateAnomaly(a.anomaly, { statut: 'en_traitement' }, 'Anomalie prise en charge.')}>Prendre en charge</button>}
              <button className="primary-button" onClick={() => setResolving({ id: a.anomaly.id, text: '' })}><CheckCircle2 size={13} /> Résoudre</button>
              <small>{ANOMALY_STATUSES[a.anomaly.statut]}</small>
            </> : <button className="secondary-button" onClick={() => go(a)}>Ouvrir <ArrowRight size={13} /></button>}
          </div>
        </li>)}</ul>}
      <div className="planning-board-footer"><span>{visible.length} alerte(s) affichée(s) sur {alerts.length}</span><button className="text-button" onClick={load}><History size={13} /> Actualiser</button></div>
    </section>
    <div className="detail-note"><ShieldCheck size={15} /> Les alertes se résorbent d’elles-mêmes dès que le suivi est mis à jour (mission réalisée et contrôlée…). Seules les anomalies déclarées manuellement doivent être marquées comme résolues.</div>
  </>;

}

function AnomalyForm({ clients, teamMembers, member, session, today, onCancel, onCreated }) {
  const [f, setF] = useState({ client_id: '', type: 'oubli', gravite: 'important', titre: '', description: '', responsable_id: member?.id ? String(member.id) : '', echeance: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = patch => setF(prev => ({ ...prev, ...patch }));

  async function submit(e) {
    e.preventDefault();
    if (!f.client_id) return setError('Sélectionnez le client concerné.');
    if (!f.titre.trim()) return setError('Donnez un titre à l’anomalie.');
    if (f.echeance && f.echeance < today) return setError('La date de résolution prévue ne peut pas être dans le passé.');
    setSaving(true); setError('');
    const payload = { id: newId(), portefeuille_id: member?.portefeuille_id || null, client_id: String(f.client_id), type: f.type, gravite: f.gravite, titre: f.titre.trim(), description: f.description.trim() || null, responsable_id: f.responsable_id || null, echeance: f.echeance || null, statut: 'ouverte', created_by: session?.user?.id || null };
    const { data, error: err } = await supabase.from('mission_anomalies').insert(payload).select('*').single();
    setSaving(false);
    if (err) return setError(`Enregistrement impossible : ${err.message}`);
    onCreated(data);
  }

  return <form className="panel planning-form" onSubmit={submit}>
    <div className="panel-heading"><div><h3>Déclarer une anomalie</h3><p>Signalez un oubli, un blocage ou une erreur qui n’est pas détecté automatiquement.</p></div><button type="button" className="icon-button" onClick={onCancel}><X size={16} /></button></div>
    <Feedback error={error} />
    <div className="planning-form-grid">
      <ClientSelect className="planning-span-2" clients={clients} value={f.client_id} onChange={v => set({ client_id: v })} />
      <label>Type<select value={f.type} onChange={e => set({ type: e.target.value })}>{Object.entries(ANOMALY_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Gravité<select value={f.gravite} onChange={e => set({ gravite: e.target.value })}>{Object.entries(SEVERITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="planning-span-2">Titre<input required value={f.titre} onChange={e => set({ titre: e.target.value })} placeholder="Ex. Dépôt du procès-verbal non effectué" /></label>
      <MemberSelect teamMembers={teamMembers} label="Responsable du traitement" value={f.responsable_id} onChange={v => set({ responsable_id: v })} />
      <label>Résolution prévue le<input type="date" min={today} value={f.echeance} onChange={e => set({ echeance: e.target.value })} /></label>
      <label className="planning-span-2">Description<textarea rows="3" value={f.description} onChange={e => set({ description: e.target.value })} placeholder="Faits constatés, impact, actions envisagées…" /></label>
    </div>
    <div className="vault-editor-actions"><button type="button" className="secondary-button" onClick={onCancel} disabled={saving}>Annuler</button><button className="primary-button" disabled={saving}>{saving ? 'Enregistrement…' : <><Save size={14} /> Enregistrer l’anomalie</>}</button></div>
  </form>;
}
