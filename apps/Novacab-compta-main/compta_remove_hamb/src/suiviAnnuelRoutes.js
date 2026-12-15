export const SUIVI_ANNUEL_LABEL = 'Suivi annuel';
export const SUIVI_ANNUEL_STORAGE_KEY = 'novacab-compta-suivi-annuel-tab';
export const SUIVI_ANNUEL_TABS = Object.freeze(['budgets', 'bilans', 'fiscalite']);

const ROUTE_ALIASES = Object.freeze({
  tax: 'fiscalite',
  'process-budgets': 'budgets',
  'process-bilan': 'bilans',
  annual: 'bilans',
});

export function normalizeSuiviAnnuelTab(value) {
  return SUIVI_ANNUEL_TABS.includes(value) ? value : 'fiscalite';
}

export function readSuiviAnnuelTab(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    return normalizeSuiviAnnuelTab(target?.getItem(SUIVI_ANNUEL_STORAGE_KEY));
  } catch {
    return 'fiscalite';
  }
}

export function writeSuiviAnnuelTab(tab, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(SUIVI_ANNUEL_STORAGE_KEY, normalizeSuiviAnnuelTab(tab));
  } catch {
    // Le hub reste utilisable si le stockage local est indisponible.
  }
}

export function resolveSuiviAnnuelRoute(route, rememberedTab = 'fiscalite') {
  const key = String(route || '').trim();
  if (Object.prototype.hasOwnProperty.call(ROUTE_ALIASES, key)) {
    return { page: 'suivi-annuel', tab: ROUTE_ALIASES[key] };
  }
  if (key === 'suivi-annuel') {
    return { page: 'suivi-annuel', tab: normalizeSuiviAnnuelTab(rememberedTab) };
  }
  return { page: key || 'home', tab: null };
}
