import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, ChevronDown, ChevronRight, Database, FileDown, FilePlus2, Landmark, Loader2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { isActiveNovacabClient } from '../clientStatus';
import * as engagement from '../engagement/engagementApi';
import { applyToggle, validateLetter } from '../engagement/engagementLetters';
import { StateChip } from '../engagement/EngagementLettersPanel';
import EbicsPage from '../procedures/EbicsPage';
import * as api from './administrationApi';
import { SCOPE_ALL_CDM, SCOPE_CABINET, buildReports, listCdms, openReportWindow, renderReportsHtml, reportFileTitle } from './adminReports';
import {
  EBICS_ABSENCE_REASONS, EBICS_FILTERS, EBICS_STATUS, FE_FILTERS, FRAMES, LETTER_FILTERS,
  applyFeToggle, hasPa, validateFeFollowup, buildEbicsRegister, buildExceptionalRows, buildFeRegister, buildLetterRegister, frameHeadlines,
  matchesEbicsFilter, matchesFeFilter, matchesLetterFilter, parseCsv, planLetterImport,
  summarizeByCdm, summarizeEbics, summarizeEbicsByCdm, summarizeExceptional, summarizeFe, summarizeFeByCdm, summarizeRegister, summarizeEngagementLettersByCdm, planFeImport,
} from './adminHub';
import '../engagement/engagement.css';
import './administration.css';
import { downloadEbicsWorkbook } from './ebicsExcelExport.js';
import { downloadEngagementWorkbook } from './engagementExcelExport.js';
import { downloadFeWorkbook } from './feExcelExport.js';
import { synchronizeNovacabEbics } from './ebicsNovacabSync.js';
import { supabase } from '../supabase';
import FeIndicatorsPanel from './FeIndicatorsPanel';

const fmtDate = d => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR') : '');
const byName = (a, b) => a.client.nom.localeCompare(b.client.nom, 'fr', { sensitivity: 'base' });

/* ------------------------------------------------------------------ éléments communs */
const Kpi = ({ label, value, detail = '', tone = '', active, onClick }) => {
  const body = <><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</>;
  return onClick ? <button type="button" className={`adm-kpi ${tone} ${active ? 'on' : ''}`} onClick={onClick}>{body}</button> : <div className={`adm-kpi ${tone}`}>{body}</div>;
};
const Search_ = ({ value, onChange }) => <label className="eng-search"><Search size={15} /><input placeholder="Rechercher un client…" value={value} onChange={e => onChange(e.target.value)} /></label>;
const Filters = ({ items, value, onChange }) => <div className="eng-filters" role="tablist">{items.map(f => <button type="button" key={f.id} className={value === f.id ? 'on' : ''} onClick={() => onChange(f.id)}>{f.label}</button>)}</div>;
const ErrorLine = ({ error, onClose }) => error ? <div className="adm-error"><AlertCircle size={15} /><span>{error}</span><button type="button" onClick={onClose} aria-label="Fermer">×</button></div> : null;

function CdmTable({ rows, columns }) {
  if (!rows.length) return null;
  const sum = k => rows.reduce((n, r) => n + (r[k] || 0), 0);
  return <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>CDM</th>{columns.map(c => <th className="num" key={c.key}>{c.label}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r.cdm}><td><strong>{r.cdm}</strong></td>{columns.map(c => <td className="num" key={c.key}>{c.pct ? `${r[c.key]} %` : r[c.key]}</td>)}</tr>)}</tbody>
    <tfoot><tr><td>Total</td>{columns.map(c => <td className="num" key={c.key}>{c.pct ? '' : sum(c.key)}</td>)}</tr></tfoot></table></div>;
}

const FE_FILTER_IDS = new Set(FE_FILTERS.map(item => item.id));
const FE_FRAME_FILTERS = [...FE_FILTERS, ...LETTER_FILTERS.filter(item => item.id !== 'all' && !FE_FILTER_IDS.has(item.id))];

const LETTER_STATUS_SEGMENTS = [
  { key: 'notSpecified', label: 'À vérifier', tone: 'gray', color: '#9299a3' },
  { key: 'toSend', label: 'À envoyer', tone: 'red', color: '#c75b52' },
  { key: 'awaitingBoth', label: 'Attente client + expert', tone: 'amber', color: '#d5a13b' },
  { key: 'awaitingClient', label: 'Attente client', tone: 'orange', color: '#e58a45' },
  { key: 'awaitingExpert', label: 'Attente expert', tone: 'blue', color: '#5686c5' },
  { key: 'complete', label: 'Complètes', tone: 'green', color: '#439879' },
];

function EngagementLettersCdmSummary({ clients, letters }) {
  const rows = useMemo(() => summarizeEngagementLettersByCdm({ clients, letters }), [clients, letters]);
  const total = rows.reduce((n, r) => n + r.total, 0);
  const sum = key => rows.reduce((n, r) => n + r[key], 0);
  return <div className="adm-section adm-lm-cdm-summary">
    <h4>Synthèse globale par cheffe / chef de mission</h4>
    <p className="adm-muted">Toutes les lettres de mission suivies (comptabilité, facturation électronique, social, juridique et prestations exceptionnelles). Une lettre compte pour une unité.</p>
    {!total ? <p className="adm-empty">Aucune lettre de mission n’est encore enregistrée.</p> : <>
      <div className="adm-lm-chart" role="img" aria-label="Répartition des lettres de mission par chef de mission et statut">
        {rows.map(row => <div className="adm-lm-chart-row" key={row.cdm}>
          <div className="adm-lm-chart-name" title={row.cdm}>{row.cdm}</div>
          <div className="adm-lm-stack">{LETTER_STATUS_SEGMENTS.map(seg => row[seg.key] > 0 && <span key={seg.key} title={`${seg.label} : ${row[seg.key]}`} style={{ width: `${row[seg.key] / row.total * 100}%`, background: seg.color }} />)}</div>
          <strong className="adm-lm-chart-total">{row.total}</strong>
        </div>)}
      </div>
      <div className="adm-lm-legend">{LETTER_STATUS_SEGMENTS.map(seg => <span key={seg.key}><i style={{ background: seg.color }} />{seg.label}</span>)}</div>
      <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Cheffe / chef de mission</th><th className="num">Total LM</th><th className="num">À vérifier</th><th className="num">À envoyer</th><th className="num">Attente client + expert</th><th className="num">Attente client</th><th className="num">Attente expert</th><th className="num">Complètes</th><th className="num">% complètes</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.cdm}><td><strong>{r.cdm}</strong></td><td className="num">{r.total}</td><td className="num">{r.notSpecified}</td><td className="num">{r.toSend}</td><td className="num">{r.awaitingBoth}</td><td className="num">{r.awaitingClient}</td><td className="num">{r.awaitingExpert}</td><td className="num">{r.complete}</td><td className="num">{Math.round(r.complete / r.total * 100)} %</td></tr>)}</tbody>
        <tfoot><tr><td>Total cabinet</td><td className="num">{total}</td>{['notSpecified','toSend','awaitingBoth','awaitingClient','awaitingExpert','complete'].map(k => <td className="num" key={k}>{sum(k)}</td>)}<td className="num">{Math.round(sum('complete') / total * 100)} %</td></tr></tfoot></table></div>
    </>}
  </div>;
}

