export const REPORT_STATUS = {
  draft: 'Brouillon', pending_validation: 'En attente de validation', validated: 'Validé', superseded: 'Remplacé',
  planned: 'À réaliser', in_progress: 'En cours', completed: 'Réalisée', not_applicable: 'Non applicable',
  open: 'À analyser', in_review: 'En cours d’analyse', awaiting_info: 'En attente d’informations', closed: 'Analyse clôturée',
  pending: 'À déterminer', explained: 'Opération expliquée', additional_checks: 'Vérifications complémentaires', internal_escalation: 'Transmission au référent interne',
  low: 'Faible', moderate: 'Modéré', high: 'Élevé', undetermined: 'Non évalué', simplified: 'Simplifiée', standard: 'Standard', enhanced: 'Renforcée', reinforced: 'Renforcée',
  identification: 'Identification et vérification', beneficial_owners: 'Bénéficiaires effectifs', activity: 'Activité et relation d’affaires', funds_origin: 'Origine des fonds', documents: 'Pièces justificatives', ongoing_review: 'Suivi de la relation', other: 'Autre',
  normal: 'Normale', priority_high: 'Haute', aggravating: 'Aggravant', neutral: 'Neutre', mitigating: 'Atténuant', localisation: 'Localisation', mission: 'Mission', activite: 'Activité', client: 'Client', amount: 'Montant inhabituel', frequency: 'Fréquence ou répétition inhabituelle', complexity: 'Montage complexe ou sans justification apparente', profile: 'Incohérence avec le profil du client', third_party: 'Intervention d’un tiers', geography: 'Dimension géographique inhabituelle', cash: 'Opération en espèces',
};
export const reportLabel = value => REPORT_STATUS[value] || (value == null || value === '' ? 'Non renseigné' : String(value));
export const reportDate = value => value ? new Date(value).toLocaleDateString('fr-FR') : 'Non renseignée';
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export const reportValue = value => value == null || value === '' ? 'Non renseigné' : String(value);
export function reportAnswerStats(questionnaire) {
  const answers = Object.values(questionnaire?.answers || {});
  const total = (questionnaire?.questions || []).length + (questionnaire?.customQuestions || []).length;
  const yes = answers.filter(x => x?.answer === 'yes').length;
  const no = answers.filter(x => x?.answer === 'no').length;
  const na = answers.filter(x => x?.answer === 'na').length;
  return { total, yes, no, na, unanswered: Math.max(0, total - yes - no - na) };
}
