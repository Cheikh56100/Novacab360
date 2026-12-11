import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, ArrowLeft, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Clock3, Database, FilePlus2, History,
  Lock, MessageSquarePlus, Plus, RefreshCw, RotateCcw, Save, Send, Settings2, ShieldCheck, Trash2, Undo2, XCircle, FileDown,
} from 'lucide-react';
import { DEFAULT_SETTINGS } from '../approvalSettings';
import { isApprover } from '../approvalSettings';
import * as api from './questionnaireApi';
import TemplateEditor from './TemplateEditor';
import {
  ANSWER_LABEL, ANSWER_OPTIONS, LIMITS, Q_STATUS, allQuestions, canTransition, confirmAllPending, confirmAnswer,
  describeEvent, emptyAnswer, findProblems, isDirty, isEditable, newCustomQuestionId, pendingConfirmations, progress,
  setAnswer, setComment, validateCustomLabel,
} from './questionnaireLogic';
import './questionnaire.css';

const fmt = d => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const draftOf = q => ({ answers: JSON.parse(JSON.stringify(q?.answers || {})), customQuestions: [...(q?.customQuestions || [])], generalComment: q?.generalComment || '' });

const DIALOGS = {
  validate: { title: 'Valider ce questionnaire', hint: 'Commentaire de validation (facultatif)', min: 0, confirm: 'Valider', tone: 'primary' },
  reject: { title: 'Refuser et renvoyer en brouillon', hint: 'Motif du refus (obligatoire) — il sera visible dans l’historique', min: 5, confirm: 'Refuser', tone: 'danger' },
  withdraw: { title: 'Retirer la soumission', hint: 'Raison (facultatif)', min: 0, confirm: 'Retirer', tone: 'secondary' },
  revise: { title: 'Réviser le questionnaire', hint: 'Motif de la révision (obligatoire) : actualisation périodique, changement de situation du client…', min: 5, confirm: 'Ouvrir la révision', tone: 'primary' },
};

