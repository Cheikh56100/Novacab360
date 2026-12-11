import React from 'react';
import { calculateClientHealthScore } from './clientHealthScore';
import { getClientRiskFactors } from './clientRiskInsights';

const PAYMENT_OPTIONS = [['a_jour','À jour'],['retards_occasionnels','Retards occasionnels'],['retards_frequents','Retards fréquents'],['impayes','Impayés / dettes connues'],['non_concerne','Non concerné'],['non_verifie','Non vérifié']];
const GROUPS = [
  { key:'director', title:'Dirigeant et comportement', fields:[
    ['involvement','Implication dans la gestion',[['tres_implique','Très impliqué'],['implique','Impliqué'],['peu_implique','Peu impliqué'],['delegue','Délègue entièrement']]],
    ['reactivity','Réactivité aux sollicitations',[['tres_rapide','Très rapide'],['correcte','Correcte'],['lente','Lente'],['tres_lente','Très lente']]],
    ['commitment','Respect des engagements',[['respecte','Respecte ses engagements'],['parfois','Parfois'],['rarement','Rarement'],['non_respecte','Ne les respecte pas']]],
    ['organization','Organisation administrative',[['bien_organisee','Bien organisée'],['moyenne','Moyennement organisée'],['peu_organisee','Peu organisée'],['desorganisee','Désorganisée']]],
    ['relationship','Relation avec le cabinet',[['tres_bonne','Très bonne'],['bonne','Bonne'],['moyenne','Moyenne'],['difficile','Difficile']]],
  ]},
  { key:'organization', title:'Moyens administratifs', fields:[
    ['admin_support','Dispose-t-il d’un relais administratif ?',[['equipe_dediee','Équipe / service dédié'],['personne_identifiee','Une personne identifiée'],['dirigeant_seul','Le dirigeant seul'],['aucune','Aucun relais identifié']]],
    ['autonomy','Autonomie de l’organisation',[['autonome','Autonome et structurée'],['partielle','Partiellement organisée'],['dependante','Dépend entièrement du dirigeant']]],
  ]},
  { key:'accounting', title:'Gestion et transmission comptable', fields:[
    ['transmission','Transmission des pièces',[['toujours_temps','Toujours dans les délais'],['souvent_temps','Le plus souvent à temps'],['irreguliere','Irrégulière'],['tres_tardive','Très souvent en retard']]],
    ['completeness','Qualité / exhaustivité des pièces',[['complete','Complètes et exploitables'],['quelques_manquants','Quelques pièces manquantes'],['souvent_incomplete','Souvent incomplètes']]],
    ['response','Réponse aux demandes du cabinet',[['rapide','Rapide'],['correcte','Correcte'],['lente','Lente'],['tres_lente','Très lente / sans réponse']]],
  ]},
  { key:'financial', title:'Honoraires et santé financière', fields:[
    ['fees_payment','Paiement des honoraires du cabinet',PAYMENT_OPTIONS],
    ['health','Situation financière connue',[['saine','Saine'],['vigilance','Points de vigilance'],['fragile','Fragile'],['critique','Critique']]],
  ]},
  { key:'compliance', title:'Obligations sociales et fiscales', fields:[
    ['urssaf_payment','URSSAF',PAYMENT_OPTIONS],
    ['retraite_payment','Retraite complémentaire (ex. Malakoff Humanis)',PAYMENT_OPTIONS],
    ['mutuelle_payment','Mutuelle et prévoyance',PAYMENT_OPTIONS],
    ['other_social_payment','Autres caisses / organismes sociaux',PAYMENT_OPTIONS],
    ['vat_payment','TVA',PAYMENT_OPTIONS],
    ['is_payment','Impôt sur les sociétés (IS) / acomptes',PAYMENT_OPTIONS],
    ['cfe_payment','CFE',PAYMENT_OPTIONS],
    ['other_tax_payment','Autres impôts et taxes (CVAE, taxe sur salaires…)',PAYMENT_OPTIONS],
    ['declarations','Respect des échéances déclaratives (TVA, DSN, IS…)',[['a_jour','Déclarations à jour'],['retards','Retards déclaratifs'],['non_declare','Déclarations manquantes']]],
    ['payroll_payment','Paiement des salaires',PAYMENT_OPTIONS],
  ]},
];

