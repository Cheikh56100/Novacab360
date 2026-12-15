import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock3, Gauge, History, Plus, Save, ShieldCheck, Trash2, Users, Wallet, X, FolderOpen } from 'lucide-react';
import { supabase } from './supabase';
import { fetchSharedComptaMissions } from './missionsRepository';
import { ACTIVITIES, ESPACES, budgetComparison, fmtDuration, monthBounds, monthLabel, timeAggregates, todayStr } from './missionsLogic';
import { PageHeading, Stat, Feedback, Empty, ClientSelect, MemberSelect, useNames, formatDate, norm, newId } from './missionsShared';

export default function TimePage({ clients, teamMembers, member, session }) {
  const today = todayStr();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [entries, setEntries] = useState([]);
  const [totals, setTotals] = useState(new Map()); // temps cumulé par mission (toutes périodes)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [who, setWho] = useState('all');
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [missionRows, setMissionRows] = useState([]);
  const portfolioId = member?.portefeuille_id || member?.portefeuilleId || null;
  useEffect(() => { let active = true; fetchSharedComptaMissions(null, portfolioId).then(rows => { if (active) setMissionRows(rows); }).catch(e => { if (active) setError(`Chargement des missions impossible : ${e.message}`); }); return () => { active = false; }; }, [portfolioId]);
  const { clientName, memberName } = useNames(clients, teamMembers);

  const load = useCallback(async () => {
    if (!supabase) { setError('Connexion Supabase indisponible.'); setLoading(false); return; }
    const b = monthBounds(month);
    if (!b) return;
    setLoading(true); setError('');
    const [monthRes, linkedRes] = await Promise.all([
      supabase.from('mission_time_entries').select('*').gte('work_date', b.start).lt('work_date', b.endExclusive).order('work_date', { ascending: false }).limit(5000),
      supabase.from('mission_time_entries').select('mission_id,minutes').not('mission_id', 'is', null).limit(20000),
    ]);
    if (monthRes.error) setError(`Chargement impossible. Vérifiez que la migration « Autres missions » a été exécutée : ${monthRes.error.message}`);
    else setEntries(monthRes.data || []);
    if (!linkedRes.error) {
      const m = new Map();
      for (const r of linkedRes.data || []) m.set(String(r.mission_id), (m.get(String(r.mission_id)) || 0) + (Number(r.minutes) || 0));
      setTotals(m);
    }
    setLoading(false);
  }, [month]);
  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const q = norm(query.trim());
    return entries.filter(e => (who === 'all' || (who === 'me' ? String(e.user_id) === String(member?.id) : String(e.user_id) === who))
      && (!q || norm([clientName(e.client_id), e.commentaire, ACTIVITIES[e.activite]].join(' ')).includes(q)));
  }, [entries, who, query, member?.id, clientName]);
  const agg = useMemo(() => timeAggregates(visible), [visible]);
  const budget = useMemo(() => budgetComparison(missionRows.filter(m => !['annulee'].includes(m.statut)), totals), [missionRows, totals]);
  const maxUser = agg.byUser[0]?.minutes || 1, maxClient = agg.byClient[0]?.minutes || 1;

  async function remove(e) {
    if (!window.confirm('Supprimer cette saisie de temps ?')) return;
    const { error: err } = await supabase.from('mission_time_entries').delete().eq('id', e.id);
    if (err) return setError(`Suppression impossible (seul l’auteur de la saisie peut la supprimer) : ${err.message}`);
    setEntries(prev => prev.filter(x => x.id !== e.id)); setNotice('Saisie supprimée.'); load();
  }

  return <>
    <PageHeading eyebrow="TEMPS ET CHARGE" title="Temps & Activité" description="Mesurez le temps consacré aux missions et aux dossiers, par collaborateur et par type d’activité, et comparez-le au temps prévu."
      action={<button className="primary-button" onClick={() => { setShowForm(true); setNotice(''); }}><Plus size={15} /> Saisir du temps</button>} />
    <Feedback error={error} notice={notice} />
    <div className="mi-month-bar">
      <label>Période<input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></label>
      <strong>{monthLabel(month)}</strong>
      <select value={who} onChange={e => setWho(e.target.value)}><option value="all">Tous les collaborateurs</option><option value="me">Mes saisies</option>{teamMembers.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}</select>
    </div>
    <div className="stats-grid planning-stats">
      <Stat icon={Clock3} label="Temps total" value={loading ? '…' : fmtDuration(agg.total)} detail={`${visible.length} saisie(s)`} tone="blue" />
      <Stat icon={Wallet} label="Facturable" value={loading ? '…' : fmtDuration(agg.billable)} detail={agg.total ? `${Math.round(agg.billable / agg.total * 100)}% du temps saisi` : 'Aucune saisie'} tone="green" />
      <Stat icon={Users} label="Collaborateurs" value={loading ? '…' : agg.byUser.length} detail="Ayant saisi du temps" tone="violet" />
      <Stat icon={FolderOpen} label="Dossiers" value={loading ? '…' : agg.byClient.length} detail={`${agg.days} jour(s) avec saisies`} tone="rose" />
    </div>

    {showForm && <TimeForm clients={clients} teamMembers={teamMembers} missions={missionRows} member={member} session={session} today={today}
      onCancel={() => setShowForm(false)}
      onCreated={row => { if (row.work_date.slice(0, 7) === month) setEntries(prev => [row, ...prev]); if (row.mission_id) setTotals(prev => new Map(prev).set(String(row.mission_id), (prev.get(String(row.mission_id)) || 0) + row.minutes)); setShowForm(false); setNotice('Temps enregistré.'); }} />}

    <div className="mi-two-col mi-two-even">
      <section className="panel mi-card">
        <div className="panel-heading"><div><h3>Par collaborateur</h3><p>{monthLabel(month)}</p></div></div>
        {agg.byUser.length === 0 ? <p className="mi-sub">Aucune saisie sur la période.</p> : <ul className="mi-bars">{agg.byUser.map(u => <li key={u.key}><span>{memberName(u.key)}</span><div className="mi-bar"><i style={{ width: `${Math.round(u.minutes / maxUser * 100)}%` }} /></div><strong>{fmtDuration(u.minutes)}</strong></li>)}</ul>}
      </section>
      <section className="panel mi-card">
        <div className="panel-heading"><div><h3>Par dossier</h3><p>Dossiers les plus consommateurs de temps</p></div></div>
        {agg.byClient.length === 0 ? <p className="mi-sub">Aucune saisie sur la période.</p> : <ul className="mi-bars">{agg.byClient.slice(0, 8).map(c => <li key={c.key}><span>{clientName(c.key)}</span><div className="mi-bar"><i style={{ width: `${Math.round(c.minutes / maxClient * 100)}%` }} /></div><strong>{fmtDuration(c.minutes)}</strong></li>)}</ul>}
      </section>
    </div>

    <section className="panel mi-card mi-budget">
      <div className="panel-heading"><div><h3><Gauge size={15} /> Temps prévu / temps réalisé</h3><p>Missions ayant un temps prévu — cumul de toutes les périodes</p></div></div>
      {budget.length === 0 ? <p className="mi-sub">Renseignez un « temps prévu » sur vos missions (Social, Juridique) pour mesurer les dépassements.</p>
        : <div className="client-table-wrap"><table className="client-table mi-table"><thead><tr><th>DOSSIER / MISSION</th><th>ESPACE</th><th>PRÉVU</th><th>RÉALISÉ</th><th>CONSOMMATION</th></tr></thead>
          <tbody>{budget.slice(0, 12).map(b => <tr key={b.mission.id}><td><strong>{clientName(b.mission.client_id)}</strong><div className="mi-sub">{b.mission.intitule}</div></td><td>{ESPACES[b.mission.espace]?.title}</td><td>{fmtDuration(b.planned)}</td><td>{fmtDuration(b.spent)}</td>
            <td><div className={`mi-bar ${b.over ? 'mi-over' : ''}`}><i style={{ width: `${Math.min(100, Math.round(b.ratio * 100))}%` }} /></div><small className={b.over ? 'mi-late-text' : 'mi-sub'}>{Math.round(b.ratio * 100)}%{b.over ? ` · dépassement de ${fmtDuration(b.spent - b.planned)}` : ''}</small></td></tr>)}</tbody></table></div>}
    </section>

    <section className="panel planning-board">
      <div className="planning-toolbar"><div className="planning-filters tax-filters"><div className="search-box"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filtrer par client, activité ou commentaire…" /></div></div></div>
      {loading ? <div className="attention-empty">Chargement des saisies…</div> : visible.length === 0
        ? <Empty icon={Clock3} title="Aucune saisie de temps" text="Saisissez le temps passé pour mesurer la charge par dossier et par collaborateur." />
        : <div className="client-table-wrap"><table className="client-table mi-table"><thead><tr><th>DATE</th><th>COLLABORATEUR</th><th>DOSSIER</th><th>ACTIVITÉ</th><th>DURÉE</th><th>COMMENTAIRE</th><th /></tr></thead>
          <tbody>{visible.map(e => <tr key={e.id}><td>{formatDate(e.work_date)}</td><td>{memberName(e.user_id)}</td><td><strong>{clientName(e.client_id)}</strong>{e.mission_id && <div className="mi-sub">{missionRows.find(m => m.id === e.mission_id)?.intitule || 'Mission liée'}</div>}</td>
            <td>{ACTIVITIES[e.activite]}{!e.facturable && <div className="mi-sub">Non facturable</div>}</td><td><strong>{fmtDuration(e.minutes)}</strong></td><td>{e.commentaire || '—'}</td>
            <td>{String(e.created_by) === String(session?.user?.id) && <button className="icon-button" onClick={() => remove(e)} title="Supprimer la saisie"><Trash2 size={13} /></button>}</td></tr>)}</tbody></table></div>}
      <div className="planning-board-footer"><span>{visible.length} saisie(s) · {fmtDuration(agg.total)}</span><button className="text-button" onClick={load}><History size={13} /> Actualiser</button></div>
    </section>
    <div className="detail-note"><ShieldCheck size={15} /> Le temps est saisi manuellement par les collaborateurs ; Novacab ne mesure pas l’activité à leur place. Seul l’auteur d’une saisie peut la modifier ou la supprimer.</div>
  </>;
}

