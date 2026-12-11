import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, AlertTriangle, CheckCircle2, History, Save, ShieldCheck } from 'lucide-react';
import { supabase } from '../supabase';

const FACTORS = [
  { group:'Client et structure', items:[['pep','Client, bénéficiaire effectif ou représentant ayant un statut PPE ou un lien PPE'],['ownership','Structure de détention complexe, opaque ou difficile à comprendre'],['non_cooperative','Difficulté à identifier ou vérifier le bénéficiaire effectif'],['reputation','Informations défavorables ou incohérences documentées']] },
  { group:'Géographie', items:[['country_risk','Lien avec un pays ou territoire présentant un risque géographique accru'],['sanctions','Exposition à des sanctions ou mesures restrictives à vérifier'],['cross_border','Flux ou activités transfrontaliers inhabituels au regard du profil']] },
  { group:'Activité et opérations', items:[['cash','Usage important d’espèces ou de moyens de paiement atypiques'],['complex_ops','Opérations complexes, inhabituelles ou sans justification économique apparente'],['high_value','Volumes ou montants élevés / incohérents avec l’activité connue'],['third_parties','Intervention de tiers ou de comptes sans lien économique clair']] },
  { group:'Relation et entrée en relation', items:[['remote','Entrée en relation à distance ou identification indirecte'],['intermediary','Intermédiaire, mandataire ou apporteur d’affaires'],['purpose','Objet, origine des fonds ou opérations attendues insuffisamment documentés']] },
];
const EMPTY = { level:'undetermined', factors:{}, geo_analysis:'', pep_analysis:'', decision_rationale:'', measures:[], measures_notes:'', next_review_at:'', monitoring_frequency:'', status:'draft' };
const MEASURES = ['Obtenir des justificatifs complémentaires','Renforcer l’identification et la vérification','Documenter l’origine du patrimoine et des fonds','Vérifier les PPE et personnes liées','Faire valider la relation par le responsable compétent','Renforcer le suivi des opérations','Actualiser plus fréquemment la connaissance client'];
const LEVELS = [['undetermined','À déterminer'],['simplified','Simplifiée'],['standard','Standard'],['enhanced','Renforcée']];
const fmt = v => v ? new Date(v).toLocaleString('fr-FR') : '—';

