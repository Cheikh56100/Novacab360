/**
 * Moteur local de préqualification des écritures MyUnisoft.
 * Les règles apprises restent dans chrome.storage.local : aucun transfert réseau.
 */
export function normalizeText(value = '') {
  return String(value)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleUpperCase('fr-FR')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

export function isAuthorizedPilotDossier(detectedName = '', authorizedName = '') {
  const detected = normalizeText(detectedName);
  const authorized = normalizeText(authorizedName);
  return Boolean(detected && authorized && detected === authorized);
}

export function isSupportedAnalysisPage(pageType = '') {
  return pageType === 'bank_pending' || pageType === 'portfolio';
}

export function parsePortfolioRows(rows, headers) {
  const normalizedHeaders = headers.map((header) => normalizeText(header));
  const dossierIndex = normalizedHeaders.findIndex((h) => /^(DOSSIER|SOCIETE|ENTREPRISE)$/.test(h));
  const bankIndex = normalizedHeaders.findIndex((h) => /FLUX BANCAIRE/.test(h));
  if (dossierIndex < 0 || bankIndex < 0) {
    return { supported: false, reason: 'Colonnes Dossier et Flux bancaire non identifiées.', dossiers: [] };
  }
  const dossiers = rows.map((cells) => {
    const name = String(cells[dossierIndex] ?? '').trim();
    const rawBank = String(cells[bankIndex] ?? '').trim();
    const match = rawBank.match(/\d+/);
    const pendingCount = match ? Number(match[0]) : null;
    return { name, bankPending: pendingCount, hasBankWork: pendingCount !== null && pendingCount > 0 };
  }).filter((row) => row.name);
  return {
    supported: true,
    reason: null,
    dossierCount: dossiers.length,
    dossiersWithBankWork: dossiers.filter((row) => row.hasBankWork).length,
    bankPendingTotal: dossiers.reduce((sum, row) => sum + (row.bankPending ?? 0), 0),
    dossiers
  };
}

function vendorKey(label = '', complementaryText = '') {
  const text = normalizeText(`${label} ${complementaryText}`);
  if (!text) return '';
  // Retire les termes bancaires génériques afin de rapprocher les libellés récurrents.
  const cleaned = text.replace(/\b(PAIEMENT|CARTE|CB|VIREMENT|SEPA|PRELEVEMENT|PRELEV|ACHAT|RETRAIT|DU|DE|DES|LE|LA|LES|AU|AUX|FR|EUR|EURO|TPE|REMise|BANQUE)\b/g, ' ')
    .replace(/\b\d{2,}\b/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length >= 3 ? cleaned : text;
}

export function classifyBankEntry({ account = '', mainLabel = '', complementaryText = '', activity = '', rules = {} }) {
  const currentAccount = String(account || '').trim();
  const evidence = [mainLabel, complementaryText, activity].map((v) => String(v || '').trim()).filter(Boolean);
  const key = vendorKey(mainLabel, complementaryText);
  if (!evidence.length) return { status: 'needs_review', currentAccount, vendorKey: key, reason: 'Informations insuffisantes pour contrôler l’imputation.' };
  if (currentAccount === '512000' || currentAccount.startsWith('512')) {
    return { status: 'protected', currentAccount, vendorKey: key, reason: 'Compte bancaire : aucune proposition de remplacement ne sera faite sur le compte 512.' };
  }

  // Les chèques et remises restent en attente par défaut ; le moteur n'invente
  // pas de compte cible et demande l'identification humaine.
  const chequeText = normalizeText(`${mainLabel} ${complementaryText} ${activity}`);
  const isChequeOperation = /\b(CHQ|CHEQUE|CHEQUES)\b/.test(chequeText)
    || /\b(REMISE|REM)\s+(DE\s+)?(CHQ|CHEQUE|CHEQUES)\b/.test(chequeText);
  if (isChequeOperation) {
    const alreadyOnHold = currentAccount.startsWith('472');
    return {
      status: alreadyOnHold ? 'intentional_hold' : 'cheque_to_hold',
      currentAccount,
      vendorKey: key,
      confidence: 'rule',
      evidence,
      reason: alreadyOnHold
        ? 'Chèque ou remise de chèque volontairement isolé en 472. Identification à demander au gérant ; ne pas reclasser automatiquement.'
        : 'Chèque ou remise de chèque détecté : maintien en attente par défaut. Identifier la pièce et la contrepartie avec un collaborateur ; aucun compte cible n’est proposé.'
    };
  }

  // Only an explicitly human-confirmed exact dossier/vendor rule can authorize
  // a suggestion. Substring matches caused unrelated suppliers to inherit rules.
  const entries = Object.entries(rules || {}).filter(([, rule]) =>
    rule?.account && rule?.vendorKey && rule?.source === 'human_confirmed'
  );
  const exact = entries.find(([storedKey, rule]) =>
    normalizeText(storedKey) === key && normalizeText(rule.vendorKey) === key
  );
  if (exact) {
    const [storedKey, rule] = exact;
    return {
      status: currentAccount === String(rule.account) ? 'already_correct' : 'suggested',
      currentAccount,
      suggestedAccount: String(rule.account),
      vendorKey: String(rule.vendorKey || storedKey),
      confidence: 'high',
      confidenceScore: 0.96,
      decisionSource: 'exact_human_confirmed_rule',
      evidence,
      reason: currentAccount === String(rule.account)
        ? `Règle validée précédemment pour ${rule.vendorKey}. Le compte actuel correspond.`
        : `Règle validée précédemment pour ${rule.vendorKey}. Vérifier la pièce avant de retenir cette imputation.`,
      learnedAt: rule.learnedAt || null
    };
  }
  if (/^471/.test(currentAccount)) {
    return { status: 'suspense', currentAccount, vendorKey: key, evidence, reason: 'Compte d’attente détecté. Aucun compte de destination fiable n’est encore mémorisé pour ce fournisseur.' };
  }
  if (!currentAccount) return { status: 'needs_review', currentAccount, vendorKey: key, evidence, reason: 'Compte non détecté dans la ligne visible.' };
  return { status: 'observed', currentAccount, vendorKey: key, evidence, reason: 'Aucune règle de fournisseur validée. Le compte est affiché sans être considéré comme correct.' };
}

export function buildEntrySuggestion(entry, rules = {}) {
  return classifyBankEntry({
    account: entry.account,
    mainLabel: entry.label,
    complementaryText: entry.complementaryText,
    activity: entry.activity,
    rules
  });
}

export function makeRuleKey(label = '', complementaryText = '') {
  return vendorKey(label, complementaryText);
}

/**
 * Décide si l'onglet dossier ACTIF de MyUnisoft est le dossier pilote.
 * Les candidats viennent du lecteur de page (texte, zone, marqueur « actif »).
 * Règle de sécurité : le nom doit correspondre exactement ET l'onglet doit être
 * identifiable comme l'actif (marqueur actif, ou seul onglet dossier ouvert).
 */
const BAR_MAX_TOP = 45;
export function resolveActiveDossier(candidates = [], authorizedName = '') {
  const authorized = normalizeText(authorizedName);
  if (!authorized) return { ok: false, reason: 'no_pilot' };
  const inBar = (c) => c && c.top !== null && c.top !== undefined && c.top < BAR_MAX_TOP;
  const exactTitle = candidates.find((c) => c.source === 'title' && normalizeText(c.text) === authorized);
  if (exactTitle) return { ok: true, name: exactTitle.text, via: 'title' };
  const exactBar = candidates.filter((c) => inBar(c) && normalizeText(c.text) === authorized);
  if (!exactBar.length) return { ok: false, reason: 'not_found' };
  const active = exactBar.find((c) => c.active);
  if (active) return { ok: true, name: active.text, via: 'active-tab' };
  const others = new Set(candidates
    .filter((c) => inBar(c) && c.text.length >= 3 && /[A-Za-z\u00C0-\u00FF]{2,}/.test(c.text))
    .map((c) => normalizeText(c.text))
    .filter((t) => t && t !== authorized));
  if (others.size === 0) return { ok: true, name: exactBar[0].text, via: 'single-tab' };
  return { ok: false, reason: 'ambiguous' };
}
