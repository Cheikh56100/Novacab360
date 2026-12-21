import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Ban, CheckCircle2, ChevronRight, Clock3, ClipboardCheck, History, Hourglass, ListChecks,
  Play, Plus, RotateCcw, Save, Search, ShieldCheck, Trash2, Undo2, X, BadgeCheck,
} from 'lucide-react';
import { supabase } from './supabase';
import { fetchSharedComptaMissions, createSharedComptaMission, updateSharedComptaMission, archiveSharedComptaMission, writeSharedMissionEvent } from './missionsRepository';
import {
  ESPACES, MISSION_STATUSES, PRIORITIES, DOC_RECEIVED, WAIT_REASONS, ACTIVITIES, isOpenMission, deadlineState,
  workflowProgress, workflowPercent, transitionMission, missionStats, todayStr, daysBetween, fmtDuration,
} from './missionsLogic';
import {
  PageHeading, Stat, Feedback, Empty, ClientSelect, MemberSelect, useNames, formatDate, formatDateTime, norm, newId,
} from './missionsShared';

const VIEWS = {
  open: 'Missions ouvertes',
  late: 'En retard',
  waiting: 'En attente',
  control: 'À contrôler',
  done: 'Contrôlées et validées',
  cancelled: 'Annulées',
  all: 'Toutes les missions',
};
const viewFilter = (view, m, today) => {
  switch (view) {
    case 'open': return isOpenMission(m);
    case 'late': return deadlineState(m, today).state === 'late';
    case 'waiting': return m.statut === 'en_attente';
    case 'control': return m.statut === 'realisee';
    case 'done': return m.statut === 'controlee';
    case 'cancelled': return m.statut === 'annulee';
    default: return true;
  }
};

export function DeadlineBadge({ mission, today }) {
  const d = deadlineState(mission, today);
  if (d.state === 'late') return <span className="mi-badge tone-red">Retard {d.days} j</span>;
  if (d.state === 'soon') return <span className="mi-badge tone-amber">{d.days === 0 ? 'Aujourd’hui' : `J-${d.days}`}</span>;
  if (d.state === 'none' && isOpenMission(mission)) return <span className="mi-badge tone-grey">Non définie</span>;
  if (d.state === 'done_late') return <span className="mi-badge tone-amber">Réalisée en retard</span>;
  return null;
}
export const StatusBadge = ({ statut }) => <span className={`mi-badge st-${statut}`}>{MISSION_STATUSES[statut] || statut}</span>;

function MiniWorkflow({ mission }) {
  const steps = workflowProgress(mission);
  return <span className="mi-mini-wf" title={steps.map(s => `${s.done ? '✓' : '○'} ${s.label}`).join('\n')}>
    {steps.map(s => <i key={s.id} className={s.done ? 'done' : s.blocked ? 'blocked' : s.current ? 'current' : ''} />)}
  </span>;
}

export function WorkflowStepper({ mission }) {
  const steps = workflowProgress(mission);
  const dates = {
    demande: mission.date_demande, elements: null, cours: mission.date_debut,
    realisee: mission.date_realisation, controlee: mission.date_controle,
  };
  return <ol className="wf-stepper">
    {steps.map((s, i) => <li key={s.id} className={`wf-step ${s.done ? 'done' : ''} ${s.current ? 'current' : ''} ${s.blocked ? 'blocked' : ''}`}>
      <span className="wf-dot">{s.done ? <CheckCircle2 size={15} /> : s.blocked ? <Hourglass size={13} /> : i + 1}</span>
      <span className="wf-label">{s.label}</span>
      <small>{s.id === 'elements' ? (DOC_RECEIVED[mission.documents_recus] || '') : formatDate(dates[s.id]) !== '—' ? formatDate(dates[s.id]) : ''}</small>
    </li>)}
  </ol>;
}

