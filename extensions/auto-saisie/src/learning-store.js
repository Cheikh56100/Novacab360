import { normalizeText } from './analyzer.js';
import { createClientProfile } from './profile-engine.js';

export function recordValidatedCorrection({
  validationStatus,
  validationEventId,
  collaboratorId,
  dossierId,
  scope = 'client',
  matchText,
  account,
  reason,
  priorRule = null,
  exceptionToRuleId = null,
  confirmedAt = new Date().toISOString()
}) {
  if (validationStatus !== 'validated' || !validationEventId) throw new Error('Une validation humaine existante et son identifiant sont obligatoires pour apprendre.');
  if (!collaboratorId) throw new Error('Auteur de la validation manquant.');
  if (!['client', 'sector', 'cabinet'].includes(scope)) throw new Error('Portée de règle invalide.');
  if (scope === 'client' && !dossierId) throw new Error('Identifiant de dossier manquant pour une règle client.');
  const normalized = normalizeText(matchText);
  if (normalized.length < 4) throw new Error('Motif de règle trop imprécis.');
  if (!/^\d{3,}[A-Z0-9]*$/i.test(String(account || '').trim())) throw new Error('Compte comptable invalide.');
  if (String(account).startsWith('512')) throw new Error('Un compte bancaire 512 ne peut pas devenir un compte cible appris.');
  if (!String(reason || '').trim()) throw new Error('La raison métier de la correction est obligatoire.');
  const version = Math.max(0, Number(priorRule?.version) || 0) + 1;
  const rule = {
    id: `${scope}:${dossierId || 'cabinet'}:${normalized}`,
    version,
    scope,
    dossierId: scope === 'client' ? String(dossierId || '') : null,
    matchText: normalized,
    account: String(account).trim(),
    status: 'confirmed',
    confirmedBy: String(collaboratorId),
    confirmedAt,
    validationEventId: String(validationEventId),
    reason: String(reason).trim(),
    exceptionToRuleId: exceptionToRuleId || null
  };
  const event = {
    type: priorRule ? 'rule_version_confirmed' : 'rule_confirmed',
    ruleId: rule.id,
    version,
    scope,
    actorId: rule.confirmedBy,
    validationEventId: rule.validationEventId,
    priorVersion: priorRule?.version || null,
    exceptionToRuleId: rule.exceptionToRuleId,
    reason: rule.reason,
    occurredAt: confirmedAt
  };
  return { rule, event };
}

export async function persistValidatedCorrection({ storage, dossierKey, correction, verifyValidationEvent }) {
  if (!storage?.get || !storage?.set) throw new Error('Stockage local versionné indisponible.');
  if (typeof verifyValidationEvent !== 'function') throw new Error('Vérificateur d’événement serveur absent ; aucune règle n’est enregistrée.');
  const verified = await verifyValidationEvent({ eventId: correction?.validationEventId, dossierId: correction?.dossierId || dossierKey, collaboratorId: correction?.collaboratorId });
  if (verified?.valid !== true) throw new Error('Événement de validation humaine non vérifié ; aucune règle n’est enregistrée.');
  const stored = await storage.get(['accountingProfiles', 'accountingRuleEvents']);
  const ruleEvents = Array.isArray(stored.accountingRuleEvents) ? stored.accountingRuleEvents : [];
  const profiles = stored.accountingProfiles && typeof stored.accountingProfiles === 'object' && !Array.isArray(stored.accountingProfiles) ? stored.accountingProfiles : {};
  const rawProfile = profiles[dossierKey];
  if (!rawProfile) throw new Error('Profil comptable validé introuvable pour ce dossier.');
  const profile = createClientProfile(rawProfile);
  if (!profile.chartOfAccounts.some(accountItem => accountItem.code === String(correction.account) && accountItem.active)) throw new Error('Le compte cible est absent ou inactif dans le profil du dossier.');
  const currentRules = profile.rules[correction.scope] || [];
  const priorRule = currentRules.find(item => item.matchText === normalizeText(correction.matchText)) || null;
  const { rule, event } = recordValidatedCorrection({ ...correction, dossierId: correction.dossierId || profile.clientId, priorRule });
  const updatedProfile = {
    ...rawProfile,
    schemaVersion: 1,
    rules: {
      ...(rawProfile.rules || {}),
      [correction.scope]: [...(rawProfile.rules?.[correction.scope] || []).filter(item => normalizeText(item.matchText || item.vendorKey) !== rule.matchText), rule]
    }
  };
  profiles[dossierKey] = updatedProfile;
  await storage.set({ accountingProfiles: profiles, accountingRuleEvents: [...ruleEvents, event] });
  return { rule, event };
}
