import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, ClipboardCheck, Save, ShieldCheck } from 'lucide-react';
import { supabase } from '../supabase';
import { compareMissionReviews } from './comparison';

const sections = [
  { title: 'Prise de connaissance', subtitle: 'Connaissance du client et de son environnement', items: [
    ['meeting','Le cabinet a-t-il rencontré le client pour prendre connaissance de ses besoins et découvrir l’entreprise ?','answer'],
  ]},
  { title: 'Analyse des risques du client', subtitle: 'Appréciation des risques liés à l’entité et à son environnement', items: [
    ['activity_risk','Quel est le niveau de risque de l’activité ?','risk'],
    ['legal_structure','La structure juridique est-elle complexe ?','both'],
    ['information_system','Le système d’information présente-t-il des risques en matière de fiabilité, de sécurité ou de conformité légale ?','both'],
    ['accounting_org','L’organisation actuelle de la comptabilité (personnel, niveau de formation, type de travaux confiés…) peut-elle engendrer un risque pour la mission ?','both'],
    ['tax_social_events','L’entreprise a-t-elle connu des événements fiscaux ou sociaux significatifs (contrôles, sanctions, ajustements…) au cours des dernières années ?','both'],
  ]},
  { title: 'Analyse des besoins du client', subtitle: 'Organisation et périmètre des travaux', items: [
    ['task_split','La répartition des tâches comptables (saisie, rapprochements, déclarations, etc.) entre le client et le cabinet est-elle définie de manière fiable et conforme aux attentes de la mission ?','answer'],
    ['entry_volume','Le volume d’écritures attendu est-il clairement estimé ?','answer'],
    ['technical_specifics','L’activité du client comporte-t-elle des spécificités comptables, fiscales ou sociales nécessitant des travaux techniques ou approfondis (valorisation, provisions, règles sectorielles, etc.) ?','answer'],
    ['deadlines','Les délais spécifiques à respecter (demandes particulières du client…) ont-ils été collectés ?','answer'],
  ]},
  { title: 'Analyse de la faisabilité de la mission', subtitle: 'Indépendance, compétences et ressources du cabinet', items: [
    ['independence','Le cabinet est-il indépendant vis-à-vis du client ?','answer'],
    ['competence','Le cabinet a-t-il la compétence pour réaliser cette mission ?','answer'],
    ['resources','Le cabinet dispose-t-il des moyens adéquats pour assurer cette mission dans de bonnes conditions (notamment de délai) ?','answer'],
  ]},
  { title: 'Analyse des dispositions de lutte anti-blanchiment', subtitle: 'Lien avec le questionnaire LCB-FT du dossier', items: [
    ['lcbft_done','Le questionnaire sur la lutte anti-blanchiment a-t-il été complété ?','answer'],
  ]},
  { title: 'Lettre au confrère', subtitle: 'Situation du client auprès d’un autre professionnel', items: [
    ['other_accountant','Le client fait-il déjà appel aux services d’un professionnel de l’expertise comptable ?','answer'],
  ]},
];
const riskOptions = ['Faible', 'Moyen', 'Élevé'];
const answerOptions = [{ value: 'yes', label: 'Oui' }, { value: 'no', label: 'Non' }, { value: 'na', label: 'N/A' }];

