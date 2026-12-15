import React, { useState } from 'react';
import { FileDown, LoaderCircle } from 'lucide-react';
import { supabase } from '../supabase';
import { normalizeQuestionnaire, allQuestions, ANSWER_LABEL } from './questionnaireLogic';
import { escapeHtml as esc, reportDate as date, reportLabel as label, reportValue as val, reportAnswerStats } from './expertReport';

const priorityLabel = value => ({low:'Basse',normal:'Normale',high:'Haute'}[value] || val(value));
const fmtAmount = (amount, currency='EUR') => amount == null || amount === '' ? 'Non renseigné' : `${Number(amount).toLocaleString('fr-FR',{maximumFractionDigits:2})} ${currency || 'EUR'}`;
const table = (headers, rows, empty) => `<table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.join('') : `<tr><td colspan="${headers.length}" class="empty">${esc(empty)}</td></tr>`}</tbody></table>`;
const cell = value => `<td>${esc(val(value))}</td>`;

function buildReport({client,caseRow,questionnaire,risk,knowledge,checks,snapshots,docs,diligences,operations,generatedAt}) {
  const qs = questionnaire ? allQuestions(questionnaire).map(q => {
    const a = questionnaire.answers?.[q.id] || {};
    return `<tr><td>${esc(q.label)}</td>${cell(ANSWER_LABEL[a.answer] || 'Sans réponse')}${cell(a.comment || '—')}</tr>`;
  }) : [];
  const qStats = reportAnswerStats(questionnaire);
  const knowledgeData = knowledge || {};
  const owners = Array.isArray(knowledgeData.beneficial_owners) ? knowledgeData.beneficial_owners : [];
  const factors = Array.isArray(risk?.factors) ? risk.factors : [];
  const diligenceRows = diligences.map(d=>`<tr><td><strong>${esc(val(d.title))}</strong><br><span class="subcell">${esc(label(d.category))}</span></td><td><span class="status">${esc(label(d.status))}</span><br><span class="subcell">Priorité : ${esc(priorityLabel(d.priority))}</span></td><td>${esc(val(d.assigned_to))}<br><span class="subcell">Échéance : ${esc(date(d.due_date))}</span></td><td>${esc(val(d.evidence_note))}</td></tr>`);
  const operationRows = operations.map(o=>`<tr><td><strong>${esc(date(o.event_date))}</strong><br><span class="subcell">${esc(label(o.operation_type))}</span></td><td>${esc(val(o.reference))}<br><span class="subcell">${esc(fmtAmount(o.amount,o.currency))}</span></td><td><span class="status">${esc(label(o.status))}</span><br><span class="subcell">${esc(label(o.conclusion))}</span></td><td>${esc(val(o.assigned_to))}<br><span class="subcell">Suivi : ${esc(date(o.follow_up_date))}</span></td></tr>`);
  const operationDetails = operations.map((o,i)=>`<article class="operation-detail"><h3>Événement ${i+1} · ${esc(date(o.event_date))} · ${esc(label(o.operation_type))}</h3><p><b>Faits observés :</b></p><p class="prose">${esc(o.description || 'Aucun fait détaillé renseigné.')}</p><p><b>Analyse et vérifications :</b></p><p class="prose">${esc(o.analysis || 'Aucune analyse renseignée.')}</p><p><b>Origine du repérage :</b> ${esc(o.detection_source || 'Non renseignée')}</p></article>`);
  const factorRows = factors.map(f=>`<tr>${cell(f.label || f.title || f.name || f.id)}${cell(f.axis || f.category)}${cell(f.impact || f.level)}${cell(f.justification || f.comment || f.description)}</tr>`);
  const docsRows = docs.map(d=>`<tr>${cell(d.name)}${cell(d.document_type)}${cell(date(d.added_at))}${cell(date(d.expires_at))}</tr>`);
  const checkRows = checks.map(v=>`<tr>${cell(v.field_path)}${cell(label(v.status))}${cell(v.source)}${cell(date(v.verified_at))}${cell(v.notes)}</tr>`);
  const snapshot = snapshots[0];
  const questionStatus = questionnaire ? label(questionnaire.status) : 'Aucun questionnaire';
  const missing = [!questionnaire, !risk, !knowledge, !diligences.length, !operations.length].filter(Boolean).length;
  const summaryStatus = missing ? 'Dossier comportant des éléments à compléter' : 'Informations principales disponibles — revue experte requise';
  const riskAxes = risk?.axis_levels && typeof risk.axis_levels === 'object' ? Object.entries(risk.axis_levels).map(([k,v])=>`<div class="metric"><span>${esc(k.replaceAll('_',' '))}</span><b>${esc(label(v))}</b></div>`).join('') : '<p class="muted">Aucun axe renseigné.</p>';
  const answerSummary = questionnaire ? `${qStats.yes} Oui · ${qStats.no} Non · ${qStats.na} N/A · ${qStats.unanswered} sans réponse` : 'Questionnaire non disponible';
  const knowledgeFields = [
    ['Dénomination', knowledgeData.declared_data?.legal_name || client.nom],['SIREN',knowledgeData.declared_data?.siren || client.siren],['Forme juridique',knowledgeData.declared_data?.legal_form],['Siège social',knowledgeData.declared_data?.head_office],['Activité principale',knowledgeData.activity_data?.main_activity],['Objet de la relation',knowledgeData.relationship_data?.purpose],['Origine des fonds',knowledgeData.relationship_data?.funds_origin],['Opérations attendues',knowledgeData.relationship_data?.expected_operations],['Prochaine revue',date(knowledgeData.next_review_at)],['Complétude du dernier instantané',snapshot ? `${snapshot.completeness_pct ?? '—'} % (${label(snapshot.status)})` : 'Aucun instantané']
  ];
  const ownerRows = owners.map(o=>`<tr>${cell(o.name)}${cell(o.ownership ? `${o.ownership} %` : '')}${cell(o.control)}${cell(o.residence_country)}${cell(o.pep_status)}</tr>`);
  const riskSection = risk ? `<div class="decision-grid"><div class="decision"><span>Risque global</span><strong>${esc(label(risk.risk_level))}</strong></div><div class="decision"><span>Niveau de vigilance retenu</span><strong>${esc(label(risk.vigilance_level))}</strong></div></div><h3>Facteurs et axes documentés</h3>${table(['Facteur','Axe','Impact / niveau','Justification'],factorRows,'Aucun facteur détaillé enregistré.')}<div class="axis-grid">${riskAxes}</div><h3>Motivation de la décision</h3><p class="prose">${esc(risk.justification || 'Aucune justification renseignée.')}</p><h3>Observations</h3><p class="prose">${esc(risk.observations || 'Aucune observation renseignée.')}</p>` : '<p class="empty-note">Aucune évaluation des risques enregistrée à la date de cet export.</p>';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Synthèse LCB-FT – ${esc(client.nom)}</title><style>
@page{size:A4;margin:17mm 15mm 19mm}
*{box-sizing:border-box}
html{background:#fff}
body{font:9.2pt/1.48 "Aptos", "Segoe UI", Arial, sans-serif;color:#253449;margin:0;background:#fff}
h1{font-size:25pt;line-height:1.12;letter-spacing:-.5px;margin:7mm 0 3mm;color:#173b5b;font-weight:700}
h2{font-size:15pt;line-height:1.2;color:#173b5b;margin:0 0 5mm;padding:0 0 3mm;border-bottom:2px solid #dce7ef;letter-spacing:-.2px}
h2:after{content:"";display:block;width:24mm;border-bottom:2px solid #4b83a5;margin-top:3mm;margin-bottom:-5mm}
h3{font-size:10.5pt;color:#2c5878;margin:6mm 0 2.5mm;font-weight:700}
p{margin:2mm 0}
.cover{min-height:250mm;display:flex;flex-direction:column;break-after:page;position:relative}
.brand{font-size:9pt;font-weight:800;letter-spacing:2.2px;color:#2e7196}
.cover-tag{font-size:8pt;color:#728397;letter-spacing:1.5px;margin-top:24mm;font-weight:700}
.subtitle{font-size:12pt;color:#63758a;margin-top:1mm}
.client-box{margin-top:16mm;padding:9mm 9mm 8mm;background:linear-gradient(110deg,#f0f5f8,#f8fafb);border-left:4px solid #39799c;border-radius:0 3mm 3mm 0}
.client-box b{display:block;font-size:17pt;color:#173b5b;margin-bottom:2mm}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:4mm 9mm;margin-top:9mm}
.meta div{border-bottom:1px solid #e5ebf0;padding:2.5mm 0}
.meta span,.metric span,.decision span{display:block;font-size:7.2pt;color:#75869a;text-transform:uppercase;letter-spacing:.65px;font-weight:700}
.meta strong{font-size:9pt;color:#35485e}
.summary{margin-top:12mm;padding:6mm 7mm;background:#f5f8fa;border:1px solid #e0e8ee;border-radius:2mm}
.summary strong{display:block;color:#214f70;margin-bottom:2mm;font-size:10pt}
.muted{color:#718196;font-size:8pt}
.section{break-before:page;page-break-before:always}
.decision-grid,.axis-grid{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin:4mm 0 5mm}
.decision,.metric{padding:4mm 4.5mm;border:1px solid #e0e8ee;border-radius:2mm;background:#fbfcfd;break-inside:avoid}
.decision strong{display:block;margin-top:2mm;font-size:14pt;color:#214f70}
.metric b{display:block;margin-top:1mm;text-transform:capitalize;color:#344c63;font-size:9pt}
table{width:100%;border-collapse:collapse;margin:3mm 0 5mm;font-size:7.5pt;table-layout:fixed;overflow-wrap:anywhere}
thead{display:table-header-group}
tfoot{display:table-footer-group}
th{background:#eaf1f5;color:#314e67;text-align:left;font-weight:700}
td,th{padding:2.1mm 1.8mm;border:1px solid #dce5ec;vertical-align:top;overflow-wrap:anywhere;word-break:normal}
tbody tr:nth-child(even){background:#fafcfd}
td{color:#3b4a5d}
.subcell{display:inline-block;margin-top:1mm;color:#77879a;font-size:7pt}
.status{display:inline-block;padding:1mm 2mm;border-radius:1mm;background:#edf3f7;color:#315d7b;font-weight:700;font-size:7pt}
tr{break-inside:avoid;page-break-inside:avoid}
.empty{text-align:center;color:#7b8795;padding:5mm}
.prose{white-space:pre-wrap;background:#f7f9fb;border:1px solid #e2e9ef;border-radius:1.5mm;padding:4mm;min-height:11mm;color:#394b60;break-inside:avoid}
.notice{margin:4mm 0;padding:3mm 4mm;background:#fff8ec;border-left:3px solid #d39a36;color:#765a2d;font-size:8pt;break-inside:avoid}
.empty-note{padding:4mm;background:#f5f7f9;color:#6c7889;border-radius:1.5mm}
.operation-detail{break-inside:avoid;page-break-inside:avoid;margin:5mm 0;padding:3mm 4mm 4mm;border:1px solid #e1e8ee;border-radius:2mm;background:#fcfdfe}
.operation-detail h3{margin:1mm 0 3mm}
.signature-page{break-before:page;page-break-before:always;min-height:250mm;display:flex;flex-direction:column}
.signature-intro{margin:5mm 0 8mm;color:#53677d;font-size:9.5pt}
.signature-grid{display:block;margin-top:6mm}
.sign-box{min-height:0;width:100%;border:1px solid #d8e2ea;border-radius:2mm;padding:4mm 5mm;background:#fff;break-inside:avoid}
.sign-box strong{display:block;color:#244d6c;margin-bottom:3mm;font-size:10pt}
.sign-box p{margin:2mm 0;font-size:8.5pt}
.expert-check{margin-top:5mm;padding:5mm 6mm;border:1px solid #dce5ec;border-radius:2mm;background:#fafcfd;break-inside:avoid}
.expert-check p{margin:0 0 2.5mm;font-size:8.5pt}
.expert-check .check-item{display:flex;align-items:flex-start;gap:2.5mm}
.expert-check .check-box{display:inline-block;flex:0 0 3.2mm;width:3.2mm;height:3.2mm;border:0.8px solid #65788a;border-radius:.4mm;margin-top:.5mm}
.footer{margin-top:auto;padding-top:4mm;border-top:1px solid #dce5eb;color:#8792a0;font-size:7pt}
.page-footer{position:fixed;bottom:-12mm;left:0;right:0;color:#98a4b0;font-size:6.8pt;text-align:center;border-top:1px solid #e7edf1;padding-top:2mm}
.small{font-size:7.5pt;color:#778397}
.pill{display:inline-block;padding:1.5mm 3mm;background:#edf3f7;border-radius:10mm;font-size:7.5pt;color:#385b78}
@media screen{body{max-width:210mm;margin:0 auto;padding:18mm 16mm;box-shadow:0 2px 24px #dce3e9}}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.section,.signature-page{break-before:page}h2,h3{break-after:avoid}a{color:inherit;text-decoration:none}}
</style></head><body><div class="page-footer">Novacab Process · Synthèse LCB-FT · Document de travail soumis à revue et visa de l’expert</div>
<section class="cover"><div class="brand">NOVACAB PROCESS</div><div class="cover-tag">DOSSIER DE CONFORMITÉ · LCB-FT</div><h1>Fiche de synthèse<br>de conformité LCB-FT</h1><p class="subtitle">Dossier de revue professionnelle · Visa de l’expert</p><div class="client-box"><b>${esc(client.nom)}</b><span>${client.siren ? `SIREN ${esc(client.siren)}` : 'SIREN non renseigné'}</span><br><span>Référence dossier : ${esc(caseRow.id)}</span></div><div class="meta"><div><span>Statut du dossier</span><strong>${esc(label(caseRow.status))}</strong></div><div><span>Risque au dossier</span><strong>${esc(label(risk?.risk_level || caseRow.risk_level))}</strong></div><div><span>Questionnaire</span><strong>${esc(questionStatus)}</strong></div><div><span>Évaluation datée du</span><strong>${esc(date(risk?.created_at))}</strong></div><div><span>Dernière revue</span><strong>${esc(date(caseRow.last_reviewed_at))}</strong></div><div><span>Prochaine revue</span><strong>${esc(date(caseRow.next_review_at || knowledgeData.next_review_at))}</strong></div><div><span>Export généré le</span><strong>${esc(generatedAt)}</strong></div><div><span>État des informations</span><strong>${esc(summaryStatus)}</strong></div></div><div class="summary"><strong>Objet du document</strong><p>Présenter les éléments du dossier LCB-FT disponibles à la date d’édition afin de faciliter leur revue par l’expert.</p><p class="muted">Les données manquantes, les éléments non validés et les points en attente doivent être examinés avant visa.</p></div><div class="footer">Document généré depuis les données enregistrées dans Novacab Process. Les pièces justificatives ne sont pas incorporées au présent PDF ; seules leurs références sont listées.</div></section>
<section class="section"><h2>1 · Questionnaire LCB-FT</h2><div class="decision-grid"><div class="decision"><span>État de validation</span><strong>${esc(questionStatus)}</strong></div><div class="decision"><span>Version</span><strong>${questionnaire ? `v${esc(questionnaire.versionNumber)}` : '—'}</strong></div></div><p><b>Répartition des réponses :</b> ${esc(answerSummary)}</p><p><b>Créé le :</b> ${esc(date(questionnaire?.createdAt))} · <b>Soumis le :</b> ${esc(date(questionnaire?.submittedAt))} · <b>Validé le :</b> ${esc(date(questionnaire?.validatedAt))}</p><p><b>Validé par :</b> ${esc(questionnaire?.validatedByName || 'Non renseigné')}</p>${table(['Question','Réponse','Commentaire'],qs,'Aucun questionnaire disponible.')}<h3>Commentaire général</h3><p class="prose">${esc(questionnaire?.generalComment || 'Aucun commentaire renseigné.')}</p>${questionnaire?.validationComment ? `<h3>Commentaire de validation</h3><p class="prose">${esc(questionnaire.validationComment)}</p>` : ''}</section>
<section class="section"><h2>2 · Connaissance client</h2><p class="muted">Informations déclarées, bénéficiaires effectifs et vérifications connues à la date de l’export.</p>${table(['Information','Donnée enregistrée'],knowledgeFields.map(([k,v])=>`<tr><th>${esc(k)}</th>${cell(v)}</tr>`),'Aucune donnée disponible.')}<h3>Bénéficiaires effectifs</h3>${table(['Nom','Détention','Contrôle','Pays de résidence','Statut PPE déclaré'],ownerRows,'Aucun bénéficiaire effectif enregistré.')}<h3>Vérifications tracées</h3>${table(['Champ','Statut','Source','Date','Notes'],checkRows,'Aucune vérification enregistrée.')}<h3>Pièces justificatives référencées</h3>${table(['Document','Type','Ajouté le','Expiration'],docsRows,'Aucun document référencé.')}</section>
<section class="section"><h2>3 · Évaluation des risques</h2>${riskSection}<p class="small">Décision professionnelle enregistrée le ${esc(date(risk?.created_at))}. La cotation affichée est celle de la dernière évaluation enregistrée, sans recalcul lors de l’export.</p></section>
<section class="section"><h2>4 · Diligences</h2><p class="muted">Synthèse du plan de contrôle à la date d’édition. Les statuts sont reproduits tels qu’enregistrés.</p>${table(['Contrôle / catégorie','Avancement / priorité','Responsable / échéance','Élément de preuve'],diligenceRows,'Aucune diligence enregistrée.')}</section>
<section class="section"><h2>5 · Opérations sensibles et événements atypiques</h2>${table(['Événement','Référence / montant','Statut / conclusion','Responsable / suivi'],operationRows,'Aucun événement atypique enregistré.')}${operationDetails.length ? `<h3>Faits et analyses documentés</h3>${operationDetails.join('')}` : ''}</section>
<section class="signature-page"><div class="brand">NOVACAB PROCESS</div><div class="cover-tag">REVUE PROFESSIONNELLE</div><h1>Visa de l’expert</h1><p class="signature-intro">Après examen des informations et pièces du dossier, l’expert formalise ci-dessous son appréciation. Les réserves, demandes de complément ou décisions doivent être précisées par le signataire.</p><div class="expert-check"><p><b>Points d’attention identifiés avant revue</b></p><p class="check-item"><span class="check-box"></span><span>Questionnaire et validations examinés</span></p><p class="check-item"><span class="check-box"></span><span>Connaissance client et bénéficiaires effectifs examinés</span></p><p class="check-item"><span class="check-box"></span><span>Évaluation des risques et motivation examinées</span></p><p class="check-item"><span class="check-box"></span><span>Diligences et échéances examinées</span></p><p class="check-item"><span class="check-box"></span><span>Événements atypiques et suites données examinés</span></p><p class="check-item"><span class="check-box"></span><span>Pièces justificatives consultées séparément</span></p></div><h3>Conclusion / réserves de l’expert</h3><div class="prose" style="min-height:30mm"></div><div class="signature-grid"><div class="sign-box"><strong>Expert / signataire</strong><p>Nom et qualité :</p><p>Date :</p></div></div><div class="footer">Export : ${esc(generatedAt)} · Dossier : ${esc(caseRow.id)}</div></section>
<script>window.addEventListener('load',()=>{window.focus();window.print()})</script></body></html>`;
}

export default function ExpertReportButton({caseRow,client}) {
  const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  async function exportReport(){
    const printWindow=window.open('','_blank');
    if(!printWindow){setError('Le navigateur a bloqué la fenêtre d’export. Autorisez les fenêtres surgissantes pour Novacab puis réessayez.');return;}
    printWindow.document.write('<!doctype html><title>Préparation du document…</title><p style="font:16px Arial;padding:30px">Préparation de la fiche de synthèse LCB-FT…</p>');
    printWindow.document.close();setBusy(true);setError('');
    try{
      const requests=await Promise.all([
        supabase.from('lcbft_questionnaires').select('*').eq('case_id',caseRow.id).order('version_number',{ascending:false}).limit(1),
        supabase.from('lcbft_risk_assessments').select('*').eq('case_id',caseRow.id).order('created_at',{ascending:false}).limit(1),
        supabase.from('lcbft_client_knowledge').select('*').eq('case_id',caseRow.id).maybeSingle(),
        supabase.from('lcbft_knowledge_verifications').select('*').eq('case_id',caseRow.id).order('verified_at',{ascending:false}),
        supabase.from('lcbft_knowledge_snapshots').select('*').eq('case_id',caseRow.id).order('version_number',{ascending:false}),
        supabase.from('lcbft_diligences').select('*').eq('case_id',caseRow.id).order('created_at',{ascending:false}),
        supabase.from('lcbft_sensitive_operations').select('*').eq('case_id',caseRow.id).order('event_date',{ascending:false}),
        supabase.from('pilotage_client_documents').select('id,name,document_type,added_at,expires_at').eq('portefeuille_id',String(caseRow.portefeuille_id||'')).eq('client_id',String(client.id)).order('added_at',{ascending:false}),
      ]);
      const labels=['Questionnaire','Évaluation des risques','Connaissance client','Vérifications','Versions de connaissance client','Diligences','Opérations sensibles','Documents'];
      const failed=requests.map((r,i)=>r.error?labels[i]:null).filter(Boolean);
      const fatal=requests.filter((r,i)=>r.error && i!==2 && i!==3 && i!==4);
      if(fatal.length)throw new Error(`Impossible de charger les données suivantes : ${failed.join(', ')}. Vérifiez les migrations et les droits d’accès.`);
      const [q,risk,knowledge,checks,snapshots,diligences,operations,docs]=requests.map(r=>r.error?null:r.data);
      const html=buildReport({client,caseRow,questionnaire:normalizeQuestionnaire(q?.[0]),risk:risk?.[0]||null,knowledge:knowledge||null,checks:checks||[],snapshots:snapshots||[],diligences:diligences||[],operations:operations||[],docs:docs||[],generatedAt:new Date().toLocaleString('fr-FR')});
      printWindow.document.open();printWindow.document.write(html);printWindow.document.close();
      if(failed.length)setError(`Export préparé avec des rubriques indisponibles : ${failed.join(', ')}. Vérifiez ces éléments avant signature.`);
    }catch(e){printWindow.close();setError(e.message||'La génération du document a échoué.');}
    finally{setBusy(false);}
  }
  return <div className="er-export"><button className="primary-button" onClick={exportReport} disabled={busy}><FileDown size={15}/>{busy?'Préparation du PDF…':'Préparer le PDF pour visa expert'}</button><span>Fiche de synthèse du dossier · impression ou enregistrement PDF</span>{error&&<p role="alert">{error}</p>}</div>;
}
