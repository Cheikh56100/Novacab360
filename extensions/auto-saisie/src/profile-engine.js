import { normalizeText } from './analyzer.js';

export function createClientProfile(input = {}) {
  return {
    schemaVersion: 1,
    clientId: String(input.clientId || '').trim(),
    clientName: String(input.clientName || '').trim(),
    nafCode: String(input.nafCode || '').trim(),
    sourceSystem: String(input.sourceSystem || '').trim(),
    sourceSocietyId: String(input.sourceSocietyId || '').trim(),
    sourceFetchedAt: input.sourceFetchedAt || null,
    sourceAccountCount: Number(input.sourceAccountCount) || 0,
    sourcePages: Number(input.sourcePages) || 0,
    declaredActivity: String(input.declaredActivity || '').trim(),
    verifiedActivity: String(input.verifiedActivity || '').trim(),
    activityEvidence: Array.isArray(input.activityEvidence) ? input.activityEvidence : [],
    activityVerifiedAt: input.activityVerifiedAt || null,
    chartOfAccounts: normalizeChart(input.chartOfAccounts || []),
    rules: {
      cabinet: normalizeRules(input.rules?.cabinet || []),
      sector: normalizeRules(input.rules?.sector || []),
      client: normalizeRules(input.rules?.client || [])
    },
    policy: {
      minimumProposalConfidence: clamp(input.policy?.minimumProposalConfidence, 0.85, 0.85, 1),
      sensitiveAmountCents: positiveInteger(input.policy?.sensitiveAmountCents),
      requireAttachmentAboveCents: positiveInteger(input.policy?.requireAttachmentAboveCents),
      allowedJournalCodes: Array.isArray(input.policy?.allowedJournalCodes) ? input.policy.allowedJournalCodes.map(String) : []
    }
  };
}

function normalizeChart(chart) {
  return chart.map(item => typeof item === 'string'
    ? { code: item.trim(), label: '', active: true }
    : { id: item.id == null ? null : String(item.id), code: String(item.code || '').trim(), label: String(item.label || '').trim(), active: item.active === true })
    .filter(item => item.code);
}

function normalizeRules(rules) {
  return rules.map(rule => {
    const confirmed = rule.status === 'confirmed' && rule.validationEventId && rule.confirmedBy && rule.confirmedAt && rule.reason;
    return ({
    ...rule,
    id: String(rule.id || ''),
    version: Math.max(1, Number(rule.version) || 1),
    scope: rule.scope || 'client',
    matchText: normalizeText(rule.matchText || rule.vendorKey || ''),
    account: String(rule.account || '').trim(),
    status: confirmed ? 'confirmed' : 'proposed',
    confirmedBy: rule.confirmedBy || null,
    confirmedAt: rule.confirmedAt || null
    });
  }).filter(rule => rule.matchText && rule.account);
}

function clamp(value, fallback, min, max) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

function positiveInteger(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function activityContext(profile = {}) {
  const verified = String(profile.verifiedActivity || '').trim();
  const activityVerified = Boolean(verified && profile.activityVerifiedAt && profile.activityEvidence?.length);
  return {
    activity: activityVerified ? verified : '',
    activitySource: activityVerified ? 'human_verified' : 'unknown',
    nafCode: String(profile.nafCode || ''),
    nafIsEvidenceOnly: true,
    warning: activityVerified ? null : 'Activité réelle non vérifiée ; le code NAF seul n’est pas utilisé comme preuve.'
  };
}

export function validateClientProfileForDossier(input = {}, dossierName = '') {
  const errors = [];
  if (normalizeText(input.clientName) !== normalizeText(dossierName) || !normalizeText(dossierName)) errors.push('Le profil doit correspondre exactement au dossier actif.');
  if (!Array.isArray(input.chartOfAccounts) || !input.chartOfAccounts.length) errors.push('Le plan comptable du dossier est obligatoire.');
  const sourceAt = Date.parse(input.sourceFetchedAt || '');
  if (input.sourceSystem !== 'myunisoft' || !input.sourceSocietyId || !Number.isFinite(sourceAt)) errors.push('Le profil doit provenir du plan MyUnisoft versionné du dossier.');
  else if (Date.now() - sourceAt > 7 * 86400000 || sourceAt > Date.now() + 5 * 60000) errors.push('Le plan comptable MyUnisoft est obsolète ou daté dans le futur.');
  if (!Number.isInteger(Number(input.sourceAccountCount)) || Number(input.sourceAccountCount) <= 0 || Number(input.sourcePages) !== 1 || Number(input.sourceAccountCount) !== (input.chartOfAccounts || []).length) errors.push('Le plan comptable est incomplet ou paginé; aucune proposition autorisée.');
  if (!Number.isInteger(Number(input.policy?.sensitiveAmountCents)) || Number(input.policy?.sensitiveAmountCents) <= 0) errors.push('Le seuil de montant sensible doit être défini en centimes.');
  if (!Number.isFinite(Number(input.policy?.minimumProposalConfidence)) || Number(input.policy?.minimumProposalConfidence) < 0.85) errors.push('Le seuil de confiance doit être explicitement défini à 0,85 minimum.');
  const chart = normalizeChart(input.chartOfAccounts || []);
  if (chart.some(account => !account.code || !account.label) || new Set(chart.map(account => account.code)).size !== chart.length) errors.push('Chaque compte doit avoir un code et un libellé uniques.');
  if ((input.chartOfAccounts || []).some(account => typeof account === 'object' && typeof account.active !== 'boolean')) errors.push('L’état actif/inactif de chaque compte doit être explicite.');
  if (!chart.some(account => account.code.startsWith('512') && account.active)) errors.push('Le plan comptable doit contenir au moins un compte bancaire 512 actif.');
  for (const scope of ['cabinet', 'sector', 'client']) {
    for (const rule of input.rules?.[scope] || []) {
      if (rule.status === 'confirmed' && (!rule.validationEventId || !rule.confirmedBy || !rule.confirmedAt || !String(rule.reason || '').trim())) {
        errors.push(`Règle ${scope} « ${rule.matchText || rule.vendorKey || ''} » sans preuve complète de validation humaine.`);
      }
      if (rule.status === 'confirmed' && !chart.some(account => account.code === String(rule.account) && account.active)) {
        errors.push(`Le compte cible de la règle « ${rule.matchText || rule.vendorKey || ''} » est absent ou inactif.`);
      }
    }
  }
  if (errors.length) return { ok: false, errors, profile: null };
  return { ok: true, errors: [], profile: createClientProfile(input) };
}

export function findApplicableRule(profile, normalizedDescription) {
  const text = normalizeText(normalizedDescription);
  const scopes = [
    { key: 'client', confidence: 0.97 },
    { key: 'sector', confidence: 0.88 },
    { key: 'cabinet', confidence: 0.84 }
  ];
  for (const { key, confidence } of scopes) {
    if (key === 'sector' && !activityContext(profile).activity) continue;
    const rules = profile?.rules?.[key] || [];
    const matching = rules.filter(rule => rule.status === 'confirmed' && rule.matchText === text);
    if (matching.length > 1) return { ambiguous: true, reason: `Plusieurs règles confirmées ${key} correspondent exactement.` };
    if (matching.length === 1) return { rule: matching[0], scope: key, confidence };
  }
  return { rule: null, scope: null, confidence: 0 };
}

export function isAccountInChart(profile, account) {
  return (profile?.chartOfAccounts || []).some(item => item.code === String(account) && item.active);
}
