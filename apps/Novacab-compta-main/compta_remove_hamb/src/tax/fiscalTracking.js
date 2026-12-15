export const FISCAL_MODULES = ['IS', 'IR', 'CFE', 'CVAE'];

export function readFiscalTracking(client = {}) {
  const raw = client.raw_data && typeof client.raw_data === 'object' ? client.raw_data : {};
  const dataTracking = raw.fiscaliteSuivi && typeof raw.fiscaliteSuivi === 'object' ? raw.fiscaliteSuivi : {};
  const profileTracking = client.fiscal_tracking && typeof client.fiscal_tracking === 'object' ? client.fiscal_tracking : {};
  const merged = { ...dataTracking, ...profileTracking };
  for (const module of FISCAL_MODULES) {
    if (dataTracking[module] || profileTracking[module]) merged[module] = { ...(dataTracking[module] || {}), ...(profileTracking[module] || {}) };
  }
  return merged;
}

export function inferFiscalApplicability(client = {}, module) {
  const raw = client.raw_data && typeof client.raw_data === 'object' ? client.raw_data : {};
  const regime = String(raw.taxRegime || raw.regimeFiscal || '').toLowerCase();
  const category = String(raw.taxCategory || raw.categorieFiscale || '').toLowerCase();
  if (module === 'IS') return /\bis\b|impôt sur les sociétés/.test(regime) || /société à l'is/.test(category);
  if (module === 'IR') return /\bir\b|impôt sur le revenu/.test(regime) || /\bir\b/.test(category);
  if (module === 'CFE') return true;
  if (module === 'CVAE') {
    const turnover = Number(String(raw.caAnnuelHT || raw.tvaCAAnnuelHT || '').replace(',', '.'));
    return Number.isFinite(turnover) && turnover > 152500;
  }
  return false;
}

export function emptyInstallment() {
  return { amount: '', declared: false, declarationDate: '', paid: false, paymentDate: '', amountManual: false };
}

export function defaultFiscalYear(module, year, client = {}) {
  const applicable = inferFiscalApplicability(client, module);
  if (module === 'IS') return {
    year, annualAmount: '', referenceAmount: '', declared: false, declarationDate: '', paid: false, paymentDate: '',
    installmentsEnabled: null, installments: Array.from({ length: 4 }, () => emptyInstallment()),
  };
  if (module === 'IR') return {
    year, amount: '', paid: false, paymentDate: '', dividendsTaken: false, dividendsAmount: '',
    declarationStatus: 'cabinet_to_declare', declarationDate: '', informedDate: '',
  };
  if (module === 'CFE') return {
    year, monthly: false, amount: '', avisReceived: false, avisDate: '', paid: false, paymentDate: '',
    juneDepositEnabled: false, juneDeposit: emptyInstallment(),
  };
  if (module === 'CVAE') return {
    year, turnover: '', valueAdded: '', amount: '', installmentsEnabled: null, declaration1330Required: false, declaration1330Status: 'a_faire', declaration1330Date: '',
    installments: [emptyInstallment(), emptyInstallment()], liquidationDeclared: false, liquidationDate: '', balance: '', balancePaid: false, balancePaymentDate: '',
  };
  return { year, applicable };
}

export function getFiscalModuleState(client, module, year) {
  const tracking = readFiscalTracking(client);
  const moduleData = tracking[module] && typeof tracking[module] === 'object' ? tracking[module] : {};
  const yearData = moduleData.years?.[String(year)] || {};
  return {
    applicable: moduleData.applicable ?? inferFiscalApplicability(client, module),
    ...defaultFiscalYear(module, year, client),
    ...yearData,
    year,
  };
}

export function updateFiscalModuleState(tracking, module, year, nextState, applicable) {
  const current = tracking && typeof tracking === 'object' ? tracking : {};
  const currentModule = current[module] && typeof current[module] === 'object' ? current[module] : {};
  return {
    ...current,
    [module]: {
      ...currentModule,
      applicable: typeof applicable === 'boolean' ? applicable : currentModule.applicable,
      years: {
        ...(currentModule.years || {}),
        [String(year)]: { ...nextState, year },
      },
    },
  };
}

export function calculateInstallment(amount, count = 4) {
  const value = Number(String(amount ?? '').replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0 || count < 1) return '';
  return (Math.round((value / count) * 100) / 100).toFixed(2);
}