/* ------------------------------------------------------------------ export PDF des rapports */
function ReportExport({ frame, rows, member }) {
  const [scope, setScope] = useState(SCOPE_CABINET); const [error, setError] = useState('');
  const cdms = useMemo(() => listCdms(rows), [rows]);
  function exportPdf() {
    setError('');
    const date = new Date();
    const html = renderReportsHtml(buildReports({ frame, rows, scope }), { cabinet: member?.cabinetNom, date, title: reportFileTitle({ frame, scope, date }) });
    if (!openReportWindow(html)) setError('Le navigateur a bloqué la fenêtre d’export. Autorisez les fenêtres surgissantes pour Novacab puis réessayez.');
  }
  return <span className="adm-report-export">
    <select className="adm-select" value={scope} onChange={e => setScope(e.target.value)} aria-label="Contenu du rapport PDF">
      <option value={SCOPE_CABINET}>Rapport général du cabinet</option>
      <option value={SCOPE_ALL_CDM}>Un rapport par chef de mission (tous)</option>
      {cdms.map(c => <option key={c} value={c}>Chef de mission : {c}</option>)}
    </select>
    <button type="button" className="secondary-button" onClick={exportPdf}><FileDown size={14} /> Exporter en PDF</button>
    {frame === 'ebics' && <button type="button" className="secondary-button" onClick={() => downloadEbicsWorkbook(rows, summarizeEbics(rows), summarizeEbicsByCdm(rows), member?.cabinetNom || 'Novacab')}><FileDown size={14} /> Exporter Excel (.xlsx)</button>}
    {error && <span className="adm-error" style={{ flexBasis: '100%' }}><AlertCircle size={15} /><span>{error}</span></span>}
  </span>;
}

/* ------------------------------------------------------------------ détail d'une lettre : commentaire, objet, retrait */
function LetterDetail({ letter, busy, withLabel, onSave, onRemove }) {
  const [label, setLabel] = useState(letter.label || ''); const [notes, setNotes] = useState(letter.notes || '');
  const dirty = notes !== (letter.notes || '') || (withLabel && label !== (letter.label || ''));
  return <div className="adm-letter-detail"><div className="adm-form">
    {withLabel && <label className="wide">Objet de la lettre<input value={label} onChange={e => setLabel(e.target.value)} placeholder="Ex. : cession de parts, création d’une filiale…" /></label>}
    <label className="wide">Commentaire sur la lettre<textarea rows="2" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Précision utile (facultatif)" /></label></div>
    <div className="adm-actions" style={{ marginTop: 8 }}>
      <button type="button" className="primary-button" disabled={busy || !dirty} onClick={() => onSave(withLabel ? { label, notes } : { notes })}>{busy ? 'Enregistrement…' : 'Enregistrer la lettre'}</button>
      <button type="button" className="secondary-button danger" disabled={busy} onClick={onRemove}><Trash2 size={13} /> Retirer la lettre du suivi</button></div>
    <p className="adm-muted" style={{ margin: '6px 0 0' }}>Retirer la lettre la supprime du suivi uniquement ; le document établi dans le logiciel du cabinet n’est pas concerné.</p></div>;
}