function SelectField({ group, field, title, options, value, onChange }) {
  return <label className="client-health-field"><span>{title}</span><select value={value || ''} onChange={event=>onChange(group,field,event.target.value)}><option value="">À évaluer</option>{options.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>;
}

export default function ClientHealthProfileSection({ value = {}, onChange }) {
  const health = value && typeof value === 'object' ? value : {};
  const score = calculateClientHealthScore(health);
  const riskFactors = getClientRiskFactors(health);
  const critical = riskFactors.some(item=>item.severity==='critical');
  const high = riskFactors.some(item=>item.severity==='high');
  const medium = riskFactors.some(item=>item.severity==='medium');
  const sufficientlyDocumented = score.completion >= 50;
  const globalSituation = critical || (sufficientlyDocumented && score.score!==null && score.score<2.8) ? {label:'Critique',color:'danger'}
    : high || (sufficientlyDocumented && score.score!==null && score.score<3.7) ? {label:'À surveiller',color:'warning'}
    : medium || (sufficientlyDocumented && score.score!==null && score.score<4.5) ? {label:'Points de vigilance',color:'warning'}
    : score.score===null || !sufficientlyDocumented ? {label:'Évaluation à compléter',color:'neutral'}
    : {label:'Situation favorable',color:'success'};
  const update = (group, field, next) => onChange({ ...health, [group]: { ...(health[group] || {}), [field]: next } });
  const updateCdm = (field, next) => onChange({ ...health, cdm: { ...(health.cdm || {}), [field]: next } });
  return <section className="client-health-profile">
    <div className="client-health-overview">
      <div className="client-health-summary" data-status={globalSituation.color}>
        <div><span className="client-health-eyebrow">Situation globale du client</span><strong>{globalSituation.label}</strong><small>{riskFactors.length ? `${riskFactors.length} point(s) de vigilance identifié(s)` : sufficientlyDocumented ? 'Aucun facteur de risque relevé dans l’évaluation' : 'Les critères doivent être renseignés pour conclure'}</small></div>
        {riskFactors.length>0&&<ul className="client-health-risk-list">{riskFactors.slice(0,3).map(item=><li key={item.key}>{item.label}</li>)}</ul>}
      </div>
      <div className="client-health-summary" data-status={score.color}>
        <div><span className="client-health-eyebrow">Indice de qualité et de fiabilité</span><strong>{score.score === null ? 'À compléter' : `${score.score.toFixed(2).replace('.',',')} / 5`}</strong><small>{score.appraisal} · {score.completion}% des critères pondérés renseignés</small></div>
        <div className="client-health-progress"><span style={{width:`${score.completion}%`}}/></div>
      </div>
    </div>
    <p className="client-health-help">La situation globale est calculée à partir des critères renseignés dans cette fiche. Elle ne remplace pas les vérifications comptables, fiscales ou de paiement.</p>
    <div className="client-health-grid">
      <div className="client-health-group"><h4>Identification du dirigeant</h4><label className="client-health-field"><span>Nom et prénom</span><input value={health.director?.name || ''} onChange={e=>update('director','name',e.target.value)} placeholder="Nom du dirigeant"/></label><label className="client-health-field"><span>Fonction</span><select value={health.director?.function || ''} onChange={e=>update('director','function',e.target.value)}><option value="">À renseigner</option><option>Gérant</option><option>Président</option><option>Directeur général</option><option>Entrepreneur individuel</option><option>Autre</option></select></label></div>
      {GROUPS.map(group=><div className="client-health-group" key={group.key}><h4>{group.title}</h4>{group.fields.map(([field,title,options])=><SelectField key={field} group={group.key} field={field} title={title} options={options} value={health[group.key]?.[field]} onChange={update}/>)}</div>)}
      <div className="client-health-group"><h4>Appréciation humaine du CDM</h4><label className="client-health-field"><span>Nom du CDM évaluateur</span><input value={health.cdm?.reviewer || ''} onChange={e=>updateCdm('reviewer',e.target.value)} placeholder="Nom du chef de mission"/></label><label className="client-health-field"><span>Évaluation du CDM (15 % de la note)</span><select value={health.cdm?.score || ''} onChange={e=>updateCdm('score',e.target.value)}><option value="">À évaluer</option><option value="5">5 — Excellent</option><option value="4">4 — Bon</option><option value="3">3 — Moyen</option><option value="2">2 — Insuffisant</option><option value="1">1 — Très préoccupant</option></select></label><label className="client-health-field full"><span>Commentaire et justification du CDM</span><textarea rows="3" value={health.cdm?.comment || ''} onChange={e=>updateCdm('comment',e.target.value)} placeholder="Appréciation motivée, faits observés, points de vigilance…"/></label><p className="client-health-help">La note du CDM complète les critères factuels. Elle ne remplace pas les informations de paiement, de transmission ou de conformité.</p></div>
      <div className="client-health-group"><h4>Observations et éléments de preuve</h4><label className="client-health-field full"><span>Notes du cabinet</span><textarea rows="4" value={health.notes || ''} onChange={e=>onChange({...health,notes:e.target.value})} placeholder="Retards constatés, échanges, relances, difficultés connues, éléments vérifiés et dates…"/></label></div>
    </div>
    <p className="client-health-help">Les critères non renseignés sont exclus du calcul. « Non concerné » est compté comme renseigné mais n’améliore ni ne dégrade la note ; « Non vérifié » reste incomplet. Le score reste provisoire tant que le taux de renseignement est faible. Distinguez les informations déclarées des paiements effectivement vérifiés.</p>
  </section>;
}
