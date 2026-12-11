import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, Check, CheckCircle2, CircleAlert, ClipboardCheck, Lightbulb,
  Minus, Plus, RefreshCw, Save, ShieldAlert, ShieldCheck, TriangleAlert,
} from 'lucide-react';
import { supabase } from '../supabase';
import {
  FACTOR_IMPACTS, RISK_AXES, RISK_LEVELS, VIGILANCE_LEVELS,
  applyIndicator, axisFactors, buildIndicators, coherenceWarnings, compareLevels, emptyAxisLevels,
  evaluatedAxesCount, impactLabel, isIndicatorApplied, levelLabel, levelRank, mergeFactors,
  newCustomFactor, normalizeAxisLevels, serializeFactors, suggestAxisLevel, validateRiskAssessment, vigilanceLabel,
} from './riskAssessment';
import { fetchCompanyBySiren } from './companyRegistry';
import { normalizeQuestionnaire } from './questionnaireLogic';

const LEVEL_ICON = { low: ShieldCheck, moderate: CircleAlert, high: ShieldAlert };
const TREND = {
  up: { Icon: ArrowUp, label: 'en hausse', cls: 'up' },
  down: { Icon: ArrowDown, label: 'en baisse', cls: 'down' },
  same: { Icon: Minus, label: 'inchangé', cls: 'same' },
};
const SOURCE_LABEL = { public: 'Données publiques', questionnaire: 'Questionnaire' };

/** Niveau de risque : texte + icône + couleur (jamais la couleur seule). */
function LevelBadge({ level, empty = 'Non évalué' }) {
  const Icon = LEVEL_ICON[level];
  return <span className={`rk-badge ${level || 'none'}`}>{Icon ? <Icon size={14} aria-hidden="true" /> : <CircleAlert size={14} aria-hidden="true" />}{level ? levelLabel(level) : empty}</span>;
}

function Meter({ level }) {
  const rank = levelRank(level);
  return <span className={`rk-meter ${level || 'none'}`} aria-hidden="true">{[1, 2, 3].map(i => <i key={i} className={i <= rank ? 'on' : ''} />)}</span>;
}

/** Choix exclusif à boutons (remplace les listes déroulantes pour les décisions clés). */
function Segmented({ label, value, options, onChange, tone, size }) {
  return <div className={`rk-seg ${size || ''}`} role="radiogroup" aria-label={label}>
    {options.map(o => <button key={o.value} type="button" role="radio" aria-checked={value === o.value}
      className={`${value === o.value ? 'on' : ''} ${tone === 'level' ? `opt-${o.value}` : ''}`}
      onClick={() => onChange(value === o.value ? '' : o.value)}>{o.label}</button>)}
  </div>;
}