const styles = `
.mm-page{color:var(--text,#202938);max-width:1180px;margin:0 auto;padding-bottom:36px}
.mm-hero{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:22px}
.mm-eyebrow{font-size:11px;font-weight:800;letter-spacing:.12em;color:#64748b;text-transform:uppercase;margin-bottom:7px}
.mm-hero h1{font-size:28px;line-height:1.2;margin:0 0 7px;font-weight:750;color:var(--text,#182230)}
.mm-hero p{margin:0;color:var(--muted,#667085);font-size:14px}
.mm-badge{display:inline-flex;align-items:center;gap:7px;padding:8px 11px;border:1px solid #dbe5ef;background:#f7fafc;color:#40536b;border-radius:999px;font-size:12px;font-weight:650;white-space:nowrap}
.mm-card{background:var(--panel,#fff);border:1px solid var(--border,#e5eaf0);border-radius:14px;box-shadow:0 3px 12px rgba(16,24,40,.045);overflow:hidden;margin-bottom:16px}
.mm-client{padding:18px 20px;display:grid;grid-template-columns:minmax(220px,1.7fr) minmax(150px,.7fr);gap:16px;background:#fbfcfe}
.mm-field label,.mm-question label{display:block;font-size:12px;font-weight:700;color:#536174;margin-bottom:7px}
.mm-field select,.mm-field input,.mm-control select{width:100%;min-height:40px;border:1px solid #d6dee8;border-radius:8px;padding:8px 11px;background:#fff;color:#263445;font:inherit;font-size:13px;outline:none}
.mm-field select:focus,.mm-field input:focus,.mm-control select:focus,.mm-comment:focus{border-color:#7b9bc0;box-shadow:0 0 0 3px rgba(70,120,170,.12)}
.mm-section{margin-bottom:16px}
.mm-section-head{padding:16px 20px 13px;background:#f7f9fc;border-bottom:1px solid #e8edf3;display:flex;align-items:center;gap:12px}
.mm-section-number{width:29px;height:29px;border-radius:9px;background:#e8eff7;color:#345777;display:grid;place-items:center;font-size:13px;font-weight:800;flex:none}
.mm-section-head h2{font-size:15px;margin:0;font-weight:750;color:#26384c}
.mm-section-head p{font-size:12px;color:#7b8796;margin:3px 0 0}
.mm-questions{padding:0 20px}
.mm-question{padding:15px 0;border-bottom:1px solid #edf0f4;display:grid;grid-template-columns:minmax(0,1fr) minmax(155px,205px) minmax(155px,205px);gap:16px;align-items:center}
.mm-question:last-child{border-bottom:0}
.mm-question-text{font-size:13px;line-height:1.5;font-weight:600;color:#344256}
.mm-control label{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#8792a1;font-weight:800;margin-bottom:5px}
.mm-comment-wrap{padding:0 20px 17px}
.mm-comment{width:100%;box-sizing:border-box;resize:vertical;border:1px solid #dce3eb;border-radius:8px;padding:10px 12px;font:inherit;font-size:12px;color:#344256;background:#fff}
.mm-bottom{padding:19px 20px}
.mm-bottom h2{font-size:15px;margin:0 0 12px;color:#26384c}
.mm-decision{display:flex;flex-wrap:wrap;gap:12px}
.mm-decision label{display:flex;align-items:center;gap:9px;border:1px solid #dce3eb;border-radius:9px;padding:12px 14px;font-size:13px;font-weight:600;cursor:pointer;flex:1;min-width:260px}
.mm-decision input{accent-color:#315f89;width:16px;height:16px}
.mm-actions{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:18px}
.mm-save{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:9px;padding:11px 16px;background:#315f89;color:#fff;font-size:13px;font-weight:700;cursor:pointer}
.mm-save:disabled{opacity:.55;cursor:wait}
.mm-notice{font-size:13px;color:#365b48}
.mm-help{font-size:11px;color:#8591a0;margin:12px 0 0}
.mm-compare{padding:18px 20px}.mm-compare h2{font-size:15px;margin:0 0 7px;color:#26384c}.mm-compare-intro{font-size:12px;color:#748195;margin:0 0 12px}.mm-diff{display:grid;grid-template-columns:minmax(0,1fr) 1fr 1fr;gap:10px;padding:10px 0;border-top:1px solid #edf0f4;font-size:12px}.mm-diff strong{color:#344256}.mm-diff span{color:#64748b}.mm-diff em{font-style:normal;color:#315f89;font-weight:700}.mm-empty{font-size:12px;color:#64748b;padding:8px 0}
@media(max-width:760px){.mm-hero{display:block}.mm-badge{margin-top:12px}.mm-client{grid-template-columns:1fr}.mm-question{grid-template-columns:1fr 1fr;gap:10px}.mm-question-text{grid-column:1/-1}.mm-control select{min-width:0}.mm-questions{padding:0 14px}.mm-section-head,.mm-bottom{padding-left:14px;padding-right:14px}.mm-comment-wrap{padding-left:14px;padding-right:14px}}
`;

