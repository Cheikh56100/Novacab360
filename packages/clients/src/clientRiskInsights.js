import { calculateClientHealthScore } from './clientHealthScore.js';

const RISK_FIELDS = [
  { path: ['financial','fees_payment'], values: ['impayes','retards_frequents'], label: value => value === 'impayes' ? 'Honoraires du cabinet impayés' : 'Retards fréquents de règlement des honoraires', severity: value => value === 'impayes' ? 'critical' : 'high' },
  { path: ['financial','health'], values: ['critique','fragile'], label: value => value === 'critique' ? 'Situation financière critique' : 'Situation financière fragile', severity: value => value === 'critique' ? 'critical' : 'high' },
  { path: ['accounting','transmission'], values: ['tres_tardive','irreguliere'], label: value => value === 'tres_tardive' ? 'Transmission comptable très tardive' : 'Transmission comptable irrégulière', severity: value => value === 'tres_tardive' ? 'high' : 'medium' },
  { path: ['accounting','completeness'], values: ['souvent_incomplete'], label: () => 'Pièces comptables souvent incomplètes', severity: () => 'medium' },
  { path: ['director','reactivity'], values: ['tres_lente','lente'], label: value => value === 'tres_lente' ? 'Dirigeant très difficile à joindre' : 'Réactivité du dirigeant insuffisante', severity: value => value === 'tres_lente' ? 'high' : 'medium' },
  { path: ['director','commitment'], values: ['rarement','non_respecte'], label: value => value === 'non_respecte' ? 'Engagements non respectés' : 'Engagements rarement respectés', severity: value => value === 'non_respecte' ? 'high' : 'medium' },
  { path: ['director','organization'], values: ['desorganisee','peu_organisee'], label: value => value === 'desorganisee' ? 'Organisation de l’entreprise désorganisée' : 'Organisation de l’entreprise insuffisante', severity: value => value === 'desorganisee' ? 'high' : 'medium' },
  { path: ['organization','admin_support'], values: ['aucune'], label: () => 'Aucun relais administratif identifié', severity: () => 'medium' },
  { path: ['compliance','declarations'], values: ['non_declare','retards'], label: value => value === 'non_declare' ? 'Déclarations fiscales/sociales manquantes' : 'Retards déclaratifs', severity: value => value === 'non_declare' ? 'critical' : 'high' },
  ...['urssaf_payment','retraite_payment','mutuelle_payment','other_social_payment','payroll_payment','vat_payment','is_payment','cfe_payment','other_tax_payment'].map(key => ({
    path: ['compliance',key], values: ['impayes','retards_frequents'],
    label: value => `${({urssaf_payment:'URSSAF',retraite_payment:'Retraite complémentaire',mutuelle_payment:'Mutuelle / prévoyance',other_social_payment:'Autres caisses sociales',payroll_payment:'Salaires',vat_payment:'TVA',is_payment:'Impôt sur les sociétés',cfe_payment:'CFE',other_tax_payment:'Autres taxes'})[key]} : ${value === 'impayes' ? 'impayés' : 'retards fréquents'}`,
    severity: value => value === 'impayes' ? 'critical' : 'high'
  }))
];

const readPath = (source, path) => path.reduce((value, key) => value?.[key], source || {});
const severityRank = { critical: 0, high: 1, medium: 2, info: 3 };

export function getClientRiskFactors(healthProfile = {}) {
  return RISK_FIELDS.flatMap(field => {
    const value = readPath(healthProfile, field.path);
    if (!field.values.includes(value)) return [];
    return [{ key: field.path.join('.'), label: field.label(value), severity: field.severity(value) }];
  }).sort((a,b) => severityRank[a.severity] - severityRank[b.severity]);
}

export function buildClientRiskRows(clients = [], profiles = [], history = []) {
  const profileByClient = new Map(profiles.map(row => [String(row.client_id), row.relationship?.healthProfile || {}]));
  const historyByClient = new Map();
  history.forEach(row => {
    const key = String(row.client_id);
    if (!historyByClient.has(key)) historyByClient.set(key, []);
    historyByClient.get(key).push(row);
  });
  return clients.map(client => {
    const healthProfile = profileByClient.get(String(client.id)) || {};
    const score = calculateClientHealthScore(healthProfile);
    const factors = getClientRiskFactors(healthProfile);
    const snapshots = (historyByClient.get(String(client.id)) || []).slice().sort((a,b) => String(a.created_at).localeCompare(String(b.created_at)));
    let trend = 'new';
    let delta = null;
    if (snapshots.length >= 2) {
      const previous = calculateClientHealthScore(snapshots[snapshots.length - 2].health_profile || {});
      const current = calculateClientHealthScore(snapshots[snapshots.length - 1].health_profile || {});
      if (previous.score !== null && current.score !== null) {
        delta = Number((current.score - previous.score).toFixed(2));
        trend = delta <= -0.5 ? 'deteriorating' : delta >= 0.5 ? 'improving' : 'stable';
      }
    }
    const hasCriticalFactor = factors.some(item => item.severity === 'critical');
    const hasHighFactor = factors.some(item => item.severity === 'high');
    const hasMediumFactor = factors.some(item => item.severity === 'medium');
    const sufficientlyDocumented = score.completion >= 50;
    const risk = hasCriticalFactor || (sufficientlyDocumented && score.score !== null && score.score < 2.8) ? 'critical'
      : hasHighFactor || (sufficientlyDocumented && score.score !== null && score.score < 3.7) ? 'high'
      : hasMediumFactor || (sufficientlyDocumented && score.score !== null && score.score < 4.5) ? 'watch'
      : score.score === null || !sufficientlyDocumented ? 'incomplete' : 'good';
    return {
      id: String(client.id), name: client.nom || client.raison_sociale || 'Client sans nom',
      cdm: client.chefMissionName || 'Non attribué', score, factors, risk, trend, delta,
      profileExists: profileByClient.has(String(client.id)),
      lastSnapshotAt: snapshots.at(-1)?.created_at || null
    };
  }).sort((a,b) => {
    const riskRank = { critical:0, high:1, watch:2, incomplete:3, good:4 };
    return riskRank[a.risk] - riskRank[b.risk] || (a.score.score ?? 99) - (b.score.score ?? 99);
  });
}