// ---------------------------------------------------------------------------
// Page principale d'un espace (Social ou Juridique)
// ---------------------------------------------------------------------------
export default function MissionsPage({ espace, clients, teamMembers, member, session, onOpenClient }) {
  const cfg = ESPACES[espace];
  const today = todayStr();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const portfolioId = member?.portefeuille_id || member?.portefeuilleId || null;
  const reload = async () => { setLoading(true); setLoadError(''); try { setRows(await fetchSharedComptaMissions(espace, portfolioId)); } catch (e) { setLoadError(`Chargement du référentiel commun impossible : ${e.message}`); } finally { setLoading(false); } };
  useEffect(() => { reload(); }, [espace, portfolioId]);
  const { clientName, memberName } = useNames(clients, teamMembers);
  const missions = useMemo(() => rows.filter(r => r.espace === espace), [rows, espace]);
  const [view, setView] = useState('open');
  const [query, setQuery] = useState('');
  const [resp, setResp] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  const stats = useMemo(() => missionStats(missions, today), [missions, today]);
  const selected = missions.find(m => m.id === selectedId) || null;

  const visible = useMemo(() => {
    const q = norm(query.trim());
    return missions.filter(m => viewFilter(view, m, today)
      && (resp === 'all' || (resp === 'me' ? String(m.responsable_id) === String(member?.id) : String(m.responsable_id) === resp))
      && (!q || norm([clientName(m.client_id), m.intitule, m.categorie, memberName(m.responsable_id)].join(' ')).includes(q)));
  }, [missions, view, resp, query, today, member?.id, clientName, memberName]);

  const upsertRow = row => setRows(prev => prev.some(r => r.id === row.id) ? prev.map(r => r.id === row.id ? row : r) : [row, ...prev]);

  if (selected) {
    return <MissionDetail key={selected.id} mission={selected} cfg={cfg} today={today} clientName={clientName} memberName={memberName}
      teamMembers={teamMembers} member={member} session={session}
      onBack={() => setSelectedId(null)} onChange={upsertRow}
      onDeleted={id => { setRows(prev => prev.filter(r => r.id !== id)); setSelectedId(null); setNotice('Mission supprimée.'); }} />;
  }

  return <>
    <PageHeading eyebrow={cfg.eyebrow} title={cfg.title} description={cfg.description}
      action={<button className="primary-button" onClick={() => { setShowForm(true); setNotice(''); }}><Plus size={15} /> Nouvelle mission</button>} />
    <Feedback error={loadError} notice={notice} />
    <div className="stats-grid planning-stats">
      <Stat icon={ListChecks} label="Missions ouvertes" value={loading ? '…' : stats.open} detail={`${stats.controlled} contrôlée(s) et validée(s)`} tone="blue" onClick={() => setView('open')} active={view === 'open'} />
      <Stat icon={AlertTriangle} label="En retard" value={loading ? '…' : stats.late} detail="Échéance dépassée" tone="rose" onClick={() => setView('late')} active={view === 'late'} />
      <Stat icon={Hourglass} label="En attente" value={loading ? '…' : stats.waiting} detail="Informations ou documents" tone="violet" onClick={() => setView('waiting')} active={view === 'waiting'} />
      <Stat icon={ClipboardCheck} label="À contrôler" value={loading ? '…' : stats.toControl} detail="Réalisées, non validées" tone="green" onClick={() => setView('control')} active={view === 'control'} />
    </div>

    {showForm && <NewMissionForm espace={espace} cfg={cfg} clients={clients} teamMembers={teamMembers} member={member} session={session} today={today}
      onCancel={() => setShowForm(false)}
      onCreated={row => { upsertRow(row); setShowForm(false); setSelectedId(row.id); }} />}

    <section className="panel planning-board">
      <div className="planning-toolbar"><div className="planning-filters tax-filters">
        <div className="search-box"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un client, une mission, un responsable…" /></div>
        <select value={view} onChange={e => setView(e.target.value)}>{Object.entries(VIEWS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select value={resp} onChange={e => setResp(e.target.value)}>
          <option value="all">Tous les responsables</option><option value="me">Mes missions</option>
          {teamMembers.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
        </select>
      </div></div>
      {loading ? <div className="attention-empty">Chargement des missions…</div>
        : visible.length === 0 ? <Empty icon={ListChecks} title="Aucune mission à afficher" text={missions.length === 0 ? 'Enregistrez une première mission pour en suivre l’avancement, le contrôle et les échéances.' : 'Aucune mission ne correspond à ces filtres.'} />
          : <div className="client-table-wrap"><table className="client-table mi-table">
            <thead><tr><th>DOSSIER / MISSION</th><th>RESPONSABLE</th><th>DEMANDE</th><th>ÉCHÉANCE</th><th>DOCUMENTS</th><th>AVANCEMENT</th><th>STATUT</th><th /></tr></thead>
            <tbody>{visible.map(m => <tr key={m.id} className="mi-row" onClick={() => { setSelectedId(m.id); setNotice(''); }}>
              <td><button type="button" className="mi-client-link" onClick={e=>{e.stopPropagation();const client=clients.find(c=>String(c.id)===String(m.client_id));if(client)onOpenClient?.(client)}}>{clientName(m.client_id)}</button><div className="mi-sub">{m.intitule}{m.categorie ? ` · ${m.categorie}` : ''}</div>{String(m.probleme || '').trim() && <span className="mi-badge tone-red mi-inline"><AlertTriangle size={10} /> Problème signalé</span>}</td>
              <td>{memberName(m.responsable_id)}</td>
              <td>{formatDate(m.date_demande)}</td>
              <td><strong>{formatDate(m.echeance)}</strong> <DeadlineBadge mission={m} today={today} /></td>
              <td><span className={`mi-doc doc-${m.documents_recus}`}>{DOC_RECEIVED[m.documents_recus]}</span></td>
              <td><MiniWorkflow mission={m} /></td>
              <td><StatusBadge statut={m.statut} />{m.statut === 'en_attente' && m.attente_motif && <div className="mi-sub">{WAIT_REASONS[m.attente_motif]}</div>}</td>
              <td><ChevronRight size={15} /></td>
            </tr>)}</tbody></table></div>}
      <div className="planning-board-footer"><span>{visible.length} mission(s) affichée(s) sur {missions.length}</span><button className="text-button" onClick={reload}><History size={13} /> Actualiser</button></div>
    </section>
    <div className="detail-note"><ShieldCheck size={15} /> Novacab suit, organise, mesure et alerte. Les opérations {espace === 'social' ? 'sociales' : 'juridiques'} sont réalisées dans vos outils métiers : le collaborateur met ensuite à jour son suivi ici, puis un contrôle valide la mission.</div>
  </>;
}

// ---------------------------------------------------------------------------
// Création
// ---------------------------------------------------------------------------
function NewMissionForm({ espace, cfg, clients, teamMembers, member, session, today, onCancel, onCreated }) {
  const [f, setF] = useState({ client_id: '', categorie: '', intitule: '', responsable_id: member?.id ? String(member.id) : '', controleur_id: '', priorite: 'normale', date_demande: today, echeance: '', documents_recus: 'non', temps_h: '', commentaire: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = patch => setF(prev => ({ ...prev, ...patch }));

  async function submit(e) {
    e.preventDefault();
    if (!f.client_id) return setError('Sélectionnez un client.');
    if (!f.intitule.trim()) return setError('Indiquez l’intitulé de la mission.');
    if (!f.responsable_id) return setError('Désignez un responsable.');
    if (f.echeance && f.echeance < f.date_demande) return setError('L’échéance ne peut pas précéder la date de demande.');
    const hours = f.temps_h === '' ? null : Number(String(f.temps_h).replace(',', '.'));
    if (hours !== null && (!Number.isFinite(hours) || hours < 0)) return setError('Le temps prévu doit être un nombre d’heures positif.');
    setSaving(true); setError('');
    const client = clients.find(c => String(c.id) === String(f.client_id));
    const payload = {
      id: newId(), portefeuille_id: member?.portefeuille_id || null, client_id: String(f.client_id), espace,
      categorie: f.categorie.trim() || null, intitule: f.intitule.trim(), responsable_id: String(f.responsable_id),
      controleur_id: f.controleur_id || null, priorite: f.priorite, date_demande: f.date_demande, echeance: f.echeance || null,
      statut: 'a_demarrer', documents_recus: f.documents_recus, temps_prevu_minutes: hours === null ? null : Math.round(hours * 60),
      commentaire: f.commentaire.trim() || null, created_by: session?.user?.id || null,
      historique: [{ at: new Date().toISOString(), by: member?.nom || '', action: 'Mission enregistrée', note: client?.nom || '', from: null }],
    };
    try {
      const data = await createSharedComptaMission(payload, session?.user?.id);
      setSaving(false);
      onCreated(data);
    } catch (err) {
      setSaving(false);
      setError(`Création impossible : ${err.message}`);
    }
  }

  return <form className="panel planning-form" onSubmit={submit}>
    <div className="panel-heading"><div><h3>Nouvelle mission {cfg.title.toLowerCase()}</h3><p>Enregistrez la demande pour en piloter l’avancement. La mission sera réalisée en dehors de Novacab.</p></div><button type="button" className="icon-button" onClick={onCancel}><X size={16} /></button></div>
    <Feedback error={error} />
    <div className="planning-form-grid">
      <ClientSelect className="planning-span-2" clients={clients} value={f.client_id} onChange={v => set({ client_id: v })} />
      <label>Type de mission<input list={`cats-${espace}`} value={f.categorie} onChange={e => set({ categorie: e.target.value })} placeholder="Choisir ou saisir" /><datalist id={`cats-${espace}`}>{cfg.categories.map(c => <option key={c} value={c} />)}</datalist></label>
      <label>Intitulé<input required value={f.intitule} onChange={e => set({ intitule: e.target.value })} placeholder={cfg.placeholder} /></label>
      <MemberSelect teamMembers={teamMembers} required label="Responsable" value={f.responsable_id} onChange={v => set({ responsable_id: v })} />
      <MemberSelect teamMembers={teamMembers} label="Contrôleur (validation)" value={f.controleur_id} onChange={v => set({ controleur_id: v })} />
      <label>Date de demande<input type="date" required value={f.date_demande} onChange={e => set({ date_demande: e.target.value })} /></label>
      <label>Échéance prévue<input type="date" value={f.echeance} onChange={e => set({ echeance: e.target.value })} /></label>
      <label>Priorité<select value={f.priorite} onChange={e => set({ priorite: e.target.value })}>{Object.entries(PRIORITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Documents / éléments reçus<select value={f.documents_recus} onChange={e => set({ documents_recus: e.target.value })}>{Object.entries(DOC_RECEIVED).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Temps prévu (heures)<input inputMode="decimal" value={f.temps_h} onChange={e => set({ temps_h: e.target.value })} placeholder="Ex. 2,5 (facultatif)" /></label>
      <label className="planning-span-2">Observations<textarea rows="2" value={f.commentaire} onChange={e => set({ commentaire: e.target.value })} placeholder="Contexte, demande du client, points d’attention…" /></label>
    </div>
    <div className="vault-editor-actions"><button type="button" className="secondary-button" onClick={onCancel} disabled={saving}>Annuler</button><button className="primary-button" disabled={saving}>{saving ? 'Enregistrement…' : <><Save size={14} /> Enregistrer la mission</>}</button></div>
  </form>;
}

// ---------------------------------------------------------------------------
// Fiche de suivi d'une mission
// ---------------------------------------------------------------------------
const toForm = m => ({
  categorie: m.categorie || '', intitule: m.intitule || '', responsable_id: m.responsable_id ? String(m.responsable_id) : '', controleur_id: m.controleur_id ? String(m.controleur_id) : '',
  priorite: m.priorite || 'normale', date_demande: m.date_demande || '', echeance: m.echeance || '',
  temps_h: m.temps_prevu_minutes ? String(m.temps_prevu_minutes / 60).replace('.', ',') : '', probleme: m.probleme || '', commentaire: m.commentaire || '',
});

function MissionDetail({ mission, cfg, today, clientName, memberName, teamMembers, member, session, onBack, onChange, onDeleted }) {
  const [form, setForm] = useState(() => toForm(mission));
  const [pending, setPending] = useState(null); // { type }
  const [pf, setPf] = useState({ date: today, note: '', motif: 'client' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [entries, setEntries] = useState([]);
  const [missionTasks, setMissionTasks] = useState(mission.tasks || []);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskOwner, setTaskOwner] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [timeForm, setTimeForm] = useState({ date: today, heures: '', commentaire: '' });
  const ctx = { today, actorId: member?.id, actorName: member?.nom || session?.user?.email || '' };
  const set = patch => setForm(prev => ({ ...prev, ...patch }));
  const open = isOpenMission(mission);

  useEffect(() => {
    let cancelled = false;
    supabase?.from('mission_time_entries').select('*').eq('mission_id', mission.id).order('work_date', { ascending: false }).then(({ data }) => { if (!cancelled) setEntries(data || []); });
    return () => { cancelled = true; };
  }, [mission.id]);
  const spent = entries.reduce((s, e) => s + (Number(e.minutes) || 0), 0);

  async function addSharedTask(e) {
    e.preventDefault();
    if (!taskTitle.trim()) return setError('Indiquez le nom de la tâche.');
    const payload = { mission_id: mission.id, portefeuille_id: String(mission.portefeuille_id), title: taskTitle.trim(), responsible_id: taskOwner || null, status: 'a_planifier', priority: 'normale', due_date: taskDue || null, sort_order: missionTasks.length, created_by: session?.user?.id || null, updated_by: session?.user?.id || null };
    const { data, error: err } = await supabase.from('novacab_mission_tasks').insert(payload).select('*').single();
    if (err) return setError(`Création de la tâche impossible : ${err.message}`);
    try { await writeSharedMissionEvent(mission, 'task_created', `Tâche créée : ${data.title}`, session?.user?.id, { task_id: data.id }); }
    catch (eventError) { setError(`Tâche créée, mais historique non enregistré : ${eventError.message}`); }
    setMissionTasks(prev => { const next = [...prev, { ...data, done: false }]; onChange({ ...mission, tasks: next }); return next; }); setTaskTitle(''); setTaskOwner(''); setTaskDue(''); setNotice('Tâche ajoutée et partagée avec Novacab Process.');
  }

  async function toggleSharedTask(task) {
    const done = !['realisee','completed','done'].includes(String(task.status).toLowerCase());
    const patch = { status: done ? 'realisee' : 'a_planifier', completed_at: done ? new Date().toISOString() : null, updated_by: session?.user?.id || null };
    const { error: err } = await supabase.from('novacab_mission_tasks').update(patch).eq('id', task.id).eq('mission_id', mission.id).eq('portefeuille_id', String(mission.portefeuille_id));
    if (err) return setError(`Mise à jour de la tâche impossible : ${err.message}`);
    setMissionTasks(prev => { const next = prev.map(t => t.id === task.id ? { ...t, ...patch, done } : t); onChange({ ...mission, tasks: next }); return next; });
    try { await writeSharedMissionEvent(mission, 'task_updated', `Tâche ${done ? 'terminée' : 'réouverte'} : ${task.title}`, session?.user?.id, { task_id: task.id }); }
    catch (eventError) { setError(`Tâche mise à jour, mais historique non enregistré : ${eventError.message}`); }
  }

  async function persist(patch, okMessage) {
    setSaving(true); setError('');
    try {
      const data = await updateSharedComptaMission(mission, patch, session?.user?.id);
      setSaving(false);
      onChange({ ...data, tasks: mission.tasks || [] }); if (okMessage) setNotice(okMessage); return true;
    } catch (err) {
      setSaving(false); setError(`Enregistrement impossible : ${err.message}`); return false;
    }
  }
  async function run(action, input = {}, okMessage = 'Suivi mis à jour.') {
    setError(''); setNotice('');
    let res = transitionMission(mission, action, input, ctx);
    if (res.warning) {
      if (!window.confirm(res.warning)) return;
      res = transitionMission(mission, action, { ...input, confirmSelf: true }, ctx);
    }
    if (res.error) return setError(res.error);
    if (await persist(res.patch, okMessage)) { setPending(null); setPf({ date: today, note: '', motif: 'client' }); }
  }
  const askAction = type => { setPending({ type }); setError(''); setNotice(''); setPf({ date: today, note: '', motif: 'client' }); };

  async function saveInfo(e) {
    e.preventDefault();
    if (!form.intitule.trim()) return setError('L’intitulé est obligatoire.');
    if (!form.responsable_id) return setError('Un responsable est obligatoire.');
    if (form.echeance && form.echeance < form.date_demande) return setError('L’échéance ne peut pas précéder la date de demande.');
    const hours = form.temps_h === '' ? null : Number(String(form.temps_h).replace(',', '.'));
    if (hours !== null && (!Number.isFinite(hours) || hours < 0)) return setError('Le temps prévu doit être un nombre d’heures positif.');
    const changed = [];
    if ((mission.responsable_id || '') !== form.responsable_id) changed.push(`Responsable : ${memberName(form.responsable_id)}`);
    if ((mission.echeance || '') !== form.echeance) changed.push(`Échéance : ${form.echeance ? formatDate(form.echeance) : 'supprimée'}`);
    const hist = Array.isArray(mission.historique) ? mission.historique : [];
    await persist({
      categorie: form.categorie.trim() || null, intitule: form.intitule.trim(), responsable_id: form.responsable_id, controleur_id: form.controleur_id || null,
      priorite: form.priorite, date_demande: form.date_demande, echeance: form.echeance || null, temps_prevu_minutes: hours === null ? null : Math.round(hours * 60),
      probleme: form.probleme.trim() || null, commentaire: form.commentaire.trim() || null,
      historique: changed.length ? [...hist, { at: new Date().toISOString(), by: ctx.actorName, action: 'Fiche modifiée', note: changed.join(' · '), from: mission.statut }] : hist,
    }, 'Fiche enregistrée.');
  }

  async function addTime(e) {
    e.preventDefault();
    const hours = Number(String(timeForm.heures).replace(',', '.'));
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) return setError('Indiquez un temps compris entre 0 et 24 heures.');
    if (timeForm.date > today) return setError('La date de saisie du temps ne peut pas être dans le futur.');
    setError('');
    const payload = {
      id: newId(), portefeuille_id: member?.portefeuille_id || mission.portefeuille_id || null, client_id: mission.client_id, mission_id: mission.id,
      user_id: String(member?.id || mission.responsable_id), work_date: timeForm.date, minutes: Math.round(hours * 60),
      activite: ACTIVITIES[mission.espace] ? mission.espace : 'autre', facturable: true, commentaire: timeForm.commentaire.trim() || null, created_by: session?.user?.id || null,
    };
    const { data, error: err } = await supabase.from('mission_time_entries').insert(payload).select('*').single();
    if (err) return setError(`Saisie du temps impossible : ${err.message}`);
    setEntries(prev => [data, ...prev]); setTimeForm({ date: today, heures: '', commentaire: '' }); setNotice('Temps enregistré.');
  }

  async function remove() {
    if (!window.confirm('Supprimer définitivement cette mission et son historique ? Cette action est irréversible.')) return;
    try { await archiveSharedComptaMission(mission, session?.user?.id); onDeleted(mission.id); }
    catch (err) { setError(`Archivage impossible : ${err.message}`); }
  }

  const hist = (Array.isArray(mission.historique) ? mission.historique : []).slice().reverse();
  const percent = workflowPercent(mission);
  const st = mission.statut;
  const confirmLabel = { attente: 'Mettre en attente', realiser: 'Confirmer la réalisation', controler: 'Valider la mission', renvoyer: 'Renvoyer en correction', rouvrir: 'Rouvrir la mission', annuler: 'Annuler la mission' }[pending?.type];
  const needsNote = ['renvoyer', 'rouvrir', 'annuler'].includes(pending?.type);

  return <>
    <PageHeading eyebrow={`${cfg.eyebrow} · FICHE DE SUIVI`} title={clientName(mission.client_id)} description={`${mission.intitule}${mission.categorie ? ` — ${mission.categorie}` : ''}`}
      action={<button className="secondary-button" onClick={onBack}>Retour à la liste</button>} />
    <Feedback error={error} notice={notice} />

    <section className="panel mi-detail">
      <div className="mi-recap">
        <div><span>Client</span><strong>{clientName(mission.client_id)}</strong></div>
        <div><span>Mission</span><strong>{mission.intitule}</strong></div>
        <div><span>Responsable</span><strong>{memberName(mission.responsable_id)}</strong></div>
        <div><span>Date de demande</span><strong>{formatDate(mission.date_demande)}</strong></div>
        <div><span>Échéance prévue</span><strong>{formatDate(mission.echeance)} <DeadlineBadge mission={mission} today={today} /></strong></div>
        <div><span>Statut</span><strong><StatusBadge statut={st} /></strong></div>
        <div><span>Documents reçus</span>
          <select className="mi-inline-select" value={mission.documents_recus} disabled={saving} onChange={e => run('documents_recus', { valeur: e.target.value }, 'Réception des documents mise à jour.')}>
            {Object.entries(DOC_RECEIVED).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select></div>
        <div><span>Mission réalisée</span><strong>{['realisee', 'controlee'].includes(st) ? 'Oui' : 'Non'}</strong></div>
        <div><span>Date de réalisation</span><strong>{formatDate(mission.date_realisation)}</strong></div>
        <div><span>Contrôle / validation</span><strong>{st === 'controlee' ? `${formatDate(mission.date_controle)} · ${memberName(mission.controle_par)}` : mission.controleur_id ? `À faire par ${memberName(mission.controleur_id)}` : '—'}</strong></div>
      </div>

      <div className="mi-wf-head"><h3>Workflow de suivi</h3><span>{percent}% du circuit parcouru{mission.nb_retours ? ` · ${mission.nb_retours} renvoi(s) en correction` : ''}</span></div>
      <WorkflowStepper mission={mission} />
      {st === 'en_attente' && <div className="mi-wait-note"><Hourglass size={14} /> En attente depuis le {formatDate(mission.attente_depuis)}{mission.attente_depuis ? ` (${daysBetween(mission.attente_depuis, today)} j)` : ''} — {WAIT_REASONS[mission.attente_motif] || 'motif non précisé'}{mission.attente_detail ? ` : ${mission.attente_detail}` : ''}</div>}
      {String(mission.probleme || '').trim() && <div className="mi-problem"><AlertTriangle size={14} /> Problème signalé : {mission.probleme}</div>}

      <div className="mi-actions">
        {st === 'a_demarrer' && <button className="primary-button" disabled={saving} onClick={() => run('demarrer', {}, 'Mission démarrée.')}><Play size={14} /> Démarrer</button>}
        {st === 'en_attente' && <button className="primary-button" disabled={saving} onClick={() => run('reprendre', {}, 'Mission reprise.')}><Play size={14} /> Reprendre</button>}
        {['a_demarrer', 'en_cours'].includes(st) && <button className="secondary-button" onClick={() => askAction('attente')}><Hourglass size={14} /> Mettre en attente</button>}
        {['a_demarrer', 'en_cours', 'en_attente'].includes(st) && <button className="secondary-button" onClick={() => askAction('realiser')}><CheckCircle2 size={14} /> Marquer réalisée</button>}
        {st === 'realisee' && <button className="primary-button" onClick={() => askAction('controler')}><BadgeCheck size={14} /> Contrôler et valider</button>}
        {st === 'realisee' && <button className="secondary-button" onClick={() => askAction('renvoyer')}><Undo2 size={14} /> Renvoyer en correction</button>}
        {['controlee', 'annulee'].includes(st) && <button className="secondary-button" onClick={() => askAction('rouvrir')}><RotateCcw size={14} /> Rouvrir</button>}
        {open && <button className="text-button mi-danger" onClick={() => askAction('annuler')}><Ban size={13} /> Annuler la mission</button>}
      </div>

      {pending && <div className="mi-pending">
        <strong>{confirmLabel}</strong>
        <div className="mi-pending-grid">
          {pending.type === 'attente' && <label>En attente de<select value={pf.motif} onChange={e => setPf({ ...pf, motif: e.target.value })}>{Object.entries(WAIT_REASONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
          {pending.type === 'realiser' && <label>Date de réalisation<input type="date" max={today} value={pf.date} onChange={e => setPf({ ...pf, date: e.target.value })} /></label>}
          {pending.type === 'controler' && <label>Date de contrôle<input type="date" max={today} value={pf.date} onChange={e => setPf({ ...pf, date: e.target.value })} /></label>}
          <label className="mi-grow">{needsNote ? 'Motif (obligatoire)' : 'Commentaire (facultatif)'}<input value={pf.note} onChange={e => setPf({ ...pf, note: e.target.value })} placeholder={pending.type === 'attente' ? 'Ex. PV signé attendu du client' : pending.type === 'controler' ? 'Ex. Formalité conforme, accusé vérifié' : 'Précisions utiles au suivi'} /></label>
        </div>
        <div className="vault-editor-actions"><button className="secondary-button" onClick={() => setPending(null)} disabled={saving}>Annuler</button>
          <button className="primary-button" disabled={saving} onClick={() => run(pending.type, { date: pf.date, note: pf.note, motif: pf.motif }, `${confirmLabel} : enregistré.`)}>{saving ? 'Enregistrement…' : confirmLabel}</button></div>
      </div>}
    </section>

    <div className="mi-two-col">
      <form className="panel planning-form" onSubmit={saveInfo}>
        <div className="panel-heading"><div><h3>Informations de la mission</h3><p>Le dossier client ne peut pas être modifié ; créez une nouvelle mission si nécessaire.</p></div></div>
        <div className="planning-form-grid">
          <label>Type de mission<input list={`cats-${mission.espace}`} value={form.categorie} onChange={e => set({ categorie: e.target.value })} /><datalist id={`cats-${mission.espace}`}>{cfg.categories.map(c => <option key={c} value={c} />)}</datalist></label>
          <label>Intitulé<input required value={form.intitule} onChange={e => set({ intitule: e.target.value })} /></label>
          <MemberSelect teamMembers={teamMembers} required label="Responsable" value={form.responsable_id} onChange={v => set({ responsable_id: v })} />
          <MemberSelect teamMembers={teamMembers} label="Contrôleur" value={form.controleur_id} onChange={v => set({ controleur_id: v })} />
          <label>Date de demande<input type="date" required value={form.date_demande} onChange={e => set({ date_demande: e.target.value })} /></label>
          <label>Échéance prévue<input type="date" value={form.echeance} onChange={e => set({ echeance: e.target.value })} /></label>
          <label>Priorité<select value={form.priorite} onChange={e => set({ priorite: e.target.value })}>{Object.entries(PRIORITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Temps prévu (heures)<input inputMode="decimal" value={form.temps_h} onChange={e => set({ temps_h: e.target.value })} placeholder="Facultatif" /></label>
          <label className="planning-span-2">Problème ou blocage à signaler<textarea rows="2" value={form.probleme} onChange={e => set({ probleme: e.target.value })} placeholder="Laisser vide s’il n’y a pas de problème. Une alerte est créée dans « Alertes & Anomalies »." /></label>
          <label className="planning-span-2">Observations<textarea rows="2" value={form.commentaire} onChange={e => set({ commentaire: e.target.value })} /></label>
        </div>
        <div className="vault-editor-actions"><button type="button" className="text-button mi-danger" onClick={remove}><Trash2 size={13} /> Archiver</button><button className="primary-button" disabled={saving}><Save size={14} /> Enregistrer la fiche</button></div>
      </form>

      <div className="mi-side">
        <section className="panel mi-card">
          <div className="panel-heading"><div><h3><ListChecks size={15} /> Tâches partagées</h3><p>{missionTasks.filter(t => ['realisee','completed','done'].includes(String(t.status).toLowerCase()) || t.done).length}/{missionTasks.length} terminée(s) · visibles dans Process</p></div></div>
          {missionTasks.length === 0 ? <p className="mi-sub">Aucune tâche pour cette mission.</p> : <ul className="mi-time-list">{missionTasks.map(task => <li key={task.id}><label style={{display:'flex',alignItems:'center',gap:8,flex:1}}><input type="checkbox" checked={!!task.done || ['realisee','completed','done'].includes(String(task.status).toLowerCase())} onChange={() => toggleSharedTask(task)} /><span>{task.title}{task.due_date ? ` · ${formatDate(task.due_date)}` : ''}</span></label><strong>{task.responsible_id ? memberName(task.responsible_id) : 'Non affectée'}</strong></li>)}</ul>}
          <form className="mi-time-form" onSubmit={addSharedTask}>
            <input value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="Nouvelle tâche" aria-label="Nouvelle tâche" />
            <select value={taskOwner} onChange={e => setTaskOwner(e.target.value)} aria-label="Responsable de la tâche"><option value="">Responsable</option>{teamMembers.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}</select>
            <input type="date" value={taskDue} onChange={e => setTaskDue(e.target.value)} aria-label="Échéance de la tâche" />
            <button className="secondary-button" aria-label="Ajouter la tâche"><Plus size={13} /></button>
          </form>
        </section>
        <section className="panel mi-card">
          <div className="panel-heading"><div><h3><Clock3 size={15} /> Temps passé</h3><p>{fmtDuration(spent)}{mission.temps_prevu_minutes ? ` sur ${fmtDuration(mission.temps_prevu_minutes)} prévu(s)` : ' · aucun temps prévu'}</p></div></div>
          {mission.temps_prevu_minutes > 0 && <div className={`review-progress ${spent > mission.temps_prevu_minutes ? 'mi-over' : ''}`}><i style={{ width: `${Math.min(100, Math.round(spent / mission.temps_prevu_minutes * 100))}%` }} /></div>}
          <form className="mi-time-form" onSubmit={addTime}>
            <input type="date" max={today} value={timeForm.date} onChange={e => setTimeForm({ ...timeForm, date: e.target.value })} aria-label="Date" />
            <input inputMode="decimal" placeholder="Heures" value={timeForm.heures} onChange={e => setTimeForm({ ...timeForm, heures: e.target.value })} aria-label="Heures" />
            <input placeholder="Commentaire" value={timeForm.commentaire} onChange={e => setTimeForm({ ...timeForm, commentaire: e.target.value })} aria-label="Commentaire" />
            <button className="secondary-button"><Plus size={13} /></button>
          </form>
          {entries.length > 0 && <ul className="mi-time-list">{entries.slice(0, 6).map(e => <li key={e.id}><span>{formatDate(e.work_date)} · {memberName(e.user_id)}</span><strong>{fmtDuration(e.minutes)}</strong></li>)}</ul>}
        </section>
        <section className="panel mi-card">
          <div className="panel-heading"><div><h3><History size={15} /> Historique</h3><p>Traçabilité des étapes du suivi</p></div></div>
          {hist.length === 0 ? <p className="mi-sub">Aucun événement enregistré.</p> : <ul className="mi-history">{hist.map((h, i) => <li key={i}><span>{formatDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}</span><strong>{h.action}</strong>{h.note && <em>{h.note}</em>}</li>)}</ul>}
        </section>
      </div>
    </div>
  </>;
}