export default function QuestionnairePanel({ caseRow, client, session, member, dirtyRef, onBack, onStatusChange }) {
  const [versions, setVersions] = useState([]);
  const [events, setEvents] = useState([]);
  const [template, setTemplate] = useState(null);
  const [templateVersions, setTemplateVersions] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(draftOf(null));
  const [tab, setTab] = useState('form');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [missing, setMissing] = useState(false);
  const [notice, setNotice] = useState('');
  const [savedAt, setSavedAt] = useState(null);
  const [saveState, setSaveState] = useState('saved'); // saved | pending | saving | error | offline | conflict
  const saveStateRef = useRef('saved');
  const updateSaveState = state => { saveStateRef.current = state; setSaveState(state); };
  const draftRef = useRef(draft);
  const currentRef = useRef(null);
  const savingRef = useRef(false);
  const saveAgainRef = useRef(false);
  const saveTimerRef = useRef(null);
  const [dialog, setDialog] = useState(null);
  const [dialogText, setDialogText] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customError, setCustomError] = useState('');
  const [showProblems, setShowProblems] = useState(false);
  const selectedIdRef = useRef(null);
  selectedIdRef.current = selectedId;

  const current = useMemo(() => versions.find(v => v.id === selectedId) || null, [versions, selectedId]);
  draftRef.current = draft;
  currentRef.current = current;
  const openVersion = versions.find(v => ['draft', 'pending_validation'].includes(v.status)) || null;
  const editable = isEditable(current);
  const dirty = Boolean(current && editable && isDirty(current, draft));
  const userId = session?.user?.id;
  const ctx = { userId, member, settings, hasOpen: Boolean(openVersion) };
  const canEditTemplate = isApprover(member, settings);

  // Le contenu affiché : le brouillon en cours de saisie si éditable, sinon la version enregistrée.
  const view = useMemo(() => current && (editable ? { ...current, customQuestions: draft.customQuestions } : current), [current, editable, draft.customQuestions]);
  const answers = editable ? draft.answers : (current?.answers || {});
  const prog = useMemo(() => (view ? progress(view, answers) : null), [view, answers]);
  const problems = useMemo(() => (view && editable ? findProblems(view, answers) : []), [view, answers, editable]);
  const pending = useMemo(() => (view && editable ? pendingConfirmations(view, answers) : []), [view, answers, editable]);

  useEffect(() => { if (dirtyRef) dirtyRef.current = dirty; return () => { if (dirtyRef) dirtyRef.current = false; }; }, [dirty, dirtyRef]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Ne réinitialiser le formulaire qu'au changement de questionnaire. Une sauvegarde
  // automatique incrémente row_version : elle ne doit jamais écraser une frappe plus récente.
  useEffect(() => { setDraft(draftOf(current)); setShowProblems(false); updateSaveState('saved'); setConflict(false); }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async ({ keepSelection = true } = {}) => {
    setLoading(true); setError(''); setConflict(false);
    try {
      const [vs, evs, tpl, tplVs, st] = await Promise.all([
        api.listQuestionnaires(caseRow.id), api.listEvents(caseRow.id), api.loadTemplate(caseRow.portefeuille_id), api.listTemplateVersions(caseRow.portefeuille_id),
        api.loadApprovalSettings().catch(() => null),
      ]);
      setVersions(vs); setEvents(evs); setTemplate(tpl); setTemplateVersions(tplVs); if (st) setSettings(st);
      setMissing(false);
      const keep = keepSelection && vs.some(v => v.id === selectedIdRef.current) ? selectedIdRef.current : (vs.find(v => ['draft', 'pending_validation'].includes(v.status)) || vs[0] || null)?.id || null;
      setSelectedId(keep);
      onStatusChange?.(vs[0] || null);
    } catch (e) {
      if (api.isMissingSchema(e)) setMissing(true); else setError(e.message || String(e));
    } finally { setLoading(false); }
  }, [caseRow.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load({ keepSelection: false }); }, [caseRow.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const guard = () => !dirty || window.confirm('Des modifications ne sont pas enregistrées. Les abandonner ?');
  const flash = text => { setNotice(text); setTimeout(() => setNotice(n => (n === text ? '' : n)), 5000); };
  const replaceVersion = row => setVersions(vs => vs.map(v => (v.id === row.id ? row : v)));
  const refreshEvents = async () => { try { setEvents(await api.listEvents(caseRow.id)); } catch { /* le journal se rechargera */ } };

  // Sauvegarde sérialisée : une seule écriture à la fois, avec row_version côté SQL.
  // Le brouillon reste dans React pendant l'écriture afin de ne pas perdre les frappes suivantes.
  async function persistDraft({ manual = false } = {}) {
    const q = currentRef.current;
    const snapshot = draftRef.current;
    if (!q || !isEditable(q) || !isDirty(q, snapshot)) { updateSaveState('saved'); return q; }
    if (saveStateRef.current === 'conflict') return null;
    if (savingRef.current) { saveAgainRef.current = true; return null; }
    savingRef.current = true;
    updateSaveState('saving');
    if (manual) setError('');
    try {
      const row = await api.saveQuestionnaire(q, snapshot);
      currentRef.current = row;
      replaceVersion(row);
      setSavedAt(new Date());
      setConflict(false);
      updateSaveState('saved');
      if (row.id === versions[0]?.id) onStatusChange?.(row);
      await refreshEvents();
      // Si l'utilisateur a continué à saisir pendant la requête, une seconde passe suit.
      if (isDirty(row, draftRef.current)) saveAgainRef.current = true;
      return row;
    } catch (e) {
      if (api.isConflict(e)) {
        setConflict(true);
        updateSaveState('conflict');
        setError('Une autre personne a enregistré une version plus récente. Vos modifications restent affichées dans cet onglet, mais ne sont pas synchronisées. Comparez les versions avant de recharger.');
      } else {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        updateSaveState(offline ? 'offline' : 'error');
        setError(offline ? 'Connexion interrompue. Gardez cet onglet ouvert : les modifications restent en mémoire et seront proposées à la synchronisation au retour du réseau.' : (e.message || String(e)));
      }
      return null;
    } finally {
      savingRef.current = false;
      if (saveAgainRef.current && saveStateRef.current !== 'conflict') {
        saveAgainRef.current = false;
        window.setTimeout(() => persistDraft(), 250);
      }
    }
  }

  // Autosauvegarde après une courte pause de saisie. Pas de sauvegarde tant qu'un conflit
  // doit être arbitré par l'utilisateur.
  useEffect(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    if (!dirty || !editable || saveStateRef.current === 'conflict' || saveStateRef.current === 'saving' || (saveStateRef.current === 'offline' && typeof navigator !== 'undefined' && navigator.onLine === false)) return undefined;
    updateSaveState('pending');
    saveTimerRef.current = window.setTimeout(() => { persistDraft(); }, 900);
    return () => { if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current); };
  }, [dirty, draft, current?.id, editable]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onOnline = () => { if (currentRef.current && isDirty(currentRef.current, draftRef.current)) persistDraft(); };
    const onOffline = () => { if (isDirty(currentRef.current, draftRef.current)) updateSaveState('offline'); };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function reloadServerVersion() {
    if (!window.confirm('Recharger la version enregistrée par le serveur ? Vos modifications locales dans cet onglet seront abandonnées.')) return;
    try {
      setBusy(true);
      const rows = await api.listQuestionnaires(caseRow.id);
      const remote = rows.find(v => v.id === selectedIdRef.current);
      if (!remote) throw new Error('Questionnaire introuvable après rechargement.');
      replaceVersion(remote);
      currentRef.current = remote;
      setDraft(draftOf(remote));
      setConflict(false); setError(''); updateSaveState('saved');
    } catch (e) { setError(e.message || String(e)); }
    finally { setBusy(false); }
  }

  async function run(fn, okText) {
    setBusy(true); setError(''); setConflict(false);
    try { const out = await fn(); if (okText) flash(okText); return out; }
    catch (e) { if (api.isConflict(e)) { setConflict(true); setError('Ce questionnaire a été modifié par une autre personne pendant votre saisie. Rechargez-le : vos changements non enregistrés seront perdus.'); } else setError(e.message || String(e)); return null; }
    finally { setBusy(false); }
  }

  const doSave = async () => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    const row = await persistDraft({ manual: true });
    if (row && !isDirty(row, draftRef.current)) flash('Brouillon enregistré.');
  };

  const start = () => run(async () => {
    const row = await api.createQuestionnaire(caseRow.id);
    await load({ keepSelection: false }); setSelectedId(row.id);
  }, 'Questionnaire créé : vous pouvez répondre et enregistrer à tout moment.');

  async function submit() {
    if (problems.length) { setShowProblems(true); return; }
    if (dirty || saveState === 'saving' || saveState === 'pending') return;
    await run(async () => {
      await api.transition(current.id, 'submit');
      await load();
    }, 'Questionnaire soumis à validation.');
  }

  async function confirmDialog() {
    const d = DIALOGS[dialog];
    const text = dialogText.trim();
    if (text.length < d.min) return;
    const kind = dialog;
    const ok = await run(async () => {
      if (kind === 'revise') { const row = await api.createQuestionnaire(caseRow.id, text); await load({ keepSelection: false }); setSelectedId(row.id); }
      else { await api.transition(current.id, kind, text || null); await load(); }
      return true;
    }, { validate: 'Questionnaire validé.', reject: 'Questionnaire renvoyé en brouillon.', withdraw: 'Soumission retirée.', revise: 'Révision ouverte : les réponses précédentes sont à reconfirmer.' }[kind]);
    if (ok) { setDialog(null); setDialogText(''); }
  }

  async function publishTemplate(questions, note) {
    await run(async () => { await api.publishTemplate(caseRow.portefeuille_id, questions, note); await load(); }, 'Nouvelle version du modèle publiée.');
  }

  function addCustom() {
    const err = validateCustomLabel(customLabel, allQuestions(view));
    if (err) { setCustomError(err); return; }
    if (draft.customQuestions.length >= LIMITS.customMax) { setCustomError(`${LIMITS.customMax} questions propres au dossier au maximum.`); return; }
    setDraft(d => ({ ...d, customQuestions: [...d.customQuestions, { id: newCustomQuestionId(), label: customLabel.trim(), help: '', custom: true }] }));
    setCustomLabel(''); setCustomError('');
  }
  const removeCustom = id => setDraft(d => ({ ...d, customQuestions: d.customQuestions.filter(q => q.id !== id), answers: Object.fromEntries(Object.entries(d.answers).filter(([k]) => k !== id)) }));

  function openDialog(kind) { setDialog(kind); setDialogText(''); setError(''); }
  function selectVersion(id) { if (id === selectedId || !guard()) return; setSelectedId(id); setTab('form'); }
  const switchTab = t => setTab(t);   // le brouillon reste en mémoire : changer d'onglet n'en perd rien
  function back() { if (guard()) onBack(); }
  function scrollTo(id) { document.getElementById(`lq-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }

  function exportQuestionnairePdf() {
    if (!current || !view) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) { setError('Le navigateur a bloqué la fenêtre d’export. Autorisez les fenêtres surgissantes pour Novacab puis réessayez.'); return; }
    printWindow.opener = null;
    const statusLabel = Q_STATUS[current.status]?.label || current.status;
    const answerLabel = { yes: 'Oui', no: 'Non', na: 'N/A' };
    const esc = value => String(value ?? '').replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c]));
    const questionRows = allQuestions(view).map((q, index) => {
      const a = answers[q.id] || {};
      return `<section class="question"><div class="qtitle">${index + 1}. ${esc(q.label)}</div>${q.help ? `<p class="help">${esc(q.help)}</p>` : ''}<p><b>Réponse :</b> ${esc(answerLabel[a.answer] || 'Sans réponse')}${a.answer && a.confirmed ? ' · Confirmée' : ''}</p>${a.comment ? `<p><b>Commentaire :</b> ${esc(a.comment).replace(/\n/g, '<br>')}</p>` : ''}</section>`;
    }).join('');
    const generatedAt = new Date().toLocaleString('fr-FR');
    const pendingWarning = current.status === 'draft' ? '<p class="notice">Document de travail — brouillon non validé. Il ne constitue pas une validation LCB-FT.</p>' : current.status === 'pending_validation' ? '<p class="notice">Document en attente de validation — aucune validation finale n’est attestée.</p>' : current.status === 'validated' ? `<p class="validated">Validé le ${esc(fmt(current.validatedAt))} par ${esc(current.validatedByName || '—')}</p>` : '<p class="notice">Version historique — consulter le statut avant toute utilisation.</p>';
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Questionnaire LCB-FT — ${esc(client?.nom || 'Client')}</title><style>
      @page{size:A4;margin:18mm}*{box-sizing:border-box}body{font:11pt/1.45 Arial,sans-serif;color:#172033}h1{font-size:20pt;margin:0 0 5px}h2{font-size:14pt;margin:24px 0 10px}.muted{color:#64748b}.meta{display:grid;grid-template-columns:1fr 1fr;gap:7px 20px;padding:13px;background:#f1f5f9;border-radius:8px;margin:18px 0}.notice{padding:10px;background:#fff7ed;border-left:4px solid #d97706}.validated{padding:10px;background:#ecfdf5;border-left:4px solid #059669}.question{padding:11px 0;border-bottom:1px solid #dbe2ea;break-inside:avoid}.qtitle{font-weight:700}.help{color:#64748b;font-size:9pt;margin:4px 0}.question p{margin:5px 0}.comment{white-space:pre-wrap}.footer{margin-top:25px;padding-top:10px;border-top:1px solid #cbd5e1;color:#64748b;font-size:8pt}@media print{button{display:none}}
      </style></head><body><h1>Questionnaire LCB-FT</h1><div class="muted">${esc(client?.nom || 'Client')} · Dossier ${esc(caseRow?.id || '')}</div>${pendingWarning}<div class="meta"><div><b>Statut :</b> ${esc(statusLabel)}</div><div><b>Version :</b> ${esc(current.versionNumber)}</div><div><b>Modèle :</b> v${esc(current.templateVersion)}</div><div><b>Auteur :</b> ${esc(current.createdByName || '—')}</div><div><b>Créé le :</b> ${esc(fmt(current.createdAt))}</div><div><b>Mis à jour le :</b> ${esc(fmt(current.updatedAt))}</div><div><b>Soumis le :</b> ${esc(fmt(current.submittedAt))}</div><div><b>Soumis par :</b> ${esc(current.submittedByName || '—')}</div><div><b>Validé le :</b> ${esc(fmt(current.validatedAt))}</div><div><b>Validé par :</b> ${esc(current.validatedByName || '—')}</div></div><h2>Réponses</h2>${questionRows}<h2>Commentaire général</h2><p>${esc((editable ? draft.generalComment : current.generalComment) || 'Aucun commentaire.').replace(/\n/g, '<br>')}</p>${current.revisionReason ? `<h2>Motif de révision</h2><p>${esc(current.revisionReason)}</p>` : ''}${current.validationComment ? `<h2>Commentaire de validation</h2><p>${esc(current.validationComment)}</p>` : ''}<div class="footer">Export généré le ${esc(generatedAt)} depuis Novacab Process. Le statut indiqué correspond à la version exportée. ${dirty ? 'Attention : des modifications locales non encore enregistrées sont incluses dans cet export.' : ''}</div><script>window.addEventListener('load',()=>{window.focus();window.print()})</script></body></html>`;
    printWindow.document.open(); printWindow.document.write(html); printWindow.document.close();
  }

  if (missing) return <div className="lq-missing"><Database size={26} /><strong>Migrations SQL à appliquer</strong>
    <span>Exécutez <code>20261112_pilotage_lcbft_core_fix_audit.sql</code> puis <code>20261112_pilotage_lcbft_questionnaire.sql</code> dans le SQL Editor Supabase.</span>
    <button className="secondary-button" onClick={() => load()}><RefreshCw size={14} /> Vérifier à nouveau</button></div>;

  const status = current ? Q_STATUS[current.status] : null;
  const dlg = dialog ? DIALOGS[dialog] : null;

  return <div className="lq">
    <div className="lq-top">
      <button className="back-link" onClick={back}><ArrowLeft size={15} /> Retour au dossier</button>
      <div className="lq-title">
        <div><div className="eyebrow">QUESTIONNAIRE LCB-FT</div><h3>{client?.nom}</h3></div>
        {current && <div className="lq-badges"><span className="lq-chip">Version {current.versionNumber}</span><span className={`lq-chip ${status.tone}`}>{status.label}</span><span className="lq-chip soft">Modèle v{current.templateVersion}</span></div>}
      </div>
      <div className="lq-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'form'} className={tab === 'form' ? 'on' : ''} onClick={() => switchTab('form')}><ClipboardList size={14} /> Questionnaire</button>
        <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => switchTab('history')}><History size={14} /> Versions et historique</button>
        <button role="tab" aria-selected={tab === 'template'} className={tab === 'template' ? 'on' : ''} onClick={() => switchTab('template')}><Settings2 size={14} /> Modèle du cabinet</button>
      </div>
    </div>

    {error && <div className="lq-alert ko" role="alert"><AlertCircle size={15} /><span>{error}</span>{conflict && <button className="secondary-button" onClick={reloadServerVersion}>Recharger la version serveur</button>}</div>}
    {notice && <div className="lq-alert ok" role="status"><CheckCircle2 size={15} /><span>{notice}</span></div>}
    {loading && !versions.length && <div className="lq-empty"><RefreshCw size={20} className="spin" /><span>Chargement du questionnaire…</span></div>}

    {tab === 'form' && !loading && !current && template && <div className="lq-start">
      <div className="lq-start-icon"><FilePlus2 size={22} /></div>
      <div><strong>Aucun questionnaire pour ce dossier</strong>
        <p>Le questionnaire reprend le modèle du cabinet (version {template.version}, {template.questions.filter(q => q.active).length} questions). Vous pourrez y ajouter des questions propres à ce client, répondre par Oui, Non ou N/A, commenter, et enregistrer à tout moment sans avoir tout rempli.</p>
        <button className="primary-button" onClick={start} disabled={busy}><FilePlus2 size={15} /> {busy ? 'Création…' : 'Démarrer le questionnaire'}</button></div>
    </div>}

    {tab === 'form' && current && view && <>
      {versions.length > 1 && <div className="lq-versions-bar" aria-label="Versions du questionnaire">
        {versions.map(v => <button key={v.id} className={v.id === selectedId ? 'on' : ''} onClick={() => selectVersion(v.id)}>v{v.versionNumber}<small>{Q_STATUS[v.status].label}</small></button>)}
      </div>}

      {current.revisionReason && <div className="lq-info"><RotateCcw size={14} /><span><b>Révision de la version {versions.find(v => v.id === current.revisionOf)?.versionNumber ?? current.versionNumber - 1}</b> — {current.revisionReason}</span></div>}
      {current.status === 'validated' && <div className="lq-info ok"><ShieldCheck size={14} /><span>Validé le {fmt(current.validatedAt)} par {current.validatedByName || '—'}{current.validationComment ? ` — « ${current.validationComment} »` : ''}. Ce questionnaire est figé ; pour le faire évoluer, ouvrez une révision.</span></div>}
      {current.status === 'pending_validation' && <div className="lq-info lock"><Clock3 size={14} /><span>Soumis le {fmt(current.submittedAt)} par {current.submittedByName || '—'}. Les réponses sont verrouillées pendant la validation.</span></div>}
      {current.status === 'superseded' && <div className="lq-info lock"><Lock size={14} /><span>Version remplacée par une version validée plus récente. Conservée pour l’historique.</span></div>}
      {editable && pending.length > 0 && <div className="lq-info amber"><RotateCcw size={14} /><span>{pending.length} réponse(s) reprise(s) de la version précédente à <b>reconfirmer</b>.</span>
        <button className="text-button inline" onClick={() => setDraft(d => ({ ...d, answers: confirmAllPending(d.answers) }))}>Tout confirmer en l’état</button></div>}

      <div className="lq-progress">
        <div className="lq-bar" role="progressbar" aria-valuenow={prog.percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${prog.percent}%` }} /></div>
        <div className="lq-progress-meta"><b>{prog.confirmed}/{prog.total}</b> question(s) traitée(s)
          <span className="lq-counts"><i className="yes">Oui {prog.counts.yes}</i><i className="no">Non {prog.counts.no}</i><i className="na">N/A {prog.counts.na}</i></span></div>
      </div>

      <ol className="lq-list">
        {allQuestions(view).map((q, i) => <QuestionCard key={q.id} q={q} n={i + 1} a={answers[q.id] || emptyAnswer()} editable={editable && !busy}
          flagged={showProblems && problems.some(p => p.id === q.id)}
          onAnswer={v => setDraft(d => ({ ...d, answers: setAnswer(d.answers, q.id, v) }))}
          onComment={t => setDraft(d => ({ ...d, answers: setComment(d.answers, q.id, t) }))}
          onConfirm={() => setDraft(d => ({ ...d, answers: confirmAnswer(d.answers, q.id) }))}
          onRemove={q.custom ? () => removeCustom(q.id) : null} />)}
      </ol>

      {editable && <div className="lq-custom">
        <label htmlFor="lq-custom-input"><MessageSquarePlus size={14} /> Question propre à ce dossier</label>
        <div><input id="lq-custom-input" className="form-input" value={customLabel} maxLength={LIMITS.label} onChange={e => { setCustomLabel(e.target.value); setCustomError(''); }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }} placeholder="Ex. : Le client a-t-il des bénéficiaires effectifs établis à l’étranger ?" />
          <button className="secondary-button" onClick={addCustom}><Plus size={14} /> Ajouter</button></div>
        {customError ? <small className="err">{customError}</small> : <small>N’existe que dans ce questionnaire (et ses révisions) ; n’affecte pas le modèle du cabinet.</small>}
      </div>}

      <div className="lq-general">
        <label htmlFor="lq-general">Commentaire général du questionnaire</label>
        {editable ? <textarea id="lq-general" className="form-input" rows={3} maxLength={LIMITS.general} value={draft.generalComment} onChange={e => setDraft(d => ({ ...d, generalComment: e.target.value }))} placeholder="Éléments de contexte utiles à la lecture des réponses…" />
          : <p>{current.generalComment || <em>Aucun commentaire.</em>}</p>}
        <small>Ne saisissez pas ici d’informations relatives à une éventuelle déclaration de soupçon.</small>
      </div>

      {editable && showProblems && problems.length > 0 && <div className="lq-problems" role="alert"><strong>{problems.length} point(s) à compléter avant la soumission</strong>
        {problems.map(p => <button key={p.id} onClick={() => scrollTo(p.id)}>{p.message}<ChevronRight size={12} /></button>)}</div>}

      {dlg && <div className="lq-dialog" role="dialog" aria-label={dlg.title}><strong>{dlg.title}</strong>
        <textarea className="form-input" rows={3} autoFocus value={dialogText} onChange={e => setDialogText(e.target.value)} placeholder={dlg.hint} />
        <div><button className="secondary-button" onClick={() => setDialog(null)}>Annuler</button>
          <button className={`primary-button ${dlg.tone === 'danger' ? 'danger' : ''}`} disabled={busy || dialogText.trim().length < dlg.min} onClick={confirmDialog}>{dlg.confirm}</button></div></div>}

      {editable && saveState === 'offline' && <div className="lq-info amber"><AlertCircle size={14} /><span>Les modifications ne sont pas encore sur le serveur. Gardez cette page ouverte ; la synchronisation reprendra au retour de la connexion. Ne fermez pas l'onglet tant que l'enregistrement n'est pas confirmé.</span></div>}
      {editable && saveState === 'conflict' && <div className="lq-info amber"><AlertCircle size={14} /><span>Pour éviter tout écrasement, l'enregistrement automatique est suspendu. Vous pouvez recharger la version serveur, ce qui abandonnera les modifications de cet onglet.</span><button className="text-button inline" onClick={reloadServerVersion} disabled={busy}>Recharger la version serveur</button></div>}

      <div className="lq-actionbar">
        <div className="lq-save-state" aria-live="polite">
          {editable ? <>
            {saveState === 'saving' && <span><RefreshCw size={13} className="lq-spin" /> Enregistrement en cours…</span>}
            {saveState === 'pending' && <span className="warn"><Clock3 size={13} /> Enregistrement programmé…</span>}
            {saveState === 'offline' && <span className="warn"><AlertCircle size={13} /> Hors connexion · non synchronisé</span>}
            {saveState === 'error' && <span className="warn"><AlertCircle size={13} /> Échec de l'enregistrement</span>}
            {saveState === 'conflict' && <span className="warn"><AlertCircle size={13} /> Conflit · intervention requise</span>}
            {saveState === 'saved' && !dirty && <span><CheckCircle2 size={13} /> {savedAt ? `Enregistré à ${savedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : `Enregistré · modifié le ${fmt(current.updatedAt)}`}</span>}
            {dirty && saveState === 'saved' && <span className="warn"><AlertCircle size={13} /> Modifications en attente</span>}
          </> : <span><Lock size={13} /> Lecture seule</span>}
        </div>
        <div className="lq-actions">
          <button className="secondary-button" onClick={exportQuestionnairePdf} disabled={saveState === 'saving'} title="Exporter cette version en PDF via la fenêtre d’impression"><FileDown size={14} /> Exporter PDF</button>
          {editable && <>
            <button className="secondary-button" onClick={doSave} disabled={busy || !dirty || saveState === 'saving'}><Save size={14} /> Enregistrer maintenant</button>
            <button className="primary-button" onClick={submit} disabled={busy || dirty || saveState !== 'saved'} title={problems.length ? `${problems.length} point(s) à compléter` : 'Soumettre à validation'}><Send size={14} /> Soumettre à validation{problems.length > 0 && <em className="lq-count">{problems.length}</em>}</button>
          </>}
          {current.status === 'pending_validation' && <>
            {canTransition('withdraw', current, ctx).ok && <button className="secondary-button" onClick={() => openDialog('withdraw')} disabled={busy}><Undo2 size={14} /> Retirer la soumission</button>}
            {canTransition('reject', current, ctx).ok && <button className="secondary-button" onClick={() => openDialog('reject')} disabled={busy}><XCircle size={14} /> Refuser</button>}
            {canTransition('validate', current, ctx).ok && <button className="primary-button" onClick={() => openDialog('validate')} disabled={busy}><ShieldCheck size={14} /> Valider</button>}
            {!canTransition('validate', current, ctx).ok && <small className="lq-why">{canTransition('validate', current, ctx).reason}</small>}
          </>}
          {current.status === 'validated' && canTransition('revise', current, ctx).ok && <button className="primary-button" onClick={() => openDialog('revise')} disabled={busy}><RotateCcw size={14} /> Réviser le questionnaire</button>}
        </div>
      </div>
    </>}

    {tab === 'history' && !loading && <HistoryTab versions={versions} events={events} selectedId={selectedId} onSelect={selectVersion} />}

    {tab === 'template' && template && <TemplateEditor template={template} versions={templateVersions} canEdit={canEditTemplate} busy={busy} onPublish={publishTemplate} />}
  </div>;
}