export default function VigilancePanel({caseRow,client,session,onBack,onSaved}) {
  const [form,setForm]=useState(EMPTY),[history,setHistory]=useState([]),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [knowledge,setKnowledge]=useState(null),[risk,setRisk]=useState(null);
  const set=(k,v)=>setForm(x=>({...x,[k]:v}));
  useEffect(()=>{let live=true;(async()=>{setLoading(true);setError('');try{
    const [h,k,r]=await Promise.all([
      supabase.from('lcbft_vigilance_assessments').select('*').eq('case_id',caseRow.id).order('version_number',{ascending:false}),
      supabase.from('lcbft_client_knowledge').select('declared_data,activity_data,relationship_data,beneficial_owners,next_review_at').eq('case_id',caseRow.id).maybeSingle(),
      supabase.from('lcbft_risk_assessments').select('risk_level,created_at').eq('case_id',caseRow.id).order('created_at',{ascending:false}).limit(1)
    ]);
    if(h.error) throw h.error;if(k.error) throw k.error;if(r.error) throw r.error;
    if(!live)return;setHistory(h.data||[]);setKnowledge(k.data);setRisk(r.data?.[0]||null);
    if(h.data?.[0]) setForm({...EMPTY,...h.data[0].assessment_data,level:h.data[0].vigilance_level||'undetermined'});
  }catch(e){if(live)setError(e.message||'Chargement impossible.');}finally{if(live)setLoading(false);}})();return()=>{live=false;};},[caseRow.id]);
  const selected = useMemo(()=>Object.entries(form.factors||{}).filter(([,v])=>v?.active),[form.factors]);
  const completeness = [form.level!=='undetermined',!!form.decision_rationale.trim(),!!form.next_review_at,selected.every(([,v])=>!!v.note?.trim()),form.geo_analysis.trim().length>0].filter(Boolean).length;
  async function save(){
    if(!form.decision_rationale.trim()){setError('La motivation de la décision est obligatoire.');return;}
    if(selected.some(([,v])=>!v.note?.trim())){setError('Ajoutez une analyse pour chaque facteur de vigilance sélectionné.');return;}
    if(form.level==='undetermined'){setError('Choisissez le niveau de vigilance retenu avant validation.');return;}
    setSaving(true);setError('');setNotice('');
    try{
      const {error:saveError}=await supabase.rpc('lcbft_vigilance_save',{p_case_id:caseRow.id,p_client_id:String(client.id),p_version_number:(history[0]?.version_number||0)+1,p_vigilance_level:form.level,p_assessment_data:form});
      if(saveError)throw saveError;
      setNotice('Décision de vigilance enregistrée dans l’historique.');
      const {data,error:readError}=await supabase.from('lcbft_vigilance_assessments').select('*').eq('case_id',caseRow.id).order('version_number',{ascending:false});if(readError)throw readError;setHistory(data||[]);onSaved?.();
    }catch(e){setError(e.message||'Enregistrement impossible.');}finally{setSaving(false);}
  }
  if(loading)return <div className="rk"><p>Chargement du dossier de vigilance…</p></div>;
  return <div className="rk rk-vigilance-panel">
    <div className="rk-section-head"><button className="secondary-button" onClick={onBack}><ArrowLeft size={14}/> Retour au dossier</button><h3>Vigilance LCB-FT — {client.nom}</h3><p>Analyse des circonstances, décision motivée et mesures proportionnées. Les facteurs ne produisent aucun score automatique.</p></div>
    {error&&<div className="lcbft-error"><AlertTriangle size={15}/>{error}</div>}{notice&&<div className="lcbft-success"><CheckCircle2 size={15}/>{notice}</div>}
    <section className="rk-summary"><div><span className="rk-muted">Niveau de risque documenté</span><strong>{risk?.risk_level||caseRow.risk_level||'Non évalué'}</strong><small className="rk-muted">{risk?`Dernière analyse : ${fmt(risk.created_at)}`:'Aucune évaluation disponible'}</small></div><div><span className="rk-muted">Connaissance client</span><strong>{knowledge?'Données disponibles':'À compléter'}</strong><small className="rk-muted">Revue client : {knowledge?.next_review_at||'Non renseignée'}</small></div><div><span className="rk-muted">Facteurs sélectionnés</span><strong>{selected.length}</strong><small className="rk-muted">À analyser individuellement</small></div></section>
    <section className="rk-decision"><div className="rk-section-head"><h4><ShieldCheck size={16}/> 1. Décision de vigilance</h4><p>Le niveau est choisi et validé par le professionnel compétent, au regard des textes applicables et des procédures du cabinet.</p></div><div className="rk-decision-grid"><div><span className="rk-label">Niveau retenu</span><div className="rk-seg">{LEVELS.map(([v,l])=><button key={v} className={form.level===v?'on':''} onClick={()=>set('level',v)}>{l}</button>)}</div></div><label className="rk-label">Statut de la décision<select value={form.status} onChange={e=>set('status',e.target.value)}><option value="draft">En préparation</option><option value="validated">Validée</option><option value="to_review">À revoir</option></select></label></div>
      <label className="lcbft-risk-justification">Motivation de la décision<textarea rows="4" value={form.decision_rationale} onChange={e=>set('decision_rationale',e.target.value)} placeholder="Décrire les éléments retenus, les facteurs compensatoires et la cohérence avec le profil du client…"/></label>
    </section>
    <section className="rk-decision"><div className="rk-section-head"><h4>2. Facteurs de vigilance à examiner</h4><p>Cocher uniquement les facteurs pertinents et préciser les faits observés, leur source et leur incidence. Une case non cochée ne vaut pas preuve d’absence de risque.</p></div>
      {FACTORS.map(group=><div className="rk-vig-group" key={group.group}><h5>{group.group}</h5>{group.items.map(([key,label])=>{const val=form.factors?.[key]||{};return <div className="rk-factor" key={key}><label className="rk-factor-check"><input type="checkbox" checked={!!val.active} onChange={e=>set('factors',{...form.factors,[key]:{...val,active:e.target.checked}})}/><span><strong>{label}</strong></span></label>{val.active&&<div className="rk-factor-detail"><textarea rows="2" value={val.note||''} onChange={e=>set('factors',{...form.factors,[key]:{...val,note:e.target.value}})} placeholder="Faits, source consultée, date et analyse…"/></div>}</div>;})}</div>)}
    </section>
    <section className="rk-decision"><div className="rk-section-head"><h4>3. Analyses spécifiques</h4><p>Documenter les vérifications utiles sans considérer une seule caractéristique comme déterminante à elle seule.</p></div><label className="lcbft-risk-justification">Analyse géographique / pays concernés<textarea rows="3" value={form.geo_analysis} onChange={e=>set('geo_analysis',e.target.value)} placeholder="Pays concernés, nature du lien, source et date de consultation, analyse…"/></label><label className="lcbft-risk-justification">Analyse PPE / personnes liées<textarea rows="3" value={form.pep_analysis} onChange={e=>set('pep_analysis',e.target.value)} placeholder="Personnes concernées, fonction, lien, résultat des vérifications et suites…"/></label></section>
    <section className="rk-decision"><div className="rk-section-head"><h4>4. Mesures de vigilance et suivi</h4><p>Sélectionner les mesures réellement décidées et préciser les modalités de suivi.</p></div><div className="rk-vig-measures">{MEASURES.map(m=><label key={m}><input type="checkbox" checked={form.measures.includes(m)} onChange={e=>set('measures',e.target.checked?[...form.measures,m]:form.measures.filter(x=>x!==m))}/>{m}</label>)}</div><label className="lcbft-risk-justification">Modalités complémentaires<textarea rows="3" value={form.measures_notes} onChange={e=>set('measures_notes',e.target.value)} placeholder="Responsable, pièces attendues, échéance, fréquence de surveillance, critères d'escalade…"/></label><div className="rk-decision-grid"><label className="rk-label">Fréquence de suivi<input type="text" value={form.monitoring_frequency} onChange={e=>set('monitoring_frequency',e.target.value)} placeholder="Ex. annuelle, semestrielle…"/></label><label className="rk-label">Prochaine revue<input type="date" value={form.next_review_at} onChange={e=>set('next_review_at',e.target.value)}/></label></div></section>
    <div className="rk-decision"><p className="rk-muted">{completeness}/5 éléments de synthèse renseignés · {selected.length} facteur(s) documenté(s). La complétude est indicative, elle ne constitue pas une validation.</p><button className="primary-button" onClick={save} disabled={saving}><Save size={15}/>{saving?'Enregistrement…':'Enregistrer une nouvelle version'}</button></div>
    <section className="rk-history"><h4><History size={16}/> Historique des décisions ({history.length})</h4><ol>{history.map(h=><li key={h.id}><div className="rk-history-head"><strong>Version {h.version_number} · {LEVELS.find(x=>x[0]===h.vigilance_level)?.[1]||h.vigilance_level}</strong><time>{fmt(h.created_at)}</time></div><p>{h.assessment_data?.decision_rationale||'Motivation non renseignée'}</p><div className="rk-history-axes"><span>{Object.values(h.assessment_data?.factors||{}).filter(x=>x.active).length} facteur(s)</span><span>{h.assessment_data?.measures?.length||0} mesure(s)</span><span>Revue : {h.assessment_data?.next_review_at||'—'}</span></div></li>)}</ol>{!history.length&&<p className="rk-muted">Aucune décision historisée.</p>}</section>
    <p className="rk-muted">Cette fonctionnalité est un support de documentation. Elle ne réalise ni filtrage automatisé des sanctions, ni vérification PPE externe, ni déclaration de soupçon, ni validation réglementaire. Les sources et résultats doivent être vérifiés par le cabinet.</p>
  </div>;
}