/* ------------------------------------------------------------------ cadres lettres (compta / FE) */
function LetterFrame({ kind, ctx }) {
  const isFe = kind === 'fe';
  const type = isFe ? 'facturation_electronique' : 'comptabilite';
  const { clients, letters, setLetters, followups, setFollowups, userId, member, reload, appMode } = ctx;
  const [filter, setFilter] = useState('all'); const [search, setSearch] = useState(''); const [cdm, setCdm] = useState('');
  const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [info, setInfo] = useState(''); const [open, setOpen] = useState(''); const [platformHistory, setPlatformHistory] = useState({}); const [historyLoading, setHistoryLoading] = useState('');
  const pid = c => c.portefeuilleId || member?.portefeuilleId;
  // La facturation électronique est gérable dans les deux applications.
  // Ne pas conditionner l'édition au rôle admin : les membres habilités à accéder
  // aux outils métiers doivent pouvoir modifier le suivi FE.
  const canManageFe = ['compta', 'process'].includes(appMode);
  const canManageLetters = ['compta', 'process'].includes(appMode);
  const canEditThisFrame = isFe ? canManageFe : canManageLetters;

  const register = useMemo(() => (isFe ? buildFeRegister({ clients, letters, followups }) : buildLetterRegister({ clients, letters, type })), [isFe, clients, letters, followups, type]);
  const summary = useMemo(() => (isFe ? summarizeFe(register) : summarizeRegister(register)), [isFe, register]);
  const byCdm = useMemo(() => (isFe ? summarizeFeByCdm(register) : summarizeByCdm(register)), [isFe, register]);
  const cdms = useMemo(() => [...new Set(register.map(r => r.cdm))].sort((a, b) => a.localeCompare(b, 'fr')), [register]);
  const rows = useMemo(() => register.filter(r => (isFe ? matchesFeFilter(r, filter) : matchesLetterFilter(r, filter)) && (!cdm || r.cdm === cdm)
    && r.client.nom.toLowerCase().includes(search.trim().toLowerCase())).sort(byName), [register, filter, cdm, search, isFe]);

  const replaceLetter = l => setLetters(prev => [...prev.filter(x => x.id !== l.id), l]);
  async function change(row, patch) {
    if (!canEditThisFrame) { setError('Consultation seule dans cette application.'); return; }
    const candidate = { ...row.letter, ...patch }; const problems = validateLetter(candidate);
    if (problems.length) { setError(problems[0]); return; }
    setError(''); setBusy(row.key); const before = letters;
    setLetters(prev => prev.map(l => (l.id === row.letter.id ? candidate : l)));
    try { replaceLetter(await engagement.updateLetter(row.letter.id, patch)); } catch (e) { setLetters(before); setError(e.message || 'Enregistrement impossible.'); } finally { setBusy(''); }
  }
  async function removeLetter(row) {
    if (!canEditThisFrame) { setError('Consultation seule dans cette application.'); return; }
    if (!window.confirm(`Retirer la lettre de « ${row.client.nom} » du suivi ? Le document lui-même n’est pas concerné.`)) return;
    setBusy(row.key); setError('');
    try { await engagement.deleteLetter(row.letter.id); setLetters(prev => prev.filter(l => l.id !== row.letter.id)); setOpen(''); } catch (e) { setError(e.message || 'Suppression impossible.'); } finally { setBusy(''); }
  }
  async function follow(row) {
    if (!canEditThisFrame) { setError('Consultation seule dans cette application.'); return; }
    setBusy(row.key); setError('');
    try { replaceLetter(await engagement.createLetter({ portefeuilleId: pid(row.client), clientId: row.client.id, type, userId })); } catch (e) { setError(e.message || 'Ajout impossible.'); } finally { setBusy(''); }
  }
  async function followAll() {
    if (!canManageLetters) { setError('La gestion des lettres de mission est disponible dans les deux applications.'); return; }
    const missing = register.filter(r => !r.letter);
    if (!missing.length || !window.confirm(`Suivre la lettre pour les ${missing.length} dossier(s) qui n’en ont pas encore ? Elles seront créées « à envoyer ».`)) return;
    setBusy('all'); setError('');
    try { await api.createLettersBulk(missing.map(r => ({ portefeuilleId: pid(r.client), clientId: r.client.id, type })), userId); setInfo(`${missing.length} dossier(s) ajouté(s) au suivi.`); await reload(); } catch (e) { setError(e.message || 'Ajout impossible.'); } finally { setBusy(''); }
  }
  async function loadPlatformHistory(row) {
    if (!isFe || platformHistory[row.key]) return;
    setHistoryLoading(row.key);
    try {
      const history = await api.listFePlatformHistory(pid(row.client), row.client.id);
      setPlatformHistory(prev => ({ ...prev, [row.key]: history }));
    } catch (e) {
      setPlatformHistory(prev => ({ ...prev, [row.key]: { error: e.message || 'Historique indisponible.' } }));
    } finally { setHistoryLoading(''); }
  }

  async function saveFollowup(row, patch) {
    if (!canManageFe) { setError('La gestion de la facturation électronique est disponible dans Novacab Compta et Novacab Process.'); return; }
    const problem = validateFeFollowup(row.followup || {}, patch);
    if (problem) { setError(problem); return; }
    setBusy(row.key); setError('');
    try { const saved = await api.saveFeFollowup({ portefeuilleId: pid(row.client), clientId: row.client.id, patch, userId }); setFollowups(prev => [...prev.filter(f => f.clientId !== saved.clientId), saved]); if (isFe && ('platforms' in patch || 'paName' in patch || 'paChosenByClient' in patch)) { const history = await api.listFePlatformHistory(pid(row.client), row.client.id); setPlatformHistory(prev => ({ ...prev, [row.key]: history })); } }
    catch (e) { setError(api.getFeSchemaHelp(e) || (e.message || 'Enregistrement impossible.')); } finally { setBusy(''); }
  }

  const feKpis = isFe ? [
    { label: 'Lettre de mission non signée', value: summary.remaining, detail: `dont ${summary.letterInProgress} en cours`, filter: 'remaining_client' },
    { label: 'Plateforme choisie', value: summary.paChosen, filter: 'pa_chosen' },
    { label: 'Choix client', value: summary.paByClient, filter: 'pa_client' },
    { label: 'Annuaire', value: summary.directoryRegistered, filter: 'directory_registered' },
  ] : [];
  const cols = isFe
    ? [
      { key: 'total', label: 'Dossiers' },
      { key: 'sent', label: 'Envoyées' }, { key: 'clientSigned', label: 'Signées client' },
      { key: 'remaining', label: 'Reste (client)' }, { key: 'awaitingCabinet', label: 'Attente cabinet' },
      { key: 'diagnosticDone', label: 'Diagnostic' }, { key: 'paChosen', label: 'PA choisie' },
      { key: 'paByClient', label: 'Choix client' }, { key: 'directoryRegistered', label: 'Annuaire' },
      { key: 'opcoOpened', label: 'Compte OPCO ouvert' },
    ]
    : [{ key: 'total', label: 'Dossiers' }, { key: 'notSpecified', label: 'À vérifier' }, { key: 'sent', label: 'Envoyées' }, { key: 'clientSigned', label: 'Signées client' }, { key: 'remaining', label: 'Reste' }, { key: 'awaitingCabinet', label: 'Attente cabinet' }, { key: 'pctSigned', label: '% signées', pct: true }];

  return <section className="panel adm-detail">
    <div className={`adm-detail-head adm-premium-head ${isFe ? 'adm-fe-head' : ''}`}><div><h2>{isFe ? 'Facturation électronique' : 'Lettres de mission — Comptabilité'}</h2>
      <p>{isFe ? 'Pilotage du dispositif : diagnostic, logiciel, plateforme agréée, inscription à l’annuaire et OPCO. Le choix d’une plateforme par le client est comptabilisé immédiatement, indépendamment de la lettre de mission.' : 'Remplace « SUIVIS LM » : un dossier actif par ligne. Reste = lettre non signée par le client ; Attente cabinet = signée par le client, pas encore par l’expert.'}</p></div>
      <div className="adm-actions"><ReportExport frame={kind} rows={register} member={member} /><button type="button" className="secondary-button" onClick={() => isFe ? downloadFeWorkbook({ rows: register, cabinet: member?.cabinetNom || 'Novacab' }) : downloadEngagementWorkbook({ clients, letters, cabinet: member?.cabinetNom || 'Novacab' })}><FileDown size={14} /> Exporter Excel (.xlsx)</button>
        {!isFe && canManageLetters && summary.notTracked > 0 && <button type="button" className="secondary-button" disabled={busy === 'all'} onClick={followAll}><FilePlus2 size={14} /> Suivre les {summary.notTracked} dossiers manquants</button>}</div></div>
    <div className={`adm-kpis ${isFe ? 'adm-fe-kpis' : ''}`}>
      <Kpi label="Dossiers actifs" value={summary.total} active={filter === 'all'} onClick={() => setFilter('all')} />
      {isFe && <>{feKpis.map(k => <Kpi key={k.filter} label={k.label} value={k.value} detail={k.detail} active={filter === k.filter} onClick={() => setFilter(k.filter)} />)}</>}
      {!isFe && <>
        <Kpi label="À envoyer" value={summary.notTracked} tone={summary.notTracked ? 'red' : ''} active={filter === 'missing'} onClick={() => setFilter('missing')} />
        <Kpi label="En cours d’envoi" value={summary.toSend} active={filter === 'to_send'} onClick={() => setFilter('to_send')} />
        <Kpi label={`Signées client (${summary.pctSigned} %)`} value={summary.clientSigned} tone="green" />
        <Kpi label="Reste (client)" value={summary.remaining} active={filter === 'remaining_client'} onClick={() => setFilter('remaining_client')} />
        <Kpi label="Attente cabinet" value={summary.awaitingCabinet} active={filter === 'awaiting_expert'} onClick={() => setFilter('awaiting_expert')} />
      </>}
    </div>
    <ErrorLine error={error} onClose={() => setError('')} />
    {info && <div className="adm-ok-box">{info}</div>}
    {!isFe && <EngagementLettersCdmSummary clients={clients} letters={letters} />}
    <div className="adm-section"><h4>Synthèse par cheffe / chef de mission</h4><CdmTable rows={byCdm} columns={cols} /></div>
    <div className="adm-toolbar"><Search_ value={search} onChange={setSearch} /><select className="adm-select" value={cdm} onChange={e => setCdm(e.target.value)}><option value="">Tous les CDM</option>{cdms.map(c => <option key={c}>{c}</option>)}</select>
      <Filters items={isFe ? FE_FRAME_FILTERS : LETTER_FILTERS} value={filter} onChange={setFilter} /><span className="adm-muted">{rows.length} dossier(s)</span></div>
    <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Client</th><th>CDM</th><th>Envoyée</th><th>Signée client</th><th>Signée expert</th>{isFe && <><th>Reste client</th><th>Diagnostic</th><th>Plateforme choisie</th><th>Annuaire</th></>}<th>Statut</th></tr></thead>
      <tbody>{rows.length === 0 && <tr><td colSpan={isFe ? 11 : 6} className="adm-empty">Aucun dossier ne correspond.</td></tr>}
        {rows.map(r => <React.Fragment key={r.key}>
          <tr className={`adm-click ${open === r.key ? 'open' : ''}`} onClick={() => { if (isFe || r.letter) { const next = open === r.key ? '' : r.key; setOpen(next); if (next && isFe) loadPlatformHistory(r); } }}>
            <td><span className="adm-name">{(isFe || r.letter) && (open === r.key ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}<strong>{r.client.nom}</strong></span></td><td>{r.cdm}</td>
            {isFe && r.followup?.paChosenByClient ? (
              <td colSpan={3}><span className="adm-muted">Signatures non requises — plateforme choisie par le client</span></td>
            ) : r.letter ? (
              <>
                {[['sent', r.letter.sent, r.letter.sentAt], ['clientSigned', r.letter.clientSigned, r.letter.clientSignedAt], ['expertSigned', r.letter.expertSigned, r.letter.expertSignedAt]].map(([f, v, d]) => (
                  <td key={f} onClick={e => e.stopPropagation()}>
                    <label className="adm-check"><input type="checkbox" checked={v} disabled={busy === r.key || !canEditThisFrame} onChange={e => change(r, applyToggle(r.letter, f, e.target.checked))} /></label>
                    {d && <span className="adm-date">{fmtDate(d)}</span>}
                    {canEditThisFrame && f === 'sent' && v === null && <button type="button" className="adm-inline-action" title="Confirmer que la lettre n’a pas été envoyée" onClick={() => change(r, { sent: false, sentAt: '' })}>Confirmer « non »</button>}
                  </td>
                ))}
              </>
            ) : (
              <td colSpan={3} onClick={e => e.stopPropagation()}>{canEditThisFrame ? <button type="button" className="secondary-button" disabled={busy === r.key} onClick={() => follow(r)}>{busy === r.key ? <Loader2 size={13} className="spin" /> : <Plus size={13} />} Suivre la lettre</button> : <span className="adm-muted">Non suivie</span>}</td>
            )}
            {isFe && <><td className="adm-number">{r.followup?.paChosenByClient ? 0 : r.letter ? (r.letter.clientSigned ? 0 : 1) : '—'}</td>
              <td onClick={e => e.stopPropagation()}><label className="adm-check"><input type="checkbox" checked={!!r.followup?.diagnosticDone} disabled={busy === r.key || !canManageFe} onChange={e => saveFollowup(r, applyFeToggle(r.followup, 'diagnosticDone', e.target.checked))} /></label>{r.followup?.diagnosticAt && <span className="adm-date">{fmtDate(r.followup.diagnosticAt)}</span>}</td>
              <td onClick={e => e.stopPropagation()}>
                {(r.followup?.platforms || []).length ? <strong>{r.followup.platforms.map(p => `${p.name} (${p.usage === 'reception' ? 'réception' : p.usage === 'emission' ? 'émission' : 'les deux'})`).join(' · ')}</strong> : r.followup?.paName ? <strong>{r.followup.paName}</strong> : r.followup?.paChosenByClient ? <span className="adm-muted">nom non renseigné</span> : <span className="adm-muted">à choisir</span>}
                {r.followup?.paChosenByClient && <span className="adm-pill blue" style={{ marginLeft: 4 }}>Choix du client</span>}
                <label className="adm-check" style={{ display: 'flex', marginTop: 3 }}><input type="checkbox" checked={!!r.followup?.paChosenByClient} disabled={busy === r.key || !canManageFe} onChange={e => saveFollowup(r, { paChosenByClient: e.target.checked })} /><small>choisie par le client</small></label></td>
              <td onClick={e => e.stopPropagation()}><label className="adm-check" title="Cocher lorsque l’inscription de la société à l’annuaire a été confirmée par le cabinet"><input type="checkbox" checked={!!r.followup?.directoryRegistered} disabled={busy === r.key || !canManageFe} onChange={e => saveFollowup(r, { directoryRegistered: e.target.checked })} /></label></td></>}
            <td>{r.state === 'complete' && isFe && r.followup?.paChosenByClient ? <StateChip state="complete" /> : r.letter ? <StateChip state={r.state} /> : <span className="adm-pill red">Non suivie</span>}</td>
          </tr>
          {isFe && open === r.key && <tr className="adm-detail-row"><td colSpan={10}>{r.letter ? (r.followup?.paChosenByClient ? <div className="adm-muted">Aucune signature de lettre de mission n’est attendue : le client utilise sa propre plateforme agréée.</div> : canEditThisFrame ? <LetterDetail key={r.letter.id} letter={r.letter} busy={busy === r.key} onSave={patch => change(r, patch)} onRemove={() => removeLetter(r)} /> : <div className="adm-muted">Lettre de mission : {r.letter.sent ? 'envoyée' : 'à envoyer'} · {r.letter.clientSigned ? 'signée par le client' : 'non signée par le client'} · {r.letter.expertSigned ? 'signée par l’expert' : 'non signée par l’expert'}</div>) : <div className="adm-muted">Aucune lettre de mission enregistrée.</div>}<div className="adm-section" style={{ padding: '12px 0 0', border: 0 }}><h4>Avancement du dispositif</h4><FeForm row={r} busy={busy === r.key} canManage={canManageFe} onSave={patch => saveFollowup(r, patch)} /></div>
            <div className="adm-section" style={{ padding: 12, marginTop: 12 }}><h4>Historique des plateformes électroniques</h4>
              <p className="adm-muted">Historique conservé à partir de la mise en service. Les choix antérieurs ne sont pas reconstitués.</p>
              {historyLoading === r.key ? <p className="adm-muted">Chargement de l’historique…</p> : null}
              {platformHistory[r.key]?.error ? <p className="adm-muted">{platformHistory[r.key].error}</p> : null}
              {Array.isArray(platformHistory[r.key]) && platformHistory[r.key].length === 0 && <p className="adm-muted">Aucun événement enregistré pour le moment.</p>}
              {Array.isArray(platformHistory[r.key]) && platformHistory[r.key].map(event => <div key={event.id} className="adm-history-row" style={{ padding: '7px 0', borderTop: '1px solid var(--border, #ddd)' }}>
                <strong>{event.event_type === 'baseline' ? 'État initial au démarrage de l’historique' : 'Modification des plateformes'}</strong>
                <span className="adm-muted" style={{ marginLeft: 8 }}>{new Date(event.effective_at).toLocaleString('fr-FR')}</span>{event.changed_by_name && <span className="adm-muted" style={{ marginLeft: 8 }}>· Par {event.changed_by_name}</span>}
                <div>{(event.new_platforms || []).length ? event.new_platforms.map(p => `${p.name}${p.usage ? ` (${p.usage})` : ''}`).join(' · ') : (event.new_pa_name || (event.new_chosen_by_client ? 'Choix du client — nom non renseigné' : 'Aucune plateforme renseignée'))}</div>
                {event.event_type === 'changed' && <div className="adm-muted">Avant : {(event.old_platforms || []).map(p => p.name).join(' · ') || event.old_pa_name || 'Aucune plateforme'}</div>}
              </div>)}
            </div></td></tr>}
          {!isFe && open === r.key && r.letter && <tr className="adm-detail-row"><td colSpan={6}>{canEditThisFrame ? <LetterDetail key={r.letter.id} letter={r.letter} busy={busy === r.key} onSave={patch => change(r, patch)} onRemove={() => removeLetter(r)} /> : <div className="adm-muted">Gestion disponible dans les deux applications.</div>}</td></tr>}
        </React.Fragment>)}</tbody></table></div>

  </section>;
}

function FeForm({ row, busy, canManage = false, onSave }) {
  const f = row.followup || {};
  const [d, setD] = useState({ entity: f.entity || '', sector: f.sector || '', nafCode: f.nafCode || '', legalForm: f.legalForm || row.client.formeJuridique || '', softwareInPlace: f.softwareInPlace ?? null, softwareName: f.softwareName || '', paApproved: f.paApproved ?? null, paName: f.paName || '', platformsText: (f.platforms || []).map(p => `${p.name} | ${{ reception: 'Réception', emission: 'Émission', both: 'Les deux' }[p.usage] || 'Les deux'}`).join('\n') || f.paName || '', paChosenByClient: !!f.paChosenByClient, opcoName: f.opcoName || '', opcoBudget: f.opcoBudget || '', opcoAccount: f.opcoAccount || '', opcoAccountOpened: !!f.opcoAccountOpened, quadraMyunisoft: f.quadraMyunisoft || '', notes: f.notes || '' });
  const set = (k, v) => setD(o => ({ ...o, [k]: v }));
  const source = f.source || {};
  const yn = value => value === true ? 'Oui' : value === false ? 'Non' : 'À renseigner';
  return <div>
  <div className="adm-section" style={{ padding: 12, marginBottom: 12 }}>
    <h4>Informations transmises par le comptable — Novacab</h4>
    <p className="adm-muted">Ces informations sont synchronisées automatiquement. Elles ne sont pas modifiables dans Novacab Process.</p>
    <div className="adm-form">
      <label>Facturation électronique active<strong>{yn(source.feActive)}</strong></label>
      <label>Mandat autorisant le cabinet<strong>{yn(source.mandateAuthorized)}</strong></label>
      <label>Plateforme indiquée<strong>{source.paName || 'À renseigner'}</strong></label>
      <label>Plateforme choisie par<strong>{source.paChosenBy || 'À renseigner'}</strong></label>
      <label>Coût de mise en place<strong>{source.setupCost || 'À renseigner'}</strong></label>
    </div>
    <p className="adm-muted">Dernière synchronisation : {source.updatedAt ? new Date(source.updatedAt).toLocaleString('fr-FR') : 'En attente de synchronisation'}</p>
  </div>
  <div className="adm-form">
    <label>Entité (AXE / KOF / KAERUS)<input value={d.entity} disabled={!canManage || busy} onChange={e => set('entity', e.target.value)} /></label>
    <label>CDM<strong>{row.cdm}</strong></label>
    <label>SIREN<strong>{row.client.siren || 'À renseigner'}</strong></label>
    <label>Régime TVA de la fiche client<strong>{row.client.clientProfile?.legal?.vat_regime || 'À renseigner dans la fiche client'}</strong></label>
    <label>Régime fiscal de la fiche client<strong>{row.client.clientProfile?.legal?.tax_regime || 'À renseigner dans la fiche client'}</strong></label>
    <label>Catégorie fiscale<strong>{row.client.clientProfile?.legal?.tax_category || 'À qualifier'}</strong></label>
    <label>Secteur d’activité<input value={d.sector} disabled={!canManage || busy} onChange={e => set('sector', e.target.value)} /></label>
    <label>Code NAF<input value={d.nafCode} disabled={!canManage || busy} onChange={e => set('nafCode', e.target.value)} /></label>
    <label>Forme juridique<input value={d.legalForm} disabled={!canManage || busy} onChange={e => set('legalForm', e.target.value)} /></label>
    <label>DOSSIERS SUR QUADRA (Q) / MYUNISOFT (M)<input value={d.quadraMyunisoft} disabled={!canManage || busy} onChange={e => set('quadraMyunisoft', e.target.value)} placeholder="Quadra, MyUnisoft…" /></label>
    <label>Logiciel de facturation en place<select value={d.softwareInPlace === null ? '' : d.softwareInPlace ? 'yes' : 'no'} disabled={!canManage || busy} onChange={e => set('softwareInPlace', e.target.value === '' ? null : e.target.value === 'yes')}><option value="">Non renseigné</option><option value="yes">Oui</option><option value="no">Non</option></select></label>
    <label>Nom du logiciel<input value={d.softwareName} disabled={!canManage || busy} onChange={e => set('softwareName', e.target.value)} placeholder="Ex. EBP, Odoo, Excel…" /></label>
    <label>PA agréée<select value={d.paApproved === null ? '' : d.paApproved ? 'yes' : 'no'} disabled={!canManage || busy} onChange={e => set('paApproved', e.target.value === '' ? null : e.target.value === 'yes')}><option value="">Non renseigné</option><option value="yes">Oui</option><option value="no">Non</option></select></label>
    <label className="wide">Plateformes agréées (une par ligne : Nom | Réception, Émission ou Les deux)<textarea rows={3} value={d.platformsText} disabled={!canManage || busy} onChange={e => set('platformsText', e.target.value)} placeholder="Plateforme Alpha | Réception\nPlateforme Beta | Émission" /></label>
    <label>Plateforme principale (compatibilité historique)<input value={d.paName} disabled={!canManage || busy} onChange={e => set('paName', e.target.value)} placeholder="Ex. : MyUnisoft" /></label>
    <label>PA CHOISIE PAR<select value={d.paChosenByClient ? 'client' : 'cabinet'} disabled={!canManage || busy} onChange={e => set('paChosenByClient', e.target.value === 'client')}><option value="cabinet">Le cabinet (ou pas encore choisie)</option><option value="client">Le client, avec sa propre plateforme agréée</option></select></label>
    <label>OPCO<input value={d.opcoName} disabled={!canManage || busy} onChange={e => set('opcoName', e.target.value)} /></label>
    <label>Budget OPCO (€)<input inputMode="decimal" value={d.opcoBudget} disabled={!canManage || busy} onChange={e => set('opcoBudget', e.target.value)} /></label>
    <label>Compte OPCO<input value={d.opcoAccount} disabled={!canManage || busy} onChange={e => set('opcoAccount', e.target.value)} /></label>
    <label>COMPTE OPCO OUVERT ?<select value={d.opcoAccountOpened ? 'yes' : 'no'} disabled={!canManage || busy} onChange={e => set('opcoAccountOpened', e.target.value === 'yes')}><option value="no">Non</option><option value="yes">Oui</option></select></label>
    <label className="wide">Commentaire<textarea rows="2" value={d.notes} disabled={!canManage || busy} onChange={e => set('notes', e.target.value)} /></label>
  </div>
  {d.paChosenByClient && <p className="adm-muted" style={{ margin: '8px 0' }}>Le client a choisi sa propre plateforme : le nom est facultatif et le dossier compte comme « plateforme choisie ».</p>}
  <div className="adm-section" style={{ padding: 12, marginTop: 12 }}><h4>Accès OPCO — informations sensibles</h4><div className="adm-form"><label>Identifiant OPCO<strong>Non stocké dans Novacab Process</strong></label><label>Mot de passe OPCO<strong>Non stocké dans Novacab Process</strong></label></div><p className="adm-muted">Pour protéger les accès, les colonnes IDENTIFIANT OPCO et MDP OPCO du fichier source sont reconnues mais ne sont ni enregistrées ni réexportées. Utilisez le gestionnaire de mots de passe sécurisé du cabinet.</p></div>
  {canManage ? <button type="button" className="primary-button" disabled={busy} onClick={() => onSave({ ...d, platforms: d.platformsText.split(/\r?\n/).map(line => { const [name, usageRaw] = line.split('|').map(x => String(x || '').trim()); const usage = /réception/i.test(usageRaw) ? 'reception' : /émission/i.test(usageRaw) ? 'emission' : 'both'; return name ? { name, usage } : null; }).filter(Boolean) })}>{busy ? 'Enregistrement…' : 'Enregistrer le suivi'}</button> : <p className="adm-muted">Consultation seule dans cette application.</p>}</div>;
}

/* ------------------------------------------------------------------ lettres exceptionnelles */
function ExceptionalFrame({ ctx }) {
  const { clients, letters, setLetters, userId, member, appMode } = ctx;
  const canManage = ['compta', 'process'].includes(appMode);
  const [filter, setFilter] = useState('all'); const [search, setSearch] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState('');
  const [clientId, setClientId] = useState(''); const [label, setLabel] = useState(''); const [open, setOpen] = useState('');
  const rows = useMemo(() => buildExceptionalRows({ clients, letters }), [clients, letters]);
  const summary = useMemo(() => summarizeExceptional(rows), [rows]);
  const shown = rows.filter(r => (filter === 'all' || (filter === 'open' ? r.state !== 'complete' : r.state === filter) || (filter === 'awaiting_client' && r.state === 'awaiting_both'))
    && `${r.client.nom} ${r.letter.label}`.toLowerCase().includes(search.trim().toLowerCase()));
  const sortedClients = useMemo(() => [...clients].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' })), [clients]);

  async function add(e) {
    e.preventDefault(); if (!canManage) return; const client = clients.find(c => String(c.id) === clientId);
    if (!client) { setError('Sélectionnez le dossier concerné.'); return; }
    if (!label.trim()) { setError('Précisez l’objet de la lettre (ex. : cession de parts, changement de siège).'); return; }
    setBusy('add'); setError('');
    try { const row = await engagement.createLetter({ portefeuilleId: client.portefeuilleId || member?.portefeuilleId, clientId: client.id, type: 'prestations_exceptionnelles', label, userId }); setLetters(p => [...p, row]); setLabel(''); }
    catch (err) { setError(err.message || 'Ajout impossible.'); } finally { setBusy(''); }
  }
  async function change(row, patch) {
    if (!canManage) { setError('Gestion disponible dans les deux applications.'); return; }
    const candidate = { ...row.letter, ...patch }; const problems = validateLetter(candidate);
    if (problems.length) { setError(problems[0]); return; }
    setError(''); setBusy(row.key); const before = letters;
    setLetters(prev => prev.map(l => (l.id === row.letter.id ? candidate : l)));
    try { const saved = await engagement.updateLetter(row.letter.id, patch); setLetters(prev => prev.map(l => (l.id === saved.id ? saved : l))); } catch (e) { setLetters(before); setError(e.message || 'Enregistrement impossible.'); } finally { setBusy(''); }
  }
  async function remove(row) {
    if (!canManage) return;
    if (!window.confirm(`Retirer « ${row.letter.label} » (${row.client.nom}) du suivi ? Le document lui-même n’est pas concerné.`)) return;
    setBusy(row.key);
    try { await engagement.deleteLetter(row.letter.id); setLetters(p => p.filter(l => l.id !== row.letter.id)); } catch (e) { setError(e.message || 'Suppression impossible.'); } finally { setBusy(''); }
  }
  return <section className="panel adm-detail">
    <div className="adm-detail-head"><div><h2>Lettres de mission exceptionnelles</h2><p>Missions ponctuelles hors comptabilité courante (cession, création de filiale, changement de siège…). Une ligne par lettre : un même dossier peut en avoir plusieurs, chacune avec son objet.</p></div>
      <div className="adm-actions"><ReportExport frame="exceptional" rows={rows} member={member} /></div></div>
    <div className="adm-kpis">
      <Kpi label="Lettres suivies" value={summary.letters} active={filter === 'all'} onClick={() => setFilter('all')} /><Kpi label="Dossiers concernés" value={summary.clients} />
      <Kpi label="En cours" value={summary.open} active={filter === 'open'} onClick={() => setFilter('open')} /><Kpi label="En cours d’envoi" value={summary.toSend} tone={summary.toSend ? 'red' : ''} active={filter === 'to_send'} onClick={() => setFilter('to_send')} />
      <Kpi label="Attente client" value={summary.awaitingClient} active={filter === 'awaiting_client'} onClick={() => setFilter('awaiting_client')} /><Kpi label="Attente expert" value={summary.awaitingExpert} active={filter === 'awaiting_expert'} onClick={() => setFilter('awaiting_expert')} />
      <Kpi label="Complètes" value={summary.complete} tone="green" active={filter === 'complete'} onClick={() => setFilter('complete')} />
    </div>
    {canManage && <form className="adm-section" onSubmit={add}><h4>Nouvelle lettre exceptionnelle</h4><div className="adm-form">
      <label>Dossier<select value={clientId} onChange={e => setClientId(e.target.value)}><option value="">Sélectionner un dossier…</option>{sortedClients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
      <label className="wide" style={{ gridColumn: 'span 2' }}>Objet de la lettre<input value={label} onChange={e => setLabel(e.target.value)} placeholder="Ex. : cession de parts, création d’une filiale…" /></label>
      <button className="primary-button" disabled={busy === 'add'}>{busy === 'add' ? 'Ajout…' : <><Plus size={14} /> Ajouter au suivi</>}</button></div></form>}
    <ErrorLine error={error} onClose={() => setError('')} />
    <div className="adm-toolbar"><Search_ value={search} onChange={setSearch} /><span className="adm-muted">{shown.length} lettre(s)</span></div>
    <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Client</th><th>CDM</th><th>Objet</th><th>Envoyée</th><th>Signée client</th><th>Signée expert</th><th>Statut</th>{canManage && <th />}</tr></thead>
      <tbody>{shown.length === 0 && <tr><td colSpan={canManage ? 8 : 7} className="adm-empty">Aucune lettre exceptionnelle suivie.</td></tr>}
        {shown.map(r => <React.Fragment key={r.key}>
          <tr className={`adm-click ${open === r.key ? 'open' : ''}`} onClick={() => setOpen(open === r.key ? '' : r.key)}>
            <td><span className="adm-name">{open === r.key ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<strong>{r.client.nom}</strong></span></td><td>{r.cdm}</td><td>{r.letter.label}</td>
            {[['sent', r.letter.sent, r.letter.sentAt], ['clientSigned', r.letter.clientSigned, r.letter.clientSignedAt], ['expertSigned', r.letter.expertSigned, r.letter.expertSignedAt]].map(([f, v, d]) => <td key={f} onClick={e => e.stopPropagation()}>
              <label className="adm-check"><input type="checkbox" checked={v} disabled={busy === r.key || !canManage} onChange={e => change(r, applyToggle(r.letter, f, e.target.checked))} /></label>{d && <span className="adm-date">{fmtDate(d)}</span>}</td>)}
            <td><StateChip state={r.state} /></td>{canManage && <td onClick={e => e.stopPropagation()}><button type="button" className="eng-remove" title="Retirer du suivi" disabled={busy === r.key} onClick={() => remove(r)}>×</button></td>}</tr>
          {open === r.key && <tr className="adm-detail-row"><td colSpan={canManage ? 8 : 7}>{canManage ? <LetterDetail key={r.letter.id} withLabel letter={r.letter} busy={busy === r.key} onSave={patch => change(r, patch)} onRemove={() => remove(r)} /> : <div className="adm-muted">Gestion disponible dans les deux applications.</div>}</td></tr>}
        </React.Fragment>)}</tbody></table></div>
  </section>;
}

/* ------------------------------------------------------------------ EBICS */
function EbicsFrame({ ctx, workspace, session, onBackFromBanks }) {
  const { clients, ebicsProcedures, ebicsReasons, setEbicsReasons, userId, member, ebicsError, appMode } = ctx;
  const canManage = ['compta', 'process'].includes(appMode);
  const [bankView, setBankView] = useState(false); const [bankClient, setBankClient] = useState('');
  const openBanks = clientId => { setBankClient(clientId || ''); setBankView(true); };
  const [filter, setFilter] = useState('all'); const [search, setSearch] = useState(''); const [cdm, setCdm] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState('');
  const register = useMemo(() => buildEbicsRegister({ clients, procedures: ebicsProcedures, reasons: ebicsReasons }), [clients, ebicsProcedures, ebicsReasons]);
  const summary = useMemo(() => summarizeEbics(register), [register]);
  const byCdm = useMemo(() => summarizeEbicsByCdm(register), [register]);
  const signatureSummary = useMemo(() => ({ client: register.reduce((n, r) => n + r.banks.filter(b => b.active && b.status !== 'removed' && !b.clientSigned).length, 0), expert: register.reduce((n, r) => n + r.banks.filter(b => b.active && b.status !== 'removed' && !b.expertSigned).length, 0) }), [register]);
  const cdms = useMemo(() => [...new Set(register.map(r => r.cdm))].sort((a, b) => a.localeCompare(b, 'fr')), [register]);
  const rows = useMemo(() => register.filter(r => matchesEbicsFilter(r, filter) && (!cdm || r.cdm === cdm) && r.client.nom.toLowerCase().includes(search.trim().toLowerCase())).sort(byName), [register, filter, cdm, search]);
  async function toggleEbicsSignature(bank, signatory, signed) {
    if (!canManage) return;
    setBusy(`${bank.id}:${signatory}`); setError('');
    try {
      await api.setEbicsSignature({ procedure: bank.procedure, signatory, signed, userId });
      await ctx.reload();
    } catch (e) { setError(e.message || 'Enregistrement de la signature impossible.'); }
    finally { setBusy(''); }
  }
  if (bankView && canManage) return <section className="panel adm-detail adm-bank-management">
    <div className="adm-detail-head"><div><div className="adm-bank-kicker">PASSERELLE BANCAIRE</div><h2>Gestion des banques EBICS</h2><p>Un espace centralisé pour gérer les banques associées aux dossiers, suivre leur activation et contrôler la couverture EBICS du portefeuille.</p></div>
      <div className="adm-actions"><button type="button" className="secondary-button" onClick={() => { setBankView(false); onBackFromBanks(); }}><ArrowLeft size={14} /> Retour au suivi par dossier</button></div></div>
    {canManage && <div className="adm-embedded"><EbicsPage key={bankClient || 'all'} workspace={workspace} session={session} initialClientId={bankClient} /></div>}
  </section>;
  const cols = [{ key: 'total', label: 'Dossiers' }, { key: 'covered', label: 'Équipés' }, { key: 'uncovered', label: 'Reste à équiper' }, { key: 'inProgress', label: 'dont En cours' }, { key: 'clientRefusal', label: 'Refus client' }, { key: 'pctCovered', label: '% équipés', pct: true }];
  return <section className="panel adm-detail">
    <div className="adm-detail-head"><div><h2>EBICS</h2><p>Un dossier est équipé dès qu’au moins une banque a un EBICS actif et validé. « En cours » est inclus dans « Reste à équiper ». Les refus client sont isolés et exclus du taux d’équipement ; les rejets bancaires restent dans le reste à équiper avec leur mention.</p></div>
      <div className="adm-actions"><ReportExport frame="ebics" rows={register} member={member} />{canManage && <button type="button" className="secondary-button" onClick={() => openBanks('')}><Landmark size={14} /> Gérer les banques</button>}</div></div>
    {ebicsError && <div className="adm-error"><AlertCircle size={15} /><span>{ebicsError}</span></div>}
    <div className="adm-kpis">
      <Kpi label="Dossiers actifs" value={summary.total} active={filter === 'all'} onClick={() => setFilter('all')} />
      <Kpi label={`Équipés (${summary.pctCovered} %)`} value={summary.covered} tone="green" active={filter === 'covered'} onClick={() => setFilter('covered')} />
      <Kpi label="Reste à équiper" value={summary.uncovered} active={filter === 'uncovered'} onClick={() => setFilter('uncovered')} />
      <Kpi label="dont En cours" value={summary.inProgress} active={filter === 'in_progress'} onClick={() => setFilter('in_progress')} />
      <Kpi label="Refus client" value={summary.clientRefusal} tone={summary.clientRefusal ? 'red' : ''} active={filter === 'client_refusal'} onClick={() => setFilter('client_refusal')} />
      <Kpi label="Rejets banque" value={summary.blocked} tone={summary.blocked ? 'red' : ''} active={filter === 'blocked'} onClick={() => setFilter('blocked')} />
      {canManage && <Kpi label="Sans motif" value={summary.withoutReason} tone={summary.withoutReason ? 'red' : ''} active={filter === 'no_reason'} onClick={() => setFilter('no_reason')} />}
      <Kpi label="Banques suivies" value={summary.banks} />
    </div>
    <div className="adm-kpis adm-ebics-signature-kpis">
      <Kpi label="Mandats restant à signer par les clients" value={signatureSummary.client} tone={signatureSummary.client ? 'red' : 'green'} />
      <Kpi label="Mandats restant à signer par les experts-comptables" value={signatureSummary.expert} tone={signatureSummary.expert ? 'red' : 'green'} />
    </div>
    <ErrorLine error={error} onClose={() => setError('')} />
    <div className="adm-section"><h4>Synthèse par cheffe / chef de mission</h4><CdmTable rows={byCdm} columns={cols} /></div>
    <div className="adm-toolbar"><Search_ value={search} onChange={setSearch} /><select className="adm-select" value={cdm} onChange={e => setCdm(e.target.value)}><option value="">Tous les CDM</option>{cdms.map(c => <option key={c}>{c}</option>)}</select>
      <Filters items={EBICS_FILTERS} value={filter} onChange={setFilter} /><span className="adm-muted">{rows.length} dossier(s)</span></div>
    <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Client</th><th>CDM</th><th>Banques</th><th>Signature client</th><th>Signature expert-comptable</th><th>Statut</th>{canManage && <th /> }</tr></thead>
      <tbody>{rows.length === 0 && <tr><td colSpan={canManage ? 7 : 6} className="adm-empty">Aucun dossier ne correspond.</td></tr>}
        {rows.map(r => { return <tr key={r.key}><td><a href={`/?client_id=${encodeURIComponent(r.client.id)}#clients`} style={{color:"inherit",textDecoration:"underline",textDecorationColor:"#aab8c8"}} title={`Ouvrir la fiche de ${r.client.nom}`}><strong>{r.client.nom}</strong></a></td><td>{r.cdm}</td>
          <td>{r.banks.length ? r.banks.map(b => <span key={b.id} className={`adm-pill ${EBICS_STATUS[b.status]?.tone || ''}`} title={b.activatedAt ? `Activé le ${fmtDate(b.activatedAt)}` : ''}>{b.name} · {EBICS_STATUS[b.status]?.label || b.status}</span>) : <span className="adm-muted">Aucune banque suivie</span>}</td>
          <td>{r.banks.filter(b => b.active && b.status !== 'removed').length ? r.banks.filter(b => b.active && b.status !== 'removed').map(b => <label key={b.id} className="adm-ebics-signature-check"><input type="checkbox" checked={b.clientSigned} disabled={!canManage || busy === `${b.id}:client`} onChange={e => toggleEbicsSignature(b, 'client', e.target.checked)} /><span>{b.name} · {b.clientSigned ? 'Signé' : 'En attente'}</span></label>) : <span className="adm-muted">—</span>}</td>
          <td>{r.banks.filter(b => b.active && b.status !== 'removed').length ? r.banks.filter(b => b.active && b.status !== 'removed').map(b => <label key={b.id} className="adm-ebics-signature-check"><input type="checkbox" checked={b.expertSigned} disabled={!canManage || busy === `${b.id}:expert`} onChange={e => toggleEbicsSignature(b, 'expert', e.target.checked)} /><span>{b.name} · {b.expertSigned ? 'Signé' : 'En attente'}</span></label>) : <span className="adm-muted">—</span>}</td>
          <td>{r.covered ? <span className="adm-pill green">Équipé</span> : r.clientRefusal ? <span className="adm-pill red">Refus client</span> : r.bankRejected ? <span className="adm-pill red">Rejet banque</span> : r.inProgress ? <span className="adm-pill amber">En cours</span> : <span className="adm-pill">À lancer</span>}</td>
          
          {canManage && <td style={{ whiteSpace: 'nowrap' }}><button type="button" className="secondary-button" onClick={() => openBanks(r.client.id)}>Gérer</button></td>}</tr>; })}</tbody></table></div>
  </section>;
}

/* ------------------------------------------------------------------ page */
export default function AdministrationHubPage({ appMode = 'process', workspace, session, onRefreshWorkspace }) {
  const member = workspace?.member; const userId = session?.user?.id; const portefeuilleId = member?.portefeuilleId || '';
  const [frame, setFrame] = useState('ebics'); const [feTab, setFeTab] = useState('suivi');
  const [letters, setLetters] = useState([]); const [followups, setFollowups] = useState([]); const [ebicsProcedures, setEbicsProcedures] = useState([]); const [ebicsReasons, setEbicsReasons] = useState({});
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [syncingEbics, setSyncingEbics] = useState(false); const [syncMessage, setSyncMessage] = useState(''); const [missingLetters, setMissingLetters] = useState(false); const [feError, setFeError] = useState(''); const [ebicsError, setEbicsError] = useState('');
  const clients = useMemo(() => (workspace?.clients || []).filter(isActiveNovacabClient), [workspace?.clients]);

  const load = useCallback(async () => {
    setLoading(true); setError(''); setFeError(''); setEbicsError('');
    const [l, f, p, r] = await Promise.allSettled([engagement.listAll(), api.listFeFollowups(portefeuilleId), api.listEbicsProcedures(portefeuilleId), api.listEbicsReasons(portefeuilleId)]);
    if (l.status === 'fulfilled') { setLetters(l.value); setMissingLetters(false); } else if (engagement.isMissingEngagementSchema(l.reason)) setMissingLetters(true); else setError(l.reason?.message || 'Chargement des lettres impossible.');
    if (f.status === 'fulfilled') setFollowups(f.value); else { setFollowups([]); setFeError(api.getFeSchemaHelp(f.reason) || (f.reason?.message || '')); }
    if (p.status === 'fulfilled') setEbicsProcedures(p.value); else setEbicsError(p.reason?.message || 'Chargement des banques EBICS impossible.');
    if (r.status === 'fulfilled') setEbicsReasons(r.value); else setEbicsReasons({});
    setLoading(false);
  }, [portefeuilleId]);
  async function refreshAndSync() {
    setSyncingEbics(true); setSyncMessage(''); setError('');
    try {
      const refreshedWorkspace = onRefreshWorkspace ? await onRefreshWorkspace() : null;
      if (onRefreshWorkspace && !refreshedWorkspace) throw new Error('Lecture Novacab non confirmée. Vérifiez la connexion puis réessayez.');
      await load();
      const currentProcedures = await api.listEbicsProcedures(portefeuilleId);
      setEbicsProcedures(currentProcedures);
      const freshClients = (refreshedWorkspace?.clients || clients).filter(isActiveNovacabClient);
      const result = await synchronizeNovacabEbics({
        supabase, clients: freshClients, existingProcedures: currentProcedures,
        portefeuilleId, userId,
      });
      setSyncMessage(`Synchronisation Novacab terminée : ${result.inserted} banque(s) créée(s), ${result.updated} mise(s) à jour sur ${result.sourceCount} banque(s) source.`);
      await load();
    } catch (e) {
      setError(`Actualisation EBICS impossible : ${e?.message || 'Erreur inconnue'}`);
    } finally {
      setSyncingEbics(false);
    }
  }
  useEffect(() => { load(); }, [load]);

  const heads = useMemo(() => {
    const ebics = summarizeEbics(buildEbicsRegister({ clients, procedures: ebicsProcedures, reasons: ebicsReasons }));
    const lm = summarizeRegister(buildLetterRegister({ clients, letters, type: 'comptabilite' }));
    // Le compteur de la tuile FE doit utiliser la synthèse enrichie des choix client,
    // comme le tableau détaillé (un choix client vaut une validation).
    const fe = summarizeFe(buildFeRegister({ clients, letters, followups }));
    const exceptional = summarizeExceptional(buildExceptionalRows({ clients, letters }));
    return frameHeadlines({ ebics, lm, fe, exceptional });
  }, [clients, letters, followups, ebicsProcedures, ebicsReasons]);

  // Les banques EBICS se modifient dans le cadre EBICS : on relit les données en le quittant pour que les synthèses restent justes.
  const pickFrame = id => { if (frame === 'ebics' && id !== 'ebics') load(); setFrame(id); };

  const ctx = { clients, letters, setLetters, followups, setFollowups, ebicsProcedures, ebicsReasons, setEbicsReasons, userId, member, reload: load, ebicsError, appMode };

  return <div className="adm-hub">
    <div className="page-heading"><div><div className="eyebrow">OUTILS MÉTIERS DU CABINET</div><h1>Outils administratifs</h1>
      <p>Gérez les outils opérationnels du cabinet : EBICS, lettres de mission, facturation électronique et lettres exceptionnelles. Les demandes et validations administratives restent dans Administration & Direction.</p></div>
      <button className="secondary-button refresh-action" onClick={refreshAndSync} disabled={loading || syncingEbics}><RefreshCw size={15} className={loading || syncingEbics ? 'spin' : ''} /> {syncingEbics ? 'Synchronisation…' : 'Actualiser'}</button></div>
    {missingLetters && <div className="adm-note-line"><Database size={16} /><span>La table de suivi des lettres n’existe pas encore : appliquer <code>20261227_pilotage_engagement_letters_tracking.sql</code> dans le SQL Editor Supabase, puis actualiser.</span></div>}
    {feError && <div className="adm-note-line"><Database size={16} /><span>{feError}</span></div>}
    <ErrorLine error={error} onClose={() => setError('')} />{syncMessage && <div className="adm-note-line"><Database size={16} /><span>{syncMessage} Les étapes, commentaires et responsables Process sont conservés.</span></div>}
    <div className="adm-frames">{FRAMES.map(f => { const h = heads[f.id]; return <button type="button" key={f.id} className={`adm-frame ${f.color} ${frame === f.id ? 'on' : ''}`} onClick={() => pickFrame(f.id)} aria-pressed={frame === f.id}>
      <h3>{f.title}</h3><p>{f.desc}</p><div className="big"><strong>{loading ? '…' : h.main}</strong><span>{h.caption}</span></div>
      <div className="adm-bar"><i style={{ width: `${h.pct}%` }} /></div>{!loading && (h.alerts ? <span className="adm-alert">{h.alerts} à traiter</span> : <span className="adm-ok">Rien en attente</span>)}</button>; })}</div>
    {!loading && frame === 'ebics' && <EbicsFrame ctx={ctx} workspace={workspace} session={session} onBackFromBanks={load} />}
    {!loading && frame === 'lm' && !missingLetters && <LetterFrame key="lm" kind="lm" ctx={ctx} />}
    {!loading && frame === 'fe' && <div className="adm-subtabs" role="tablist" aria-label="Facturation électronique">
      <button type="button" className={feTab === 'suivi' ? 'on' : ''} onClick={() => setFeTab('suivi')} role="tab" aria-selected={feTab === 'suivi'}>Suivi opérationnel</button>
      <button type="button" className={feTab === 'indicateurs' ? 'on' : ''} onClick={() => setFeTab('indicateurs')} role="tab" aria-selected={feTab === 'indicateurs'}>Indicateurs</button>
    </div>}
    {!loading && frame === 'fe' && feTab === 'suivi' && !missingLetters && <LetterFrame key="fe" kind="fe" ctx={ctx} />}
    {!loading && frame === 'fe' && feTab === 'indicateurs' && <FeIndicatorsPanel workspace={workspace} followups={followups} error={feError} />}
    {!loading && frame === 'exceptional' && !missingLetters && <ExceptionalFrame ctx={ctx} />}
    {loading && <div className="panel adm-empty"><Loader2 className="spin" size={22} /><div>Chargement des suivis…</div></div>}
  </div>;
}