export default function RiskAssessmentPanel({ caseRow, client, session, onBack, onSaved }) {
  const [questionnaire, setQuestionnaire] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [problems, setProblems] = useState([]);
  const [notice, setNotice] = useState('');
  const [riskLevel, setRiskLevel] = useState('');
  const [vigilanceLevel, setVigilanceLevel] = useState('');
  const [justification, setJustification] = useState('');
  const [factors, setFactors] = useState(() => mergeFactors([]));
  const [customInputs, setCustomInputs] = useState({});
  const [axisLevels, setAxisLevels] = useState(emptyAxisLevels());
  const [observations, setObservations] = useState('');
  const [companyData, setCompanyData] = useState(null);
  const [companyLoading, setCompanyLoading] = useState(false);
  const [companyError, setCompanyError] = useState('');
  const [knowledgeSnapshot, setKnowledgeSnapshot] = useState(null);

  async function load() {
    setLoading(true); setError('');
    try {
      const [q, h, k] = await Promise.all([
        supabase.from('lcbft_questionnaires').select('*').eq('case_id', caseRow.id).eq('status', 'validated').order('version_number', { ascending: false }).limit(1),
        supabase.from('lcbft_risk_assessments').select('id,risk_level,vigilance_level,justification,factors,observations,axis_levels,created_at,created_by_user_id,questionnaire_id,knowledge_snapshot_id').eq('case_id', caseRow.id).order('created_at', { ascending: false }).limit(30),
        supabase.from('lcbft_knowledge_snapshots').select('id,version_number,status,completeness_pct,created_at').eq('case_id', caseRow.id).order('version_number', { ascending: false }).limit(1),
      ]);
      if (q.error) throw q.error;
      if (h.error) throw h.error;
      if (k.error && !String(k.error.message||'').includes('does not exist')) throw k.error;
      setKnowledgeSnapshot(k.data?.[0] || null);
      setQuestionnaire(normalizeQuestionnaire(q.data?.[0]));
      setHistory(h.data || []);
      const last = h.data?.[0];
      if (last) {
        setRiskLevel(last.risk_level); setVigilanceLevel(last.vigilance_level); setJustification(last.justification || '');
        setObservations(last.observations || '');
        setAxisLevels(normalizeAxisLevels(last.axis_levels));
        setFactors(mergeFactors(last.factors));
      }
    } catch (e) { setError(e.message || 'Impossible de charger l’évaluation.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [caseRow.id]);

  useEffect(() => {
    const siren = client?.siren;
    if (!siren) { setCompanyData(null); setCompanyError('SIREN absent de la fiche client Novacab.'); return undefined; }
    const controller = new AbortController();
    setCompanyLoading(true); setCompanyError('');
    fetchCompanyBySiren(siren, { signal: controller.signal })
      .then(setCompanyData)
      .catch(err => { if (err.name !== 'AbortError') { setCompanyData(null); setCompanyError(err.message || 'Enrichissement public indisponible.'); } })
      .finally(() => { if (!controller.signal.aborted) setCompanyLoading(false); });
    return () => controller.abort();
  }, [client?.siren]);

  const indicators = useMemo(() => buildIndicators({ company: companyData, questionnaire }), [companyData, questionnaire]);
  const warnings = useMemo(() => coherenceWarnings({ riskLevel, vigilanceLevel, axisLevels }), [riskLevel, vigilanceLevel, axisLevels]);
  const evaluated = evaluatedAxesCount(axisLevels);
  const last = history[0];

  const updateFactor = (id, patch) => setFactors(rows => rows.map(x => x.id === id ? { ...x, ...patch } : x));
  const setAxis = (id, level) => setAxisLevels(v => ({ ...v, [id]: level || null }));
  function addCustomFactor(axisId) {
    const created = newCustomFactor(axisId, customInputs[axisId]);
    if (!created) return;
    setFactors(rows => [...rows, created]);
    setCustomInputs(v => ({ ...v, [axisId]: '' }));
  }
  const authorLabel = id => id === session?.user?.id ? 'Vous' : 'Un autre membre du cabinet';

  async function save() {
    const payload = { questionnaireId: questionnaire?.id, riskLevel, vigilanceLevel, justification, factors: serializeFactors(factors), axisLevels };
    const issues = validateRiskAssessment(payload);
    setProblems(issues); setNotice(''); setError('');
    if (issues.length) return;
    setSaving(true);
    try {
      const { error: insertError } = await supabase.from('lcbft_risk_assessments').insert({
        case_id: caseRow.id, questionnaire_id: questionnaire.id, risk_level: riskLevel,
        vigilance_level: vigilanceLevel, justification: justification.trim(), observations: observations.trim(),
        axis_levels: axisLevels, factors: payload.factors, created_by_user_id: session.user.id,
        ...(knowledgeSnapshot?.id ? { knowledge_snapshot_id: knowledgeSnapshot.id } : {}),
      });
      if (insertError) throw insertError;
      setNotice('Évaluation enregistrée dans l’historique.');
      await load(); onSaved?.();
    } catch (e) { setError(e.message || 'Enregistrement impossible.'); }
    finally { setSaving(false); }
  }

  return <div className="lcbft-risk-panel rk">
    <div className="lcbft-section-title"><div><h3><ShieldAlert size={17} /> Évaluation des risques</h3><p>{client?.nom} · analyse professionnelle documentée</p></div><button className="secondary-button" onClick={onBack}><ArrowLeft size={14} /> Retour au dossier</button></div>
    {error && <div className="lcbft-error" role="alert">{error}</div>}
    {notice && <div className="lcbft-success" role="status"><CheckCircle2 size={15} />{notice}</div>}
    {loading ? <p>Chargement de l’évaluation…</p> : <>

      <section className="rk-summary" aria-label="Synthèse de l’évaluation en cours">
        <div className="rk-global">
          <span className="rk-label">Risque global</span>
          <LevelBadge level={riskLevel} empty="À déterminer" />
          <span className="rk-label">Vigilance</span>
          <strong className="rk-vigilance">{vigilanceLabel(vigilanceLevel) || 'À déterminer'}</strong>
        </div>
        <div className="rk-profile">
          <span className="rk-label">Profil de risque par axe</span>
          {RISK_AXES.map(axis => <a key={axis.id} className="rk-profile-row" href={`#rk-axis-${axis.id}`}>
            <span>{axis.label}</span><Meter level={axisLevels[axis.id]} /><LevelBadge level={axisLevels[axis.id]} />
          </a>)}
        </div>
        <div className="rk-meta">
          <span className="rk-label">Avancement</span>
          <strong>{evaluated} axe{evaluated > 1 ? 's' : ''} sur 4 évalué{evaluated > 1 ? 's' : ''}</strong>
          <span className="rk-label">Dernière évaluation enregistrée</span>
          {last ? <><strong>{new Date(last.created_at).toLocaleDateString('fr-FR')}</strong><span className="rk-muted">Risque {levelLabel(last.risk_level).toLowerCase()} · vigilance {vigilanceLabel(last.vigilance_level).toLowerCase()}</span></> : <strong>Aucune</strong>}
        </div>
      </section>

      <div className="lcbft-notice"><ClipboardCheck size={17} /><div><strong>Base documentaire</strong><span>{questionnaire ? `Questionnaire validé v${questionnaire.versionNumber} · ${questionnaire.validatedAt ? new Date(questionnaire.validatedAt).toLocaleDateString('fr-FR') : 'date non renseignée'}` : 'Aucun questionnaire validé : l’évaluation ne peut pas être enregistrée.'}</span></div></div>

      <div className="lcbft-notice"><ClipboardCheck size={17}/><div><strong>Référence de connaissance client</strong><span>{knowledgeSnapshot ? `L’évaluation sera rattachée à l’instantané v${knowledgeSnapshot.version_number} (${knowledgeSnapshot.completeness_pct}% · ${new Date(knowledgeSnapshot.created_at).toLocaleDateString('fr-FR')}).` : 'Aucun instantané figé : créez-en un dans la rubrique Connaissance client pour rattacher la prochaine évaluation à une version datée.'}</span></div></div>

      <section className="lcbft-company-enrichment">
        <div className="lcbft-company-enrichment-head"><div><h4>Connaissance client — données publiques</h4><p>Enrichissement automatique à partir du SIREN, sans modifier la fiche Novacab.</p></div><span className={`lcbft-enrichment-status ${companyData ? 'ready' : companyLoading ? 'pending' : 'missing'}`}>{companyLoading ? 'Recherche…' : companyData ? 'Données récupérées' : 'À compléter'}</span></div>
        {companyError && <p className="lcbft-enrichment-message">{companyError}</p>}
        {companyData && <div className="lcbft-company-facts">
          <div><small>Dénomination</small><strong>{companyData.name || client?.nom || 'Non renseignée'}</strong></div>
          <div><small>Siège social</small><strong>{companyData.headquarters || 'Adresse non disponible'}</strong></div>
          <div><small>Forme juridique</small><strong>{companyData.legalForm || 'Non renseignée'}</strong></div>
          <div><small>État administratif</small><strong>{companyData.status === 'A' ? 'Active' : companyData.status === 'C' ? 'Cessée' : companyData.status || 'Non renseigné'}</strong></div>
          <div><small>Activité principale (NAF)</small><strong>{[companyData.nafCode, companyData.nafLabel].filter(Boolean).join(' — ') || 'Non renseignée'}</strong></div>
          <div><small>Dirigeants publiés</small><strong>{companyData.leaders.length ? companyData.leaders.map(x => x.name + (x.role ? ` (${x.role})` : '')).join(', ') : 'Non disponibles dans ce référentiel'}</strong></div>
        </div>}
        <small className="lcbft-enrichment-source">Source : {companyData?.source || 'API Recherche d’entreprises – DINUM'} · {companyData?.retrievedAt ? `consulté le ${new Date(companyData.retrievedAt).toLocaleString('fr-FR')}` : 'consultation à la demande du chargement du dossier'} · Données à vérifier avec les justificatifs du client.</small>
      </section>

      <section className="rk-indicators" aria-label="Indicateurs à examiner">
        <div className="rk-section-head"><h4><Lightbulb size={15} aria-hidden="true" /> Indicateurs à examiner</h4><p>Constats tirés des données publiques et du questionnaire validé. Ils n’influencent aucun niveau : retenez ceux que vous jugez pertinents.</p></div>
        {indicators.length ? <ul>{indicators.map(ind => {
          const applied = isIndicatorApplied(factors, ind);
          return <li key={ind.id}>
            <div><span className="rk-tag">{SOURCE_LABEL[ind.source]}</span><span className="rk-tag axis">{RISK_AXES.find(a => a.id === ind.axis)?.label}</span><p>{ind.text}</p></div>
            {applied ? <span className="rk-applied"><Check size={14} aria-hidden="true" /> Retenu</span>
              : <button type="button" className="secondary-button" onClick={() => setFactors(rows => applyIndicator(rows, ind))}><Plus size={14} /> Retenir comme facteur</button>}
          </li>;
        })}</ul> : <p className="rk-muted">{companyLoading ? 'Recherche en cours…' : 'Aucun indicateur détecté. Cela ne vaut pas absence de risque : ces sources ne couvrent pas tout, complétez avec votre connaissance du client.'}</p>}
      </section>

      <div className="rk-axes">
        {RISK_AXES.map(axis => {
          const rows = axisFactors(factors, axis.id);
          const retained = rows.filter(f => f.selected).length;
          const suggestion = suggestAxisLevel(factors, axis.id);
          return <section className="rk-axis" id={`rk-axis-${axis.id}`} key={axis.id} aria-labelledby={`rk-axis-title-${axis.id}`}>
            <header>
              <div><h4 id={`rk-axis-title-${axis.id}`}>{axis.label}</h4><p>{axis.help}</p></div>
              <Meter level={axisLevels[axis.id]} />
            </header>
            <Segmented label={`Niveau de risque — ${axis.label}`} value={axisLevels[axis.id] || ''} options={RISK_LEVELS} tone="level" onChange={v => setAxis(axis.id, v)} />
            {suggestion && suggestion !== axisLevels[axis.id] && <p className="rk-suggestion"><Lightbulb size={13} aria-hidden="true" /> D’après les facteurs qualifiés : <b>{levelLabel(suggestion)}</b> (indicatif).
              <button type="button" className="rk-link" onClick={() => setAxis(axis.id, suggestion)}>Appliquer</button></p>}
            <p className="rk-count">{retained ? `${retained} facteur${retained > 1 ? 's' : ''} retenu${retained > 1 ? 's' : ''}` : 'Aucun facteur retenu'}</p>
            <div className="rk-factors">
              {rows.map(f => <div className={`rk-factor ${f.selected ? 'on' : ''}`} key={f.id}>
                <label className="rk-factor-check">
                  <input type="checkbox" checked={f.selected} onChange={e => updateFactor(f.id, { selected: e.target.checked })} />
                  <span><strong>{f.label}</strong>{f.help && <small>{f.help}</small>}</span>
                </label>
                {f.selected && <div className="rk-factor-detail">
                  <Segmented size="sm" label={`Impact — ${f.label}`} value={f.impact} options={FACTOR_IMPACTS} onChange={v => updateFactor(f.id, { impact: v })} />
                  <textarea rows="2" aria-label={`Éléments factuels — ${f.label}`} value={f.comment} onChange={e => updateFactor(f.id, { comment: e.target.value })} placeholder="Éléments factuels et analyse…" />
                </div>}
              </div>)}
            </div>
            <div className="rk-add">
              <input aria-label={`Ajouter un facteur — ${axis.label}`} value={customInputs[axis.id] || ''} onChange={e => setCustomInputs(v => ({ ...v, [axis.id]: e.target.value }))}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomFactor(axis.id); } }} placeholder="Ajouter un facteur propre au cabinet" />
              <button type="button" className="secondary-button" onClick={() => addCustomFactor(axis.id)}><Plus size={14} /> Ajouter</button>
            </div>
          </section>;
        })}
      </div>

      <section className="rk-decision" aria-label="Décision">
        <div className="rk-section-head"><h4>Décision</h4><p>Le niveau global et la vigilance relèvent de votre appréciation professionnelle.</p></div>
        <div className="rk-decision-grid">
          <div><span className="rk-label">Niveau de risque global</span><Segmented label="Niveau de risque global" value={riskLevel} options={RISK_LEVELS} tone="level" onChange={setRiskLevel} /></div>
          <div><span className="rk-label">Niveau de vigilance</span><Segmented label="Niveau de vigilance" value={vigilanceLevel} options={VIGILANCE_LEVELS} onChange={setVigilanceLevel} /></div>
        </div>
        {warnings.length > 0 && <ul className="rk-warnings" role="status">{warnings.map(w => <li key={w.id}><TriangleAlert size={14} aria-hidden="true" />{w.message}</li>)}</ul>}
        <label className="lcbft-risk-justification">Motivation de la décision professionnelle<textarea rows="3" value={justification} onChange={e => setJustification(e.target.value)} placeholder="Justifiez le niveau global et les mesures de vigilance retenues…" /></label>
        <label className="lcbft-risk-justification">Observations<textarea rows="3" value={observations} onChange={e => setObservations(e.target.value)} placeholder="Observations complémentaires sur le dossier…" /></label>
        {problems.length > 0 && <div className="lcbft-error" role="alert"><strong>À compléter avant l’enregistrement :</strong><ul className="rk-problems">{problems.map(p => <li key={p}>{p}</li>)}</ul></div>}
        <button className="primary-button" onClick={save} disabled={saving || !questionnaire}><Save size={15} />{saving ? 'Enregistrement…' : 'Enregistrer une nouvelle évaluation'}</button>
        <p className="lcbft-footnote">Chaque enregistrement crée une nouvelle version historique. Les évaluations antérieures ne sont pas écrasées. La décision reste sous la responsabilité du professionnel compétent.</p>
      </section>

      <section className="lcbft-risk-history rk-history"><h4>Historique des évaluations</h4>
        {history.length ? <ol>{history.map((h, i) => {
          const trend = TREND[compareLevels(history[i + 1]?.risk_level, h.risk_level)];
          const levels = normalizeAxisLevels(h.axis_levels);
          const kept = Array.isArray(h.factors) ? h.factors : [];
          return <li key={h.id}>
            <div className="rk-history-head">
              <LevelBadge level={h.risk_level} />
              {trend && <span className={`rk-trend ${trend.cls}`}><trend.Icon size={13} aria-hidden="true" />{trend.label}</span>}
              <span className="rk-muted">Vigilance {vigilanceLabel(h.vigilance_level).toLowerCase()}</span>
              <time dateTime={h.created_at}>{new Date(h.created_at).toLocaleString('fr-FR')}</time>
            </div>
            <div className="rk-history-axes">{RISK_AXES.map(a => <span key={a.id}>{a.label} <LevelBadge level={levels[a.id]} empty="n.c." /></span>)}</div>
            <p>{h.justification}</p>
            {kept.length > 0 && <details><summary>{kept.length} facteur{kept.length > 1 ? 's' : ''} retenu{kept.length > 1 ? 's' : ''}</summary>
              <ul>{kept.map(f => <li key={f.id}><strong>{f.label}</strong>{f.impact ? ` — ${impactLabel(f.impact).toLowerCase()}` : ''}{f.comment ? <span className="rk-muted"> · {f.comment}</span> : null}</li>)}</ul></details>}
            <small className="rk-muted">{authorLabel(h.created_by_user_id)} · Questionnaire associé : {h.questionnaire_id === questionnaire?.id ? `v${questionnaire.versionNumber}` : 'version antérieure'}</small>
          </li>;
        })}</ol> : <p className="rk-muted">Aucune évaluation enregistrée.</p>}
      </section>
      <button className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={14} /> Actualiser</button>
    </>}
  </div>;
}
