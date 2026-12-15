// Barème partagé : les champs non renseignés ne pénalisent pas le client.
// Les critères factuels représentent 85 % de la note ; l'appréciation humaine du CDM 15 %.
export const CLIENT_HEALTH_CRITERIA = [
  { path: ['director','involvement'], weight: 5, scores: { tres_implique:5, implique:4, peu_implique:2, delegue:3 } },
  { path: ['director','reactivity'], weight: 4, scores: { tres_rapide:5, correcte:4, lente:2, tres_lente:0 } },
  { path: ['director','commitment'], weight: 4, scores: { respecte:5, parfois:3, rarement:1, non_respecte:0 } },
  { path: ['director','organization'], weight: 7, scores: { bien_organisee:5, moyenne:3, peu_organisee:2, desorganisee:0 } },
  { path: ['director','relationship'], weight: 4, scores: { tres_bonne:5, bonne:4, moyenne:3, difficile:1 } },
  { path: ['organization','admin_support'], weight: 5, scores: { equipe_dediee:5, personne_identifiee:4, dirigeant_seul:2, aucune:0 } },
  { path: ['organization','autonomy'], weight: 4, scores: { autonome:5, partielle:3, dependante:1 } },
  { path: ['accounting','transmission'], weight: 9, scores: { toujours_temps:5, souvent_temps:4, irreguliere:2, tres_tardive:0 } },
  { path: ['accounting','completeness'], weight: 5, scores: { complete:5, quelques_manquants:3, souvent_incomplete:1 } },
  { path: ['accounting','response'], weight: 4, scores: { rapide:5, correcte:4, lente:2, tres_lente:0 } },
  { path: ['financial','fees_payment'], weight: 9, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['financial','health'], weight: 6, scores: { saine:5, vigilance:3, fragile:1, critique:0 } },
  { path: ['compliance','urssaf_payment'], weight: 2, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','retraite_payment'], weight: 2, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','mutuelle_payment'], weight: 1, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','other_social_payment'], weight: 1, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','vat_payment'], weight: 2, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','is_payment'], weight: 2, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','cfe_payment'], weight: 1, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','other_tax_payment'], weight: 1, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
  { path: ['compliance','declarations'], weight: 4, scores: { a_jour:5, retards:2, non_declare:0 } },
  { path: ['compliance','payroll_payment'], weight: 3, scores: { a_jour:5, retards_occasionnels:3, retards_frequents:1, impayes:0 } },
];

const readPath = (source, path) => path.reduce((value, key) => value?.[key], source || {});
const cdmScore = value => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : null;
};

export function calculateClientHealthScore(healthProfile = {}) {
  const objectiveRows = [];
  let objectiveCompletedWeight = 0;
  let completedCount = 0;
  CLIENT_HEALTH_CRITERIA.forEach(item => {
    const value = readPath(healthProfile, item.path);
    if (value === 'non_concerne') { objectiveCompletedWeight += item.weight; completedCount += 1; return; }
    const score = Object.prototype.hasOwnProperty.call(item.scores, value) ? item.scores[value] : null;
    if (score !== null) {
      objectiveRows.push({ score, weight: item.weight });
      objectiveCompletedWeight += item.weight;
      completedCount += 1;
    }
  });
  const objectiveWeight = objectiveRows.reduce((sum, row) => sum + row.weight, 0);
  const objectiveScore = objectiveWeight
    ? objectiveRows.reduce((sum, row) => sum + row.score * row.weight, 0) / objectiveWeight
    : null;
  const cdm = cdmScore(healthProfile.cdm?.score);
  if (cdm !== null) completedCount += 1;

  // Le CDM pèse réellement 15 % dès lors que les deux composantes sont renseignées,
  // même si tous les critères factuels ne sont pas encore complétés.
  let score = null;
  if (objectiveScore !== null && cdm !== null) score = objectiveScore * 0.85 + cdm * 0.15;
  else if (objectiveScore !== null) score = objectiveScore;
  else if (cdm !== null) score = cdm;

  const completion = Math.round(objectiveCompletedWeight + (cdm !== null ? 15 : 0));
  let appraisal = 'À compléter';
  if (score !== null) {
    if (completion < 50) appraisal = 'Évaluation provisoire';
    else if (score >= 4.5) appraisal = 'Très fiable';
    else if (score >= 3.7) appraisal = 'Fiable';
    else if (score >= 2.8) appraisal = 'Vigilance';
    else appraisal = 'Risque élevé';
  }
  return { score, completion, answered: completedCount, total: CLIENT_HEALTH_CRITERIA.length + 1, appraisal, color: score === null ? 'neutral' : completion < 50 ? 'neutral' : score >= 3.7 ? 'success' : score >= 2.8 ? 'warning' : 'danger' };
}
