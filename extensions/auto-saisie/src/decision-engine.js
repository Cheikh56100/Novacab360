import { normalizeText } from './analyzer.js';
import { extractFlowMetadata, parseEuroCents } from './flow-engine.js';
import { activityContext, findApplicableRule, isAccountInChart } from './profile-engine.js';

const classifiers = [
  { type: 'cheque_or_remittance', pattern: /\b(CHQ|CHEQUE|CHEQUES|REMISE DE CHEQUE|REMISE CHQ|REM CHQ)\b/, hold: true, reason: 'Chèque ou remise de chèques : maintien en attente par défaut, identification humaine requise.' },
  { type: 'bank_fee', pattern: /\b(FRAIS|COMMISSION|AGIOS|COTISATION BANCAIRE|TENUE DE COMPTE)\b/, account: '62700000', confidence: 0.79 },
  { type: 'social_contribution', pattern: /\b(URSSAF|SSI|COTISATION SOCIALE|RETRAITE|MUTUELLE)\b/, account: '64500000', confidence: 0.76 },
  { type: 'tax', pattern: /\b(DGFIP|IMPOT|TAXE|TRESOR PUBLIC|TVA)\b/, account: '63500000', confidence: 0.72 },
  { type: 'cash_deposit', pattern: /\b(VERSEMENT ESPECES|DEPOT ESPECES|REMISE ESPECES)\b/, hold: true, reason: 'Versement d’espèces sans détail de caisse ou justificatif exploitable : rapprochement manuel requis.' },
  { type: 'transfer', pattern: /\b(VIREMENT|VIR SEPA|SEPA SCT)\b/, confidence: 0.55 },
  { type: 'supplier_payment', pattern: /\b(PAIEMENT CB|PAIEMENT FOURNISSEUR|CARTE|PRELEVEMENT|PRELEV|ACHAT)\b/, confidence: 0.5 }
];

export function classifyOperation(flow) {
  const text = normalizeText([
    flow?.bankLabel,
    flow?.importComment,
    flow?.humanComment,
    flow?.counterparty?.label,
    flow?.counterparty?.complementaryText
  ].filter(Boolean).join(' '));
  for (const classifier of classifiers) if (classifier.pattern.test(text)) return { ...classifier, evidenceText: text };
  return { type: 'unknown', confidence: 0, evidenceText: text, reason: 'Nature non reconnue de façon suffisamment fiable.' };
}