export default function MaintienMissionPage({ workspace, session }) {
  const clients = workspace?.clients || [];
  const [clientId,setClientId] = useState('');
  const [year,setYear] = useState(String(new Date().getFullYear()-1));
  const [answers,setAnswers] = useState({});
  const [comment,setComment] = useState('');
  const [decision,setDecision] = useState('');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [previousReview,setPreviousReview] = useState(null);
  const [loadingReview,setLoadingReview] = useState(false);
  const [reviewLoadError,setReviewLoadError] = useState('');
  const client = clients.find(c=>String(c.id)===String(clientId));
  const setAnswer = (id,field,value) => setAnswers(prev=>({...prev,[id]:{...(prev[id]||{}),[field]:value}}));
  useEffect(() => {
    let active = true;
    async function loadReviews() {
      if (!client || !/^\d{4}$/.test(year)) { setPreviousReview(null); return; }
      setLoadingReview(true); setReviewLoadError('');
      try {
        const base = supabase.from('pilotage_maintien_missions').select('*').eq('portefeuille_id', client.portefeuille_id).eq('client_id', String(client.id));
        const [currentResult, previousResult] = await Promise.all([
          base.eq('exercice', Number(year)).maybeSingle(),
          supabase.from('pilotage_maintien_missions').select('*').eq('portefeuille_id', client.portefeuille_id).eq('client_id', String(client.id)).eq('exercice', Number(year)-1).maybeSingle(),
        ]);
        if (currentResult.error) throw currentResult.error;
        if (previousResult.error) throw previousResult.error;
        if (!active) return;
        const saved = currentResult.data;
        setAnswers(saved?.answers || {}); setComment(saved?.comment || ''); setDecision(saved?.decision || '');
        setPreviousReview(previousResult.data || null);
      } catch (e) { if (active) setReviewLoadError(`Chargement des réexamens impossible : ${e.message}`); }
      finally { if (active) setLoadingReview(false); }
    }
    loadReviews();
    return () => { active = false; };
  }, [clientId, year, client?.portefeuille_id]);
  const comparison = useMemo(() => compareMissionReviews(previousReview, { exercice: Number(year), answers, decision }), [previousReview, year, answers, decision]);
  async function save() {
    setNotice('');
    if(!client) { setNotice('Sélectionnez un client.'); return; }
    if(!year || !/^\d{4}$/.test(year)) { setNotice('Indiquez un exercice valide.'); return; }
    if(!decision) { setNotice('La décision de l’expert-comptable est nécessaire.'); return; }
    setBusy(true);
    try {
      const payload = { portefeuille_id: client.portefeuille_id, client_id: String(client.id), exercice: Number(year), answers, comment, decision, decided_by: session?.user?.id, decided_at: new Date().toISOString(), updated_by: session?.user?.id };
      const { error } = await supabase.from('pilotage_maintien_missions').upsert(payload,{onConflict:'portefeuille_id,client_id,exercice'});
      if(error) throw error;
      setNotice('Réexamen enregistré.');
    } catch(e) { setNotice(`Enregistrement impossible : ${e.message}`); }
    finally { setBusy(false); }
  }
  return <div className="mm-page">
    <style>{styles}</style>
    <header className="mm-hero">
      <div><div className="mm-eyebrow">Passerelle métier · Réexamen annuel</div><h1>Maintien de mission</h1><p>Réexamen annuel de la relation client et décision de poursuite de la mission.</p></div>
      <div className="mm-badge"><CalendarDays size={15}/> Revue annuelle</div>
    </header>
    <div className="mm-card mm-client">
      <div className="mm-field"><label htmlFor="mm-client">Client concerné</label><select id="mm-client" value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">Sélectionner un client…</option>{clients.map(c=><option key={c.id} value={c.id}>{c.nom}</option>)}</select></div>
      <div className="mm-field"><label htmlFor="mm-year">Exercice réexaminé</label><input id="mm-year" value={year} onChange={e=>setYear(e.target.value)} inputMode="numeric" maxLength={4}/></div>
    </div>
    <div className="mm-card mm-compare" aria-live="polite"><h2>Comparaison automatique avec N-1</h2><p className="mm-compare-intro">{loadingReview ? 'Chargement des deux exercices…' : reviewLoadError || (previousReview ? `Réexamen ${previousReview.exercice} comparé à ${year}. Les écarts suivent les réponses actuellement affichées.` : `Aucun réexamen enregistré pour ${Number(year)-1} : la comparaison apparaîtra dès qu’un exercice antérieur sera disponible.`)}</p>{previousReview && comparison.changes.length===0 && !loadingReview && <div className="mm-empty">Aucun écart détecté sur les réponses et la décision comparables.</div>}{previousReview && comparison.changes.map(change=><div className="mm-diff" key={change.id}><strong>{change.questionId==='decision' ? 'Décision de maintien' : (sections.flatMap(x=>x.items).find(x=>x[0]===change.questionId)?.[1] || change.questionId)}{change.field==='risk'?' · Niveau de risque':''}</strong><span>N-1 : {change.previous}</span><em>N : {change.current}</em></div>)}</div>
    {sections.map((section,index)=><section className="mm-card mm-section" key={section.title}>
      <div className="mm-section-head"><div className="mm-section-number">{index+1}</div><div><h2>{section.title}</h2><p>{section.subtitle}</p></div></div>
      <div className="mm-questions">{section.items.map(([id,label,type])=><div className="mm-question" key={id}>
        <div className="mm-question-text">{label}</div>
        {type!=='risk'&&<div className="mm-control"><label htmlFor={`mm-answer-${id}`}>Réponse</label><select id={`mm-answer-${id}`} value={answers[id]?.value||''} onChange={e=>setAnswer(id,'value',e.target.value)}><option value="">Choisir…</option>{answerOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>}
        {(type==='risk'||type==='both')&&<div className="mm-control"><label htmlFor={`mm-risk-${id}`}>Niveau de risque</label><select id={`mm-risk-${id}`} value={answers[id]?.risk||''} onChange={e=>setAnswer(id,'risk',e.target.value)}><option value="">Choisir…</option>{riskOptions.map(v=><option key={v} value={v}>{v}</option>)}</select></div>}
      </div>)}</div>
      <div className="mm-comment-wrap"><textarea className="mm-comment" aria-label={`Commentaires : ${section.title}`} placeholder="Commentaire ou éléments justificatifs (facultatif)" rows={2} value={answers[`section_${index}_comment`]?.value||''} onChange={e=>setAnswer(`section_${index}_comment`,'value',e.target.value)}/></div>
    </section>)}
    <div className="mm-card mm-bottom"><h2>Commentaire général</h2><textarea className="mm-comment" value={comment} onChange={e=>setComment(e.target.value)} rows={3} placeholder="Observations complémentaires…"/><div style={{height:20}}/><h2><ShieldCheck size={17} style={{verticalAlign:'-3px',marginRight:7}}/>Décision réservée à l’expert-comptable</h2>
      <div className="mm-decision"><label><input type="radio" name="mm-decision" checked={decision==='maintain'} onChange={()=>setDecision('maintain')}/>Je décide de maintenir la mission de présentation.</label><label><input type="radio" name="mm-decision" checked={decision==='stop'} onChange={()=>setDecision('stop')}/>Je décide de ne pas maintenir la mission de présentation.</label></div>
      <div className="mm-actions"><button className="mm-save" onClick={save} disabled={busy}><Save size={16}/>{busy?'Enregistrement…':'Enregistrer le réexamen'}</button>{notice&&<span className="mm-notice" role="status">{notice}</span>}</div>
      <p className="mm-help"><ClipboardCheck size={13} style={{verticalAlign:'-2px',marginRight:5}}/>Un réexamen par client et par exercice. La décision reste manuelle et relève de l’expert-comptable.</p>
    </div>
  </div>;
}