function TimeForm({ clients, teamMembers, missions, member, session, today, onCancel, onCreated }) {
  const [f, setF] = useState({ client_id: '', mission_id: '', user_id: member?.id ? String(member.id) : '', work_date: today, heures: '', activite: 'production', facturable: true, commentaire: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = patch => setF(prev => ({ ...prev, ...patch }));
  const clientMissions = missions.filter(m => String(m.client_id) === String(f.client_id) && !['annulee'].includes(m.statut));

  async function submit(e) {
    e.preventDefault();
    const hours = Number(String(f.heures).replace(',', '.'));
    if (!f.client_id) return setError('Sélectionnez un dossier.');
    if (!f.user_id) return setError('Sélectionnez le collaborateur concerné.');
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) return setError('Indiquez une durée comprise entre 0 et 24 heures (ex. 1,5).');
    if (f.work_date > today) return setError('La date ne peut pas être dans le futur.');
    setSaving(true); setError('');
    const payload = { id: newId(), portefeuille_id: member?.portefeuille_id || null, client_id: String(f.client_id), mission_id: f.mission_id || null, user_id: String(f.user_id), work_date: f.work_date, minutes: Math.round(hours * 60), activite: f.activite, facturable: f.facturable, commentaire: f.commentaire.trim() || null, created_by: session?.user?.id || null };
    const { data, error: err } = await supabase.from('mission_time_entries').insert(payload).select('*').single();
    setSaving(false);
    if (err) return setError(`Enregistrement impossible : ${err.message}`);
    onCreated(data);
  }

  return <form className="panel planning-form" onSubmit={submit}>
    <div className="panel-heading"><div><h3>Saisir du temps</h3><p>Indiquez le temps passé sur un dossier, éventuellement rattaché à une mission suivie.</p></div><button type="button" className="icon-button" onClick={onCancel}><X size={16} /></button></div>
    <Feedback error={error} />
    <div className="planning-form-grid">
      <ClientSelect className="planning-span-2" clients={clients} value={f.client_id} onChange={v => set({ client_id: v, mission_id: '' })} label="Dossier" />
      <label>Mission liée (facultatif)<select value={f.mission_id} onChange={e => { const m = missions.find(x => x.id === e.target.value); set({ mission_id: e.target.value, ...(m ? { activite: m.espace } : {}) }); }} disabled={!f.client_id}><option value="">Aucune</option>{clientMissions.map(m => <option key={m.id} value={m.id}>{m.intitule}</option>)}</select></label>
      <label>Type d’activité<select value={f.activite} onChange={e => set({ activite: e.target.value })}>{Object.entries(ACTIVITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <MemberSelect teamMembers={teamMembers} required label="Collaborateur" value={f.user_id} onChange={v => set({ user_id: v })} />
      <label>Date<input type="date" max={today} required value={f.work_date} onChange={e => set({ work_date: e.target.value })} /></label>
      <label>Durée (heures)<input inputMode="decimal" required value={f.heures} onChange={e => set({ heures: e.target.value })} placeholder="Ex. 1,5" /></label>
      <label className="mi-check"><input type="checkbox" checked={f.facturable} onChange={e => set({ facturable: e.target.checked })} /> Temps facturable</label>
      <label className="planning-span-2">Commentaire<input value={f.commentaire} onChange={e => set({ commentaire: e.target.value })} placeholder="Nature du travail réalisé (facultatif)" /></label>
    </div>
    <div className="vault-editor-actions"><button type="button" className="secondary-button" onClick={onCancel} disabled={saving}>Annuler</button><button className="primary-button" disabled={saving}>{saving ? 'Enregistrement…' : <><Save size={14} /> Enregistrer le temps</>}</button></div>
  </form>;
}