export function analyzeFlow(flow, rawProfile = {}) {
  const profile = rawProfile.schemaVersion ? rawProfile : rawProfile;
  const alerts = [...(flow?.alerts || [])];
  const forbidden = ['lettrage', 'other_flows', 'responses', 'new_entry'];
  if (forbidden.includes(flow?.pageType)) alerts.push(`Type de page hors périmètre : ${flow.pageType}.`);
  if (flow?.status === 'blocked' || flow?.balanced === false || flow?.duplicate) alerts.push('Le contrôle structurel du flux n’est pas validé.');
  const sourceFetchedAt = Date.parse(rawProfile?.sourceFetchedAt || '');
  if (rawProfile?.sourceSystem !== 'myunisoft' || !rawProfile?.sourceSocietyId || !Number.isFinite(sourceFetchedAt) || Date.now() - sourceFetchedAt > 7 * 86400000 || sourceFetchedAt > Date.now() + 5 * 60000 || Number(rawProfile?.sourcePages) !== 1 || Number(rawProfile?.sourceAccountCount) !== (rawProfile?.chartOfAccounts || []).length) alerts.push('Profil/plan MyUnisoft absent, incomplet ou obsolète; actualisez les données avant toute proposition.');
  if (alerts.length) return blockedResult(flow, alerts);

  const category = classifyOperation(flow);
  const metadata = {
    ...extractFlowMetadata(flow || {}),
    ...(flow?.metadata || {}),
    unknownComment: flow?.unclassifiedComment || flow?.metadata?.unknownComment || ''
  };
  const amountCents = Math.abs(parseEuroCents(flow?.amount) ?? (Number.isFinite(flow?.debitCents) ? flow.debitCents : 0));
  const humanText = normalizeText(metadata.humanText || flow?.humanComment || '');
  if (metadata.unknownComment) return blockedResult(flow, ['Commentaire détecté sans origine clairement identifiée ; contrôle humain requis avant toute proposition.']);
  const bankNature = classifyOperation({ bankLabel: flow?.bankLabel, importComment: flow?.importComment });
  const humanNature = classifyOperation({ bankLabel: flow?.humanComment });
  if (bankNature.type !== 'unknown' && humanNature.type !== 'unknown' && bankNature.type !== humanNature.type) {
    return blockedResult(flow, [`Informations contradictoires : le flux bancaire évoque « ${bankNature.type} » alors que le commentaire humain évoque « ${humanNature.type} ».`]);
  }
  if (flow?.identityConfidence === 'composite_unverified') alerts.push('Identité du flux reconstituée sans identifiant source partagé.');
  if (/\b(ANNULE|ANNULATION|ERREUR|CONTESTE|NE PAS IMPUTER|A VERIFIER)\b/.test(humanText)) {
    return blockedResult(flow, ['Commentaire humain signalant une annulation, une erreur ou une vérification.']);
  }
  if (category.hold) return {
    status: 'needs_human_review', decisionStage: 'exception', operationType: category.type,
    currentAccount: flow?.counterparty?.account || '', proposedAccount: null,
    confidence: 1, confidenceLabel: 'Règle de blocage', explanation: category.reason,
    evidence: evidence(flow, metadata, profile), alerts: [category.reason], actionRequired: 'Identifier et traiter manuellement ; aucune imputation proposée.'
  };

  const ruleText = normalizeText(flow?.ruleMatchText || flow?.supplier || flow?.counterparty?.label || flow?.bankLabel || '');
  const applicable = findApplicableRule(profile, ruleText);
  if (applicable.ambiguous) return blockedResult(flow, [applicable.reason]);
  if (!applicable.rule) return {
    status: 'needs_human_review', decisionStage: 'classification_only', operationType: category.type,
    supplierCandidate: flow?.supplier || null,
    currentAccount: flow?.counterparty?.account || '', proposedAccount: null,
    confidence: category.confidence || 0.35, confidenceLabel: category.confidence ? 'Nature probable, compte non confirmé' : 'Faible',
    explanation: category.reason || `Nature détectée : ${category.type}. Aucune règle comptable confirmée ne correspond exactement.`,
    evidence: evidence(flow, metadata, profile), alerts: [], actionRequired: 'Contrôler le libellé, les commentaires et la pièce ; confirmer le compte humainement.'
  };

  const account = applicable.rule.account;
  if (!isAccountInChart(profile, account)) return blockedResult(flow, [`Le compte ${account} de la règle n’existe pas ou est inactif dans le plan comptable du dossier.`]);
  const minimum = profile?.policy?.minimumProposalConfidence ?? 0.85;
  if (!profile?.policy?.sensitiveAmountCents) return blockedResult(flow, ['Seuil de montant sensible absent du profil ; aucune proposition autorisée sans politique client vérifiée.']);
  const effectiveConfidence = flow?.identityConfidence === 'composite_unverified' ? Math.min(applicable.confidence, 0.83) : applicable.confidence;
  if (effectiveConfidence < minimum) return {
    status: 'needs_human_review', decisionStage: 'below_threshold', operationType: category.type,
    currentAccount: flow?.counterparty?.account || '', proposedAccount: account,
    confidence: effectiveConfidence, confidenceLabel: 'Sous le seuil de proposition',
    explanation: `Règle ${applicable.scope} exacte v${applicable.rule.version}, mais confiance effective ${effectiveConfidence.toFixed(2)} sous le seuil ${minimum.toFixed(2)} (identité du flux sans clé source partagée).`,
    evidence: evidence(flow, metadata, profile), alerts: [], actionRequired: 'Arbitrage humain requis.'
  };
  if (profile?.policy?.sensitiveAmountCents && amountCents >= profile.policy.sensitiveAmountCents) return blockedResult(flow, ['Montant au-dessus du seuil sensible configuré. Arbitrage humain obligatoire.']);
  if (profile?.policy?.requireAttachmentAboveCents && amountCents >= profile.policy.requireAttachmentAboveCents && !metadata.attachments.length) return blockedResult(flow, ['Justificatif obligatoire au-delà du seuil configuré, pièce non détectée.']);
  if (profile?.policy?.allowedJournalCodes?.length && !profile.policy.allowedJournalCodes.includes(String(flow?.journal || ''))) return blockedResult(flow, ['Journal non autorisé par le profil client.']);

  return {
    status: 'proposal', decisionStage: 'rule_confirmed', operationType: category.type,
    supplierCandidate: flow?.supplier || (['transfer', 'supplier_payment'].includes(category.type) ? applicable.rule.matchText : null),
    currentAccount: flow?.counterparty?.account || '', proposedAccount: account,
    confidence: effectiveConfidence, confidenceLabel: 'Règle confirmée — proposition à valider',
    rule: { id: applicable.rule.id, version: applicable.rule.version, scope: applicable.scope, confirmedBy: applicable.rule.confirmedBy, confirmedAt: applicable.rule.confirmedAt },
    explanation: `Correspondance exacte avec la règle ${applicable.scope} « ${applicable.rule.matchText} » (version ${applicable.rule.version}), confirmée par ${applicable.rule.confirmedBy || 'collaborateur'}. La validation comptable reste humaine.`,
    evidence: evidence(flow, metadata, profile), alerts: [], actionRequired: 'Vérifier la proposition, les pièces et le contexte, puis décider humainement.'
  };
}

function evidence(flow, metadata, profile) {
  return {
    bankLabel: flow?.bankLabel || flow?.bankLine?.label || '',
    importComment: flow?.importComment || '',
    humanComment: flow?.humanComment || '',
    references: metadata.references || [],
    interbankCodes: metadata.interbankCodes || [],
    attachments: metadata.attachments || [],
    activity: activityContext(profile || {}).activity,
    nafCode: profile?.nafCode || '',
    nafIsEvidenceOnly: true
  };
}

function blockedResult(flow, alerts) {
  return {
    status: 'blocked', decisionStage: 'structural_control', operationType: 'undetermined',
    supplierCandidate: flow?.supplier || null,
    currentAccount: flow?.counterparty?.account || '', proposedAccount: null,
    confidence: 0, confidenceLabel: 'Bloqué',
    explanation: 'Aucune imputation proposée car un contrôle de sécurité ou de cohérence a échoué.',
    evidence: {}, alerts, actionRequired: 'Corriger ou clarifier la donnée source hors de l’agent ; aucune action MyUnisoft.'
  };
}