function QuestionCard({ q, n, a, editable, flagged, onAnswer, onComment, onConfirm, onRemove }) {
  const required = a.answer && (q.commentRequiredOn || []).includes(a.answer);
  const [open, setOpen] = useState(Boolean(a.comment));
  const showComment = open || Boolean(a.comment) || required;
  const unconfirmed = a.answer && !a.confirmed;
  const missingRequired = required && !String(a.comment || '').trim();
  return <li id={`lq-${q.id}`} className={`lq-q ${a.answer ? 'answered' : ''} ${unconfirmed ? 'reconfirm' : ''} ${flagged ? 'flag' : ''}`}>
    <span className="lq-num">{String(n).padStart(2, '0')}</span>
    <div className="lq-q-body">
      <p className="lq-label" id={`lq-l-${q.id}`}>{q.label}</p>
      {q.help && <small className="lq-help">{q.help}</small>}
      {q.custom && <span className="lq-tag">Propre à ce dossier</span>}
      {editable
        ? <div className="lq-answers" role="radiogroup" aria-labelledby={`lq-l-${q.id}`} onKeyDown={e => {
          const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
          if (!keys.includes(e.key)) return;
          e.preventDefault();
          const currentIndex = ANSWER_OPTIONS.findIndex(o => o.value === a.answer);
          const base = currentIndex < 0 ? 0 : currentIndex;
          const nextIndex = e.key === 'Home' ? 0 : e.key === 'End' ? ANSWER_OPTIONS.length - 1
            : (base + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) + ANSWER_OPTIONS.length) % ANSWER_OPTIONS.length;
          const next = ANSWER_OPTIONS[nextIndex];
          onAnswer(next.value);
          e.currentTarget.querySelectorAll('[role="radio"]')[nextIndex]?.focus();
        }}>
          {ANSWER_OPTIONS.map((o, index) => <button key={o.value} type="button" role="radio" aria-checked={a.answer === o.value}
            tabIndex={a.answer ? (a.answer === o.value ? 0 : -1) : (index === 0 ? 0 : -1)}
            className={`${o.value} ${a.answer === o.value ? 'on' : ''}`} onClick={() => onAnswer(o.value)}>{o.label}</button>)}
          {unconfirmed && <button type="button" className="lq-confirm" onClick={onConfirm}><CheckCircle2 size={13} /> Confirmer « {ANSWER_LABEL[a.answer]} »</button>}
          {!showComment && <button type="button" className="lq-addcomment" onClick={() => setOpen(true)}><MessageSquarePlus size={13} /> Commentaire</button>}
          {onRemove && <button type="button" className="lq-remove" onClick={onRemove} title="Retirer cette question"><Trash2 size={13} /></button>}
        </div>
        : <div className="lq-readonly">{a.answer ? <span className={`lq-pill ${a.answer}`}>{ANSWER_LABEL[a.answer]}</span> : <span className="lq-pill none">Sans réponse</span>}</div>}
      {unconfirmed && editable && <small className="lq-reconfirm-note">Réponse reprise de la version précédente — à confirmer.</small>}
      {editable && showComment && <textarea className={`form-input lq-comment ${missingRequired ? 'req' : ''}`} rows={2} maxLength={LIMITS.comment} value={a.comment || ''} onChange={e => onComment(e.target.value)}
        placeholder={required ? 'Commentaire obligatoire pour cette réponse…' : 'Commentaire (facultatif)…'} aria-label={`Commentaire de la question ${n}`} />}
      {!editable && a.comment && <p className="lq-comment-ro">{a.comment}</p>}
    </div>
  </li>;
}

