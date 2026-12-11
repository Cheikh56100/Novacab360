import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, History, Info, Lock, Plus, Save, X } from 'lucide-react';
import {
  ANSWER_OPTIONS, LIMITS, cleanTemplateQuestions, describeTemplateChanges, moveItem,
  newTemplateQuestion, templatesDiffer, validateTemplate, TEMPLATE_CATEGORIES, TEMPLATE_QUESTION_TYPES,
} from './questionnaireLogic';

const fmt = d => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Modèle de questionnaire du cabinet. Versionné : publier crée une nouvelle version.
 * Une question publiée n'est jamais supprimée, seulement désactivée (l'historique des dossiers reste lisible).
 */
export default function TemplateEditor({ template, versions, canEdit, busy, onPublish }) {
  const [list, setList] = useState(template.questions);
  const [note, setNote] = useState('');
  useEffect(() => { setList(template.questions); setNote(''); }, [template.id]);

  const publishedIds = useMemo(() => new Set(template.questions.map(q => q.id)), [template.questions]);
  const errors = useMemo(() => validateTemplate(list, template.questions), [list, template.questions]);
  const changed = templatesDiffer(list, template.questions);
  const changes = useMemo(() => describeTemplateChanges(template.questions, cleanTemplateQuestions(list)), [list, template.questions]);
  const noteOk = note.trim().length >= 5;

  const patch = (i, p) => setList(l => l.map((q, k) => (k === i ? { ...q, ...p } : q)));
  const toggleReq = (i, v) => patch(i, { commentRequiredOn: list[i].commentRequiredOn.includes(v) ? list[i].commentRequiredOn.filter(x => x !== v) : [...list[i].commentRequiredOn, v] });
  const activeCount = list.filter(q => q.active).length;

  return <div className="lq-template">
    <div className="lq-info"><Info size={15} /><span>
      Ce modèle est celui du <b>cabinet</b> : il sert de base à tous les nouveaux questionnaires et aux révisions. Les questionnaires déjà ouverts ou validés conservent
      le modèle avec lequel ils ont été créés. Une question publiée ne se supprime pas, elle se <b>désactive</b>.
    </span></div>
    {!canEdit && <div className="lq-info lock"><Lock size={15} /><span>Consultation seule : la modification du modèle est réservée aux associés et experts (contrôlé aussi par la base de données).</span></div>}

    <div className="lq-template-head">
      <div><strong>Modèle version {template.version}</strong><small>{activeCount} question(s) active(s) sur {list.length}</small></div>
    </div>

    <ol className="lq-tpl-list">
      {list.map((q, i) => {
        const isNew = !publishedIds.has(q.id);
        return <li key={q.id} className={`lq-tpl-item ${q.active ? '' : 'off'}`}>
          <span className="lq-tpl-num">{i + 1}</span>
          <div className="lq-tpl-main">
            <textarea className="form-input" rows={2} value={q.label} disabled={!canEdit} maxLength={LIMITS.label} placeholder="Intitulé de la question (réponse Oui / Non / N/A)"
              onChange={e => patch(i, { label: e.target.value })} aria-label={`Intitulé de la question ${i + 1}`} />
            <input className="form-input" value={q.help} disabled={!canEdit} maxLength={LIMITS.help} placeholder="Aide à la réponse (facultatif)" onChange={e => patch(i, { help: e.target.value })} aria-label={`Aide de la question ${i + 1}`} />
            <div className="lq-tpl-classification">
              <label><span>Rubrique</span>
                <select className="form-input" value={q.category || 'entity'} disabled={!canEdit} onChange={e => patch(i, { category: e.target.value })}>
                  {TEMPLATE_CATEGORIES.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select>
              </label>
              <label><span>Nature de la question</span>
                <select className="form-input" value={q.questionType || 'risk_factor'} disabled={!canEdit} onChange={e => patch(i, { questionType: e.target.value })}>
                  {TEMPLATE_QUESTION_TYPES.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select>
              </label>
            </div>
            <div className="lq-tpl-opts">
              <span>Commentaire obligatoire si :</span>
              {ANSWER_OPTIONS.map(o => <button key={o.value} type="button" disabled={!canEdit} className={q.commentRequiredOn.includes(o.value) ? 'on' : ''} aria-pressed={q.commentRequiredOn.includes(o.value)} onClick={() => toggleReq(i, o.value)}>{o.label}</button>)}
            </div>
          </div>
          {canEdit && <div className="lq-tpl-actions">
            <button type="button" className="icon-button" title="Monter" disabled={i === 0} onClick={() => setList(l => moveItem(l, i, -1))}><ArrowUp size={14} /></button>
            <button type="button" className="icon-button" title="Descendre" disabled={i === list.length - 1} onClick={() => setList(l => moveItem(l, i, 1))}><ArrowDown size={14} /></button>
            {isNew
              ? <button type="button" className="icon-button" title="Retirer (question non encore publiée)" onClick={() => setList(l => l.filter((_, k) => k !== i))}><X size={14} /></button>
              : <button type="button" className="icon-button" title={q.active ? 'Désactiver' : 'Réactiver'} onClick={() => patch(i, { active: !q.active })}>{q.active ? <Eye size={14} /> : <EyeOff size={14} />}</button>}
          </div>}
        </li>;
      })}
    </ol>

    {canEdit && <button type="button" className="secondary-button lq-add" onClick={() => setList(l => [...l, newTemplateQuestion()])} disabled={list.length >= LIMITS.templateMax}><Plus size={14} /> Ajouter une question au modèle</button>}

    {canEdit && changed && <div className="lq-publish">
      <strong>Modifications à publier</strong>
      <ul>{changes.length ? changes.map((c, i) => <li key={i}>{c}</li>) : <li>Mise en forme modifiée</li>}</ul>
      {errors.length > 0 && <div className="lq-errors">{errors.map((e, i) => <div key={i}>{e}</div>)}</div>}
      <label className="lq-field"><span>Note de modification (obligatoire)</span>
        <input className="form-input" value={note} onChange={e => setNote(e.target.value)} placeholder="Ex. : ajout de la question sur les PPE (nouvelle procédure du cabinet)" /></label>
      <div className="lq-publish-actions">
        <button type="button" className="secondary-button" onClick={() => { setList(template.questions); setNote(''); }}>Annuler les modifications</button>
        <button type="button" className="primary-button" disabled={busy || errors.length > 0 || !noteOk} onClick={() => onPublish(cleanTemplateQuestions(list), note.trim())}><Save size={14} /> Publier la version {template.version + 1}</button>
      </div>
    </div>}

    <div className="lq-versions">
      <h4><History size={14} /> Versions du modèle</h4>
      {versions.map(v => <div key={v.id} className={`lq-version-row ${v.id === template.id ? 'current' : ''}`}>
        <b>v{v.version}</b><span>{v.changeNote || '—'}</span><small>{v.createdByName || '—'} · {fmt(v.createdAt)}</small>{v.id === template.id && <em>En vigueur</em>}
      </div>)}
    </div>
  </div>;
}
