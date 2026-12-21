import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Circle, Database, FilePlus2, Loader2, Plus, Trash2 } from 'lucide-react';
import * as api from './engagementApi';
import {
  EVENT_LABELS, LETTER_TYPE_BY_ID, STATES,
  addableTypes, applyToggle, letterState, letterTitle, missingStandardTypes, remainingSteps, validateLetter,
} from './engagementLetters';
import './engagement.css';

const fmtDateTime = d => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '');

export function StateChip({ state }) {
  const s = STATES[state] || STATES.to_send;
  return <span className={`eng-chip ${s.tone}`}>{s.label}</span>;
}

/**
 * Suivi des lettres de mission historiques d'un client existant.
 * Pas de rédaction ni de chiffrage : seulement envoyée / signée client / signée expert, par type de lettre.
 */
export default function EngagementLettersPanel({ ownerKind, ownerId, portefeuilleId, userId, canEdit = true, onChange }) {
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [adding, setAdding] = useState(false);
  const [newType, setNewType] = useState('');
  const [newLabel, setNewLabel] = useState('');

  const load = useCallback(async () => {
    if (!ownerId) { setLoading(false); setLetters([]); return; }
    setLoading(true); setError('');
    try {
      const rows = await api.listForClient(portefeuilleId, ownerId);
      setLetters(rows); setMissing(false);
    } catch (e) { if (api.isMissingEngagementSchema(e)) setMissing(true); else setError(e.message || 'Chargement des lettres impossible.'); }
    finally { setLoading(false); }
  }, [ownerKind, ownerId, portefeuilleId]);
  useEffect(() => { load(); }, [load]);

  const commit = next => { setLetters(next); onChange?.(next); };
  const addable = useMemo(() => addableTypes(letters), [letters]);
  const missingStandard = useMemo(() => missingStandardTypes(letters), [letters]);
  useEffect(() => { if (!addable.some(t => t.id === newType)) setNewType(addable[0]?.id || ''); }, [addable, newType]);

  async function create(type, label = '') {
    setError('');
    try {
      const row = await api.createLetter({ portefeuilleId, clientId: ownerId, type, label, userId });
      return row;
    } catch (e) { setError(e.message || 'Ajout impossible.'); return null; }
  }
  async function addOne() {
    const type = LETTER_TYPE_BY_ID[newType];
    if (!type) return;
    if (type.needsLabel && !newLabel.trim()) { setError('Précisez l’objet de la lettre (ex. : cession de parts, création d’une filiale).'); return; }
    setAdding(true);
    const row = await create(type.id, newLabel);
    setAdding(false);
    if (row) { commit([...letters, row]); setNewLabel(''); }
  }
  async function addStandard() {
    setAdding(true);
    const created = [];
    for (const t of missingStandard) { const row = await create(t); if (row) created.push(row); }
    setAdding(false);
    if (created.length) commit([...letters, ...created]);
  }

  async function change(letter, patch) {
    const candidate = { ...letter, ...patch };
    const problems = validateLetter(candidate);
    if (problems.length) { setError(problems[0]); return; }
    setError(''); setBusyId(letter.id);
    const previous = letters;
    commit(letters.map(l => (l.id === letter.id ? candidate : l)));
    try {
      const saved = await api.updateLetter(letter.id, patch);
      commit(previous.map(l => (l.id === letter.id ? saved : l)));
    } catch (e) { commit(previous); setError(e.message || 'Enregistrement impossible.'); }
    finally { setBusyId(''); }
  }
  const toggle = (letter, field, value) => change(letter, applyToggle(letter, field, value));

  async function remove(letter) {
    if (!window.confirm(`Retirer « ${letterTitle(letter)} » du suivi ? Le document lui-même n’est pas concerné.`)) return;
    setBusyId(letter.id); setError('');
    try { await api.deleteLetter(letter.id); commit(letters.filter(l => l.id !== letter.id)); }
    catch (e) { setError(e.message || 'Suppression impossible.'); }
    finally { setBusyId(''); }
  }

  if (!ownerId) return <p className="eng-empty">Enregistrez d’abord le dossier pour suivre ses lettres de mission.</p>;
  if (missing) return <div className="eng-notice"><Database size={16} /><span>Appliquez la migration <code>20261227_pilotage_engagement_letters_tracking.sql</code> dans le SQL Editor Supabase, puis actualisez.</span></div>;

  return <div className="eng-panel">
    <p className="eng-intro">Les lettres de mission sont rédigées et émises dans le logiciel du cabinet. Indiquez ici où en est chacune.</p>
    {error && <div className="eng-error"><AlertCircle size={15} /><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Fermer">×</button></div>}
    {loading ? <div className="eng-loading"><Loader2 className="spin" size={16} /> Chargement…</div>
      : letters.length === 0 ? <div className="eng-empty"><strong>Aucune lettre suivie pour l’instant.</strong><span>Ajoutez les lettres prévues pour ce dossier : comptabilité, facturation électronique, prestations exceptionnelles…</span></div>
      : <div className="eng-cards">{letters.map(l => <LetterCard key={l.id} letter={l} canEdit={canEdit} busy={busyId === l.id} onToggle={toggle} onChange={change} onRemove={remove} />)}</div>}
    {canEdit && !loading && <div className="eng-add">
      {missingStandard.length > 0 && <button type="button" className="secondary-button" disabled={adding} onClick={addStandard}>
        <FilePlus2 size={14} /> Ajouter {missingStandard.map(t => LETTER_TYPE_BY_ID[t].label.toLowerCase()).join(' + ')}
      </button>}
      {addable.length > 0 && <div className="eng-add-form">
        <label><span>Autre lettre</span>
          <select className="form-input" value={newType} onChange={e => setNewType(e.target.value)}>
            {addable.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select></label>
        {LETTER_TYPE_BY_ID[newType]?.needsLabel && <label className="grow"><span>Objet de la lettre</span>
          <input className="form-input" value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder="Ex. : cession de parts, changement de siège…" /></label>}
        <button type="button" className="secondary-button" disabled={adding || !newType} onClick={addOne}>{adding ? <Loader2 className="spin" size={14} /> : <Plus size={14} />} Ajouter</button>
      </div>}
    </div>}
  </div>;
}

function LetterCard({ letter, canEdit, busy, onToggle, onChange, onRemove }) {
  const [note, setNote] = useState(letter.notes);
  useEffect(() => setNote(letter.notes), [letter.notes]);
  const state = letterState(letter);
  const steps = remainingSteps(letter);
  const rows = [
    ['sent', 'Envoyée au client', letter.sent, letter.sentAt, 'sentAt'],
    ['clientSigned', 'Signée par le client', letter.clientSigned, letter.clientSignedAt, 'clientSignedAt'],
    ['expertSigned', 'Signée par l’expert', letter.expertSigned, letter.expertSignedAt, 'expertSignedAt'],
  ];
  return <article className={`eng-card ${state}`} aria-busy={busy}>
    <header>
      <div><strong>{letterTitle(letter)}</strong>{steps.length > 0 && <small>Reste : {steps.join(' · ')}</small>}</div>
      <StateChip state={state} />
      {canEdit && <button type="button" className="eng-remove" title="Retirer du suivi" disabled={busy} onClick={() => onRemove(letter)}><Trash2 size={14} /></button>}
    </header>
    {letter.signatureProvider === 'yousign' && <div className={`eng-yousign-state ${letter.signatureStatus || 'not_started'}`}>
      <strong>Signature Yousign</strong>
      <span>{({draft:'Brouillon Yousign',pending:'En attente d’envoi',ongoing:'Signature en cours',completed:'Signature terminée',declined:'Signature refusée',expired:'Demande expirée',error:'Erreur de signature'})[letter.signatureStatus] || 'Demande initialisée'}</span>
      {letter.signatureCompletedAt && <small>Terminée le {fmtDateTime(letter.signatureCompletedAt)}</small>}
      {letter.signatureError && <small role="alert">{letter.signatureError}</small>}
    </div>}
    <div className="eng-steps">
      {rows.map(([field, label, checked, date, dateField]) => <div className={`eng-step ${checked ? 'done' : ''}`} key={field}>
        <label>
          <input type="checkbox" checked={checked} disabled={!canEdit || busy} onChange={e => onToggle(letter, field, e.target.checked)} />
          {checked ? <CheckCircle2 size={16} /> : <Circle size={16} />}
          <span>{label}</span>
        </label>
        {checked ? <input className="form-input eng-date" type="date" aria-label={`Date — ${label}`} disabled={!canEdit || busy} value={date || ''}
          onChange={e => onChange(letter, { [dateField]: e.target.value })} /> : <em>—</em>}
      </div>)}
    </div>
    <label className="eng-note"><span>Note (facultatif)</span>
      <input className="form-input" value={note} disabled={!canEdit || busy} placeholder="Ex. : relance envoyée le…, en attente du cachet"
        onChange={e => setNote(e.target.value)} onBlur={() => { if (note !== letter.notes) onChange(letter, { notes: note }); }} /></label>
    {letter.history.length > 0 && <details className="eng-history"><summary>Historique ({letter.history.length})</summary>
      <ul>{[...letter.history].reverse().map((h, i) => <li key={i}><span>{fmtDateTime(h.at)}</span>{EVENT_LABELS[h.event] || h.event}</li>)}</ul></details>}
  </article>;
}