function HistoryTab({ versions, events, selectedId, onSelect }) {
  const [openIds, setOpenIds] = useState(new Set());
  const vOf = id => versions.find(v => v.id === id)?.versionNumber;
  const toggle = id => setOpenIds(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return <div className="lq-history">
    <h4>Versions</h4>
    {!versions.length && <div className="lq-empty"><span>Aucune version pour ce dossier.</span></div>}
    {versions.map(v => <button key={v.id} className={`lq-vrow ${v.id === selectedId ? 'on' : ''}`} onClick={() => onSelect(v.id)}>
      <b>v{v.versionNumber}</b><span className={`lq-chip ${Q_STATUS[v.status].tone}`}>{Q_STATUS[v.status].label}</span>
      <span className="lq-vmeta">{v.status === 'validated' || v.validatedAt ? `Validé le ${fmt(v.validatedAt)} par ${v.validatedByName}` : `Modifié le ${fmt(v.updatedAt)}`}{v.revisionReason ? ` · ${v.revisionReason}` : ''}</span>
      <small>Modèle v{v.templateVersion}</small></button>)}
    <h4>Journal</h4>
    <ul className="lq-events">
      {events.map(e => {
        const d = describeEvent(e); const expandable = d.lines.length > 0; const open = openIds.has(e.id);
        return <li key={e.id}>
          <div className="lq-ev-head" onClick={() => expandable && toggle(e.id)} role={expandable ? 'button' : undefined} tabIndex={expandable ? 0 : undefined} onKeyDown={ev => { if (expandable && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); toggle(e.id); } }}>
            {expandable ? (open ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span className="lq-dot" />}
            <strong>{d.label}</strong>{vOf(e.questionnaire_id) && <span className="lq-chip soft">v{vOf(e.questionnaire_id)}</span>}
            <small>{e.actor_name || 'Utilisateur'} · {fmt(e.created_at)}</small>
          </div>
          {d.comment && <p className="lq-ev-comment">« {d.comment} »</p>}
          {open && <ul className="lq-ev-lines">{d.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </li>;
      })}
      {!events.length && <li className="lq-empty">Aucun événement.</li>}
    </ul>
  </div>;
}
