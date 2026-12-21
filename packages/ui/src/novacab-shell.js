/* NOVACAB 360 — coque commune des 7 applications (0.8.94)
   Aucune dépendance. Chargée par chaque application (import en fin de main.jsx).
   Elle ne touche ni aux couleurs ni au thème : elle ajoute seulement des gestes qui font gagner du temps.

   1. Sélecteur d'applications (icône grille) dans la barre du haut.
   2. Titre d'onglet « Page · Logiciel » + icône d'onglet propre à chaque logiciel.
   3. Récents et favoris (lus par le portail).
   4. Recherche globale Ctrl+K / Cmd+K (logiciels, pages, clients).
   5. Mémoire de la dernière page et des derniers filtres, par logiciel.
   6. Blocs de chargement à la place des messages « Chargement… ».
   7. États vides qui proposent une action.
   8. Info-bulles sur les abréviations métier (POP, CDM, AGO, FE…).
*/

/* ------------------------------------------------------------------ registre */
export const APPS = [
  { id: 'portal',      label: 'Portail NOVACAB 360', short: 'NOVACAB 360', path: '/',             color: '#0a4f8f', glyph: 'N' },
  { id: 'process',     label: 'NOVACAB Process',     short: 'Process',     path: '/process/',     color: '#7c5cd6', glyph: 'P' },
  { id: 'compta',      label: 'NOVACAB Compta',      short: 'Compta',      path: '/compta/',      color: '#1287d6', glyph: 'C' },
  { id: 'suivi-avis',  label: 'NOVACAB Suivi Avis',  short: 'Suivi Avis',  path: '/suivi-avis/',  color: '#0891b2', glyph: 'V' },
  { id: 'temps',       label: 'NOVACAB Temps',       short: 'Temps',       path: '/temps/',       color: '#16a34a', glyph: 'T' },
  { id: 'facturation', label: 'NOVACAB Facturation', short: 'Facturation', path: '/facturation/', color: '#db2777', glyph: 'F' },
  { id: 'ofx-bridge',  label: 'OFX Bridge',          short: 'OFX Bridge',  path: '/ofx-bridge/',  color: '#64748b', glyph: 'O' },
];
export const appById = id => APPS.find(a => a.id === id) || null;

export const KEYS = {
  favorites: 'novacab.favorites.v1',
  recents: 'novacab.recents.v1',
  apps: 'novacab.apps.v1',
  clients: 'novacab.clients.v1',
  recentClients: 'novacab.recentClients.v1',
  state: id => `novacab.state.${id}.v1`,
};

export const ABBREVIATIONS = {
  POP: 'Information importante du cabinet (POP)',
  CDM: 'Chef de mission',
  AGO: 'Assemblée générale ordinaire',
  AGE: 'Assemblée générale extraordinaire',
  FE: 'Facturation électronique',
  LM: 'Lettre de mission',
  AMR: 'Avis de mise en recouvrement',
  EBICS: 'Échanges bancaires sécurisés (EBICS)',
  TDFC: 'Tableau de détermination du résultat fiscal et des comptes',
  CFE: 'Cotisation foncière des entreprises',
  CVAE: 'Cotisation sur la valeur ajoutée des entreprises',
  IS: 'Impôt sur les sociétés',
  IR: 'Impôt sur le revenu',
  OFX: 'Format d’import bancaire OFX',
};

/* --------------------------------------------------------- fonctions pures */
export function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function detectSoftware(pathname) {
  const p = pathname || '/';
  const hit = APPS.filter(a => a.path !== '/').sort((a, b) => b.path.length - a.path.length)
    .find(a => p === a.path.slice(0, -1) || p.startsWith(a.path));
  return hit || APPS[0];
}

/* 0 = pas de correspondance ; plus grand = meilleur. Tous les mots saisis doivent être présents. */
export function scoreMatch(query, label, extra = '') {
  const q = normalize(query);
  if (!q) return 1;
  const l = normalize(label);
  const hay = `${l} ${normalize(extra)}`;
  const tokens = q.split(' ').filter(Boolean);
  if (!tokens.every(t => hay.includes(t))) return 0;
  let score = 100;
  if (l.startsWith(q)) score += 60;
  else if (l.includes(q)) score += 30;
  for (const t of tokens) if (l.split(/[\s'’\-·/]+/).some(w => w.startsWith(t))) score += 10;
  return score - Math.min(l.length, 60) / 10;
}

export function buildTitle(app, page) {
  const p = String(page || '').replace(/\s+/g, ' ').trim();
  if (!p || normalize(p).includes(normalize(app.short)) || normalize(p) === normalize(app.label)) {
    return app.id === 'portal' ? 'NOVACAB 360' : `NOVACAB ${app.short}`;
  }
  return `${p.slice(0, 48)} · ${app.short}`;
}

export function faviconDataUri(app) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${app.color}"/><text x="16" y="22.5" font-family="Arial,Helvetica,sans-serif" font-size="19" font-weight="700" text-anchor="middle" fill="#ffffff">${app.glyph}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function toggleInList(list, id) {
  const set = Array.isArray(list) ? list.filter(Boolean) : [];
  return set.includes(id) ? set.filter(x => x !== id) : [...set, id];
}

export function pushRecent(list, entry, max = 8) {
  const rest = (Array.isArray(list) ? list : []).filter(x => x && x.id !== entry.id);
  return [entry, ...rest].slice(0, max);
}

export function clientUrl(clientId, currentId) {
  const id = encodeURIComponent(String(clientId));
  return currentId === 'process' ? `/process/?client_id=${id}#/clients` : `/compta/?client_id=${id}`;
}

export function isLoadingText(text) {
  const t = String(text || '').trim();
  return t.length > 0 && t.length < 120 && /^(chargement|préparation|initialisation|synchronisation|vérification|connexion à|ouverture)/i.test(t);
}

export function isEmptyText(text) {
  const t = String(text || '').trim();
  return t.length > 0 && t.length < 220 && /^(aucun|aucune|pas de |pas encore|rien )/i.test(t) && !isLoadingText(t);
}

export function matchCreateLabel(text) {
  return /^[+＋\s]*(nouvel(le)?|nouveau|créer|ajouter|saisir|importer)\b/i.test(String(text || '').trim());
}

/* --------------------------------------------------------------- stockage */
const hasWindow = typeof window !== 'undefined' && typeof document !== 'undefined';
const listeners = new Set();

function readJson(key, fallback) {
  try { const raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
function writeJson(key, value, silent = false) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { return false; }
  if (!silent) notify();
  return true;
}
function notify() { listeners.forEach(fn => { try { fn(); } catch { /* ignore */ } }); }

export function subscribe(fn) {
  listeners.add(fn);
  const onStorage = e => { if (!e.key || String(e.key).startsWith('novacab.')) fn(); };
  if (hasWindow) window.addEventListener('storage', onStorage);
  return () => { listeners.delete(fn); if (hasWindow) window.removeEventListener('storage', onStorage); };
}

export const getFavorites = () => hasWindow ? readJson(KEYS.favorites, []).filter(id => appById(id)) : [];
export function toggleFavorite(id) { if (!hasWindow) return []; const next = toggleInList(getFavorites(), id); writeJson(KEYS.favorites, next); return next; }
export const getRecents = () => hasWindow ? readJson(KEYS.recents, []).filter(r => r && appById(r.id)) : [];
export function recordVisit(id, page) {
  if (!hasWindow || !appById(id) || id === 'portal') return;
  const list = getRecents();
  const prev = list.find(r => r.id === id);
  const nextPage = page || prev?.page || '';
  if (prev && prev.page === nextPage && Date.now() - (prev.at || 0) < 30000 && list[0]?.id === id) return;
  writeJson(KEYS.recents, pushRecent(list, { id, page: nextPage, at: Date.now() }));
}
export function setAvailable(ids) {
  if (!hasWindow) return;
  const clean = [...new Set((ids || []).filter(id => appById(id)))];
  const prev = readJson(KEYS.apps, null);
  if (prev && JSON.stringify(prev.ids) === JSON.stringify(clean)) return;
  writeJson(KEYS.apps, { ids: clean, at: Date.now() });
}
export function getAvailable() { const v = hasWindow ? readJson(KEYS.apps, null) : null; return v && Array.isArray(v.ids) ? v.ids : null; }

/* Index clients partagé entre applications (identifiant, nom, SIREN seulement). */
export function setClients(src, list) {
  if (!hasWindow || !Array.isArray(list)) return;
  const items = list.filter(c => c && c.id != null && (c.nom || c.name))
    .slice(0, 3000).map(c => ({ i: String(c.id), n: String(c.nom || c.name), s: String(c.siren || '') }));
  const sig = `${items.length}|${items[0]?.i || ''}|${items[items.length - 1]?.i || ''}`;
  const store = readJson(KEYS.clients, { bySrc: {} });
  if (store.bySrc?.[src]?.sig === sig) return;
  store.bySrc = { ...(store.bySrc || {}), [src]: { sig, items, at: Date.now() } };
  writeJson(KEYS.clients, store, true);
}
export function getClients() {
  if (!hasWindow) return [];
  const store = readJson(KEYS.clients, { bySrc: {} });
  const seen = new Map();
  for (const entry of Object.values(store.bySrc || {})) for (const c of entry.items || []) if (!seen.has(c.i)) seen.set(c.i, { id: c.i, nom: c.n, siren: c.s });
  return [...seen.values()];
}
export const getRecentClients = () => hasWindow ? readJson(KEYS.recentClients, []) : [];
export function recordClient(client) {
  if (!hasWindow || !client?.id) return;
  writeJson(KEYS.recentClients, pushRecent(getRecentClients(), { id: String(client.id), nom: client.nom || '', at: Date.now() }, 6), true);
}

/* ------------------------------------------------------------------ DOM */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
const svgNs = 'http://www.w3.org/2000/svg';
function svgIcon(paths, size = 18) {
  const s = document.createElementNS(svgNs, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  for (const d of paths) { const p = document.createElementNS(svgNs, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
}
const gridIcon = () => svgIcon(['M4 4h4v4H4z', 'M10 4h4v4h-4z', 'M16 4h4v4h-4z', 'M4 10h4v4H4z', 'M10 10h4v4h-4z', 'M16 10h4v4h-4z', 'M4 16h4v4H4z', 'M10 16h4v4h-4z', 'M16 16h4v4h-4z'], 18);
const searchIcon = () => svgIcon(['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M21 21l-4.3-4.3'], 16);
const starIcon = filled => { const s = svgIcon(['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'], 15); if (filled) s.setAttribute('fill', 'currentColor'); return s; };
const pastille = (app, size = 28) => { const el = h('span', { class: 'nc-pastille', 'aria-hidden': 'true' }, app.glyph); el.style.background = app.color; el.style.width = el.style.height = `${size}px`; return el; };

const visible = el => !!el && (el.offsetParent !== null || el.getClientRects().length > 0);
const cleanLabel = el => {
  const span = el.querySelector?.(':scope > span:not(.soon-dot)');
  const raw = (span?.textContent || el.textContent || '').replace(/\s+/g, ' ').trim();
  return raw;
};

/* ------------------------------------------------------------- application */
if (hasWindow && !window.__novacabShellLoaded) {
  window.__novacabShellLoaded = true;
  const current = detectSoftware(window.location.pathname);
  const isPortal = current.id === 'portal';
  const bootAt = Date.now();
  let restoredPage = false;
  const initialSaved = (() => { try { return JSON.parse(window.localStorage.getItem(KEYS.state(current.id)) || '{}').page || ''; } catch { return ''; } })();
  let currentPageLabel = '';
  const seenFields = new WeakSet();
  const defaults = new WeakMap();
  let restoredFields = [];
  let toastTimer = null;

  /* ----- page courante ---------------------------------------------------- */
  const PAGE_SELECTORS = [
    'aside .nav-item.selected', 'aside nav .selected', 'aside nav .active', '.platform-nav.active',
    'nav.fact-nav .active', '.sidebar .side-active', '[aria-current="page"]',
    '.topbar .page-context strong',
  ];
  function readPage() {
    for (const sel of PAGE_SELECTORS) {
      const el = document.querySelector(sel);
      if (el && visible(el)) { const t = cleanLabel(el); if (t && t.length <= 60) return t; }
    }
    if (isPortal) return '';
    const h1 = document.querySelector('main h1, h1');
    const t = (h1?.textContent || '').replace(/\s+/g, ' ').trim();
    return t && t.length <= 60 ? t : '';
  }

  /* ----- titre + icône d'onglet ------------------------------------------ */
  function applyTitleAndIcon(page) {
    const title = buildTitle(current, page);
    if (document.title !== title) document.title = title;
    let link = document.querySelector('link[data-nc-icon]');
    if (!link) {
      document.querySelectorAll('link[rel~="icon"]').forEach(l => l.remove());
      link = h('link', { rel: 'icon', type: 'image/svg+xml', 'data-nc-icon': '1', href: faviconDataUri(current) });
      document.head.append(link);
    }
  }

  /* ----- navigation (pages du logiciel) ---------------------------------- */
  const NAV_SELECTORS = ['aside nav button', 'aside nav a', 'aside .nav-item', 'nav.fact-nav button', 'nav.fact-nav a', '.platform-sidebar .platform-nav'];
  function collectNavItems() {
    const out = []; const seen = new Set();
    document.querySelectorAll(NAV_SELECTORS.join(',')).forEach(el => {
      if (el.disabled || el.closest('.nc-pal,.nc-sw-panel')) return;
      const label = cleanLabel(el);
      const key = normalize(label);
      if (!label || label.length > 50 || seen.has(key)) return;
      seen.add(key); out.push({ el, label });
    });
    return out;
  }

  /* ----- mémoire par logiciel -------------------------------------------- */
  const loadState = () => readJson(KEYS.state(current.id), { page: '', pages: {} });
  function saveState(state) { writeJson(KEYS.state(current.id), state, true); }

  function rememberableField(el) {
    if (!el || el.disabled || el.readOnly) return false;
    if (el.closest('form,dialog,[role="dialog"],[aria-modal="true"],.modal,.drawer,.notice-drawer,.nc-pal,.nc-sw-panel')) return false;
    if (el.tagName === 'SELECT') return el.options.length > 1;
    if (el.tagName !== 'INPUT') return false;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (type === 'search') return true;
    return type === 'text' && /recherch|filtr|cherch/i.test(`${el.placeholder || ''} ${el.getAttribute('aria-label') || ''}`);
  }
  function fieldKey(el) {
    const id = el.id && /^[a-z][\w-]{1,40}$/i.test(el.id) && !/\d{3,}/.test(el.id) ? el.id : '';
    const base = el.name || id || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '';
    const scope = el.closest('main') || document;
    const same = [...scope.querySelectorAll(el.tagName.toLowerCase())].filter(rememberableField);
    return `${el.tagName.toLowerCase()}:${normalize(base)}:${same.indexOf(el)}`;
  }
  function setNativeValue(el, value) {
    const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  }
  function onFieldEvent(e) {
    const el = e.target;
    if (e.isTrusted === false || !rememberableField(el)) return;
    const page = normalize(currentPageLabel || readPage()) || '_';
    const state = loadState();
    const pageState = { ...(state.pages[page] || {}) };
    const key = fieldKey(el);
    if (defaults.has(el) && defaults.get(el) === el.value) delete pageState[key]; else pageState[key] = el.value;
    state.pages = { ...state.pages, [page]: pageState };
    saveState(state);
  }
  function restoreFields() {
    const page = normalize(currentPageLabel || readPage()) || '_';
    const stored = loadState().pages[page] || {};
    const scope = document.querySelector('main') || document.body;
    scope.querySelectorAll('select,input').forEach(el => {
      if (seenFields.has(el) || !rememberableField(el)) return;
      seenFields.add(el); defaults.set(el, el.value);
      const want = stored[fieldKey(el)];
      if (want === undefined || want === el.value) return;
      if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === want)) return;
      setNativeValue(el, want); restoredFields.push(el);
    });
    if (restoredFields.length) showToast();
  }
  function resetRestored() {
    const page = normalize(currentPageLabel || readPage()) || '_';
    restoredFields.forEach(el => { if (el.isConnected && defaults.has(el)) setNativeValue(el, defaults.get(el)); });
    const state = loadState(); delete state.pages[page]; saveState(state);
    restoredFields = []; hideToast();
  }
  function showToast() {
    hideToast();
    const t = h('div', { class: 'nc-toast', role: 'status', 'data-nc-toast': '1' },
      h('span', {}, 'Vos derniers filtres ont été retrouvés.'),
      h('button', { type: 'button', onclick: resetRestored }, 'Réinitialiser'),
      h('button', { type: 'button', class: 'nc-toast-x', 'aria-label': 'Fermer', onclick: hideToast }, '×'));
    document.body.append(t);
    toastTimer = window.setTimeout(hideToast, 9000);
  }
  function hideToast() { window.clearTimeout(toastTimer); document.querySelectorAll('[data-nc-toast]').forEach(n => n.remove()); }

  function maybeRestorePage() {
    if (restoredPage || isPortal) return;
    const nav = collectNavItems();
    if (!nav.length) return;
    restoredPage = true;
    if (Date.now() - bootAt > 20000) return;
    const hash = window.location.hash.replace(/^#\/?/, '');
    if (hash || /(?:^|[?&])(client_id|space)=/.test(window.location.search)) return;
    const saved = initialSaved;
    if (!saved || normalize(saved) === normalize(readPage())) return;
    const target = nav.find(n => normalize(n.label) === normalize(saved));
    if (target) target.el.click();
  }

  /* ----- blocs de chargement --------------------------------------------- */
  function enhanceLoading() {
    document.querySelectorAll('.nc-loading').forEach(el => { if (!isLoadingText(el.textContent.replace(/\s+/g, ' '))) { el.classList.remove('nc-loading'); el.removeAttribute('aria-busy'); } });
    document.querySelectorAll('[class*="empty"],[class*="loading"]').forEach(el => {
      const cls = String(el.className || '');
      if (/screen|icon|spin|nc-/.test(cls) || el.children.length > 4) return;
      if (isLoadingText(el.textContent.replace(/\s+/g, ' '))) { el.classList.add('nc-loading'); el.setAttribute('aria-busy', 'true'); }
    });
  }

  /* ----- états vides avec action ----------------------------------------- */
  function findCreateButton(from) {
    for (let node = from.parentElement; node && node !== document.body; node = node.parentElement) {
      const hit = [...node.querySelectorAll('button,a[role="button"]')].find(b => !from.contains(b) && !b.disabled && visible(b) && matchCreateLabel(b.textContent) && !b.closest('.nc-pal,.nc-sw-panel,form,dialog,[role="dialog"]'));
      if (hit) return hit;
      if (node.tagName === 'MAIN') break;
    }
    return null;
  }
  function activeFilters(scope) {
    const out = [];
    scope.querySelectorAll('select,input').forEach(el => {
      if (!rememberableField(el)) return;
      if (el.tagName === 'SELECT') { if (el.selectedIndex > 0) out.push(el); } else if (el.value) out.push(el);
    });
    return out;
  }
  function enhanceEmpty() {
    document.querySelectorAll('[class*="empty"]').forEach(el => {
      const cls = String(el.className || '');
      if (el.hasAttribute('data-nc-empty') || /icon|nc-|pops-/.test(cls) || el.closest('.nc-pal,.nc-sw-panel,dialog,[role="dialog"]')) return;
      const own = el.textContent.replace(/\s+/g, ' ');
      if (!isEmptyText(own) || el.querySelector('button,a')) return;
      const scope = el.closest('main') || document.body;
      const create = findCreateButton(el);
      const filters = activeFilters(scope);
      if (!create && !filters.length) return;
      el.setAttribute('data-nc-empty', '1');
      const row = h('div', { class: 'nc-empty-actions', 'data-nc-added': '1' });
      if (filters.length) row.append(h('button', { type: 'button', class: 'nc-btn nc-btn-ghost', onclick: () => filters.forEach(f => { if (f.isConnected) setNativeValue(f, f.tagName === 'SELECT' ? f.options[0].value : ''); }) }, 'Réinitialiser les filtres'));
      if (create) row.append(h('button', { type: 'button', class: 'nc-btn', onclick: () => create.click() }, create.textContent.replace(/^[+＋\s]+/, '').replace(/\s+/g, ' ').trim()));
      el.append(row);
    });
    document.querySelectorAll('[data-nc-empty]').forEach(el => { if (!el.querySelector('[data-nc-added]')) el.removeAttribute('data-nc-empty'); });
  }

  /* ----- info-bulles sur les abréviations -------------------------------- */
  function enhanceAbbreviations() {
    document.querySelectorAll('button,a,th,[role="tab"],nav span,aside span').forEach(el => {
      if (el.hasAttribute('title') || el.children.length > 2) return;
      const key = el.textContent.replace(/\s+/g, ' ').trim();
      if (ABBREVIATIONS[key]) el.setAttribute('title', ABBREVIATIONS[key]);
    });
  }

  /* ----- sélecteur d'applications ---------------------------------------- */
  const HOSTS = ['.top-actions', '.notice-user', '.fact-header-actions'];
  let panel = null; let panelBtn = null;
  function availableApps() {
    const ids = getAvailable();
    const favs = getFavorites();
    let apps = APPS.filter(a => a.id !== 'portal' && (!ids || ids.includes(a.id) || a.id === current.id));
    apps = [...apps.filter(a => favs.includes(a.id)), ...apps.filter(a => !favs.includes(a.id))];
    return [appById('portal'), ...apps];
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; } if (panelBtn) { panelBtn.setAttribute('aria-expanded', 'false'); panelBtn = null; } document.removeEventListener('mousedown', onOutside, true); document.removeEventListener('keydown', onPanelKey, true); }
  const onOutside = e => { if (panel && !panel.contains(e.target) && !(panelBtn && panelBtn.contains(e.target))) closePanel(); };
  const onPanelKey = e => { if (e.key === 'Escape') { const b = panelBtn; closePanel(); b?.focus(); } };
  function openPanel(btn) {
    closePanel(); panelBtn = btn; btn.setAttribute('aria-expanded', 'true');
    const favs = getFavorites();
    const list = h('ul', { class: 'nc-sw-list' });
    availableApps().forEach(app => {
      const isCurrent = app.id === current.id;
      const star = app.id === 'portal' ? null : h('button', { type: 'button', class: `nc-star${favs.includes(app.id) ? ' on' : ''}`, 'aria-pressed': String(favs.includes(app.id)), title: favs.includes(app.id) ? 'Retirer des favoris' : 'Ajouter aux favoris', onclick: e => { e.preventDefault(); e.stopPropagation(); toggleFavorite(app.id); openPanel(btn); } }, starIcon(favs.includes(app.id)));
      list.append(h('li', {}, h('a', { class: `nc-sw-item${isCurrent ? ' current' : ''}`, href: app.path, 'aria-current': isCurrent ? 'page' : null }, pastille(app), h('span', { class: 'nc-sw-name' }, app.id === 'portal' ? 'Accueil · tous les logiciels' : app.label), isCurrent ? h('em', {}, 'Ouvert') : null), star));
    });
    panel = h('div', { class: 'nc-sw-panel', role: 'dialog', 'aria-label': 'Changer de logiciel' },
      h('div', { class: 'nc-sw-head' }, 'Changer de logiciel'), list,
      h('button', { type: 'button', class: 'nc-sw-search', onclick: () => { closePanel(); openPalette(); } }, searchIcon(), h('span', {}, 'Rechercher partout'), h('kbd', {}, 'Ctrl K')));
    document.body.append(panel);
    const r = btn.getBoundingClientRect();
    const w = Math.min(320, window.innerWidth - 16);
    panel.style.width = `${w}px`;
    panel.style.top = `${Math.round(r.bottom + 8)}px`;
    panel.style.left = `${Math.max(8, Math.min(Math.round(r.right - w), window.innerWidth - w - 8))}px`;
    document.addEventListener('mousedown', onOutside, true); document.addEventListener('keydown', onPanelKey, true);
    panel.querySelector('.nc-sw-item')?.focus();
  }
  function mountSwitcher() {
    if (isPortal || document.querySelector('[data-nc-switcher]')) return;
    const host = HOSTS.map(s => document.querySelector(s)).find(Boolean);
    if (!host) return;
    const btn = h('button', { type: 'button', class: 'nc-sw-btn', title: 'Changer de logiciel', 'aria-label': 'Changer de logiciel', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: e => { e.stopPropagation(); panel ? closePanel() : openPanel(btn); } }, gridIcon());
    const find = h('button', { type: 'button', class: 'nc-sw-btn', title: 'Rechercher (Ctrl+K)', 'aria-label': 'Rechercher dans NOVACAB (Ctrl+K)', onclick: () => openPalette() }, searchIcon());
    host.prepend(h('span', { class: 'nc-sw-wrap', 'data-nc-switcher': '1' }, find, btn));
  }

  /* ----- recherche globale (Ctrl+K) -------------------------------------- */
  let pal = null;
  function paletteItems(query) {
    const q = query.trim();
    const items = [];
    const push = (group, label, hint, app, run, extra = '') => { const s = scoreMatch(q, label, extra); if (s > 0) items.push({ group, label, hint, app, run, score: s }); };
    const apps = availableApps();
    apps.forEach(app => push('Logiciels', app.id === 'portal' ? 'Accueil NOVACAB 360' : app.label, app.id === current.id ? 'Ouvert' : '', app, () => { window.location.assign(app.path); }, app.short));
    collectNavItems().forEach(n => push(`Pages · ${current.short}`, n.label, '', current, () => n.el.click()));
    if (!q) {
      const rc = getRecentClients();
      rc.forEach(c => items.push({ group: 'Clients récents', label: c.nom || 'Dossier', hint: 'Reprendre', app: appById('compta'), run: () => openClient(c), score: 200 }));
    } else {
      const all = getClients();
      let n = 0;
      for (const c of all) {
        const s = scoreMatch(q, c.nom, c.siren);
        if (s > 0) { items.push({ group: 'Clients', label: c.nom, hint: c.siren ? `SIREN ${c.siren}` : '', app: appById('compta'), run: () => openClient(c), score: s + 5 }); if (++n > 60) break; }
      }
    }
    const order = ['Clients récents', 'Clients', `Pages · ${current.short}`, 'Logiciels'];
    const grouped = [];
    order.forEach(g => items.filter(i => i.group === g).sort((a, b) => b.score - a.score).slice(0, g === 'Logiciels' ? 8 : 7).forEach(i => grouped.push(i)));
    return grouped;
  }
  function openClient(c) { recordClient(c); closePalette(); window.location.assign(clientUrl(c.id, current.id)); }
  function closePalette() { if (!pal) return; const prev = pal.prev; pal.remove(); pal = null; document.body.classList.remove('nc-pal-open'); if (prev && prev.isConnected) prev.focus?.(); }
  function openPalette() {
    if (pal) { pal.querySelector('input')?.focus(); return; }
    closePanel();
    const prev = document.activeElement;
    let items = []; let index = 0;
    const input = h('input', { type: 'text', class: 'nc-pal-input', placeholder: 'Rechercher un client, une page, un logiciel…', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'nc-pal-list', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
    const list = h('ul', { class: 'nc-pal-list', id: 'nc-pal-list', role: 'listbox' });
    const foot = h('div', { class: 'nc-pal-foot' }, h('span', {}, '↑↓ pour choisir · ↵ pour ouvrir · Échap pour fermer'));
    const box = h('div', { class: 'nc-pal-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Recherche globale' }, h('div', { class: 'nc-pal-bar' }, searchIcon(), input), list, foot);
    pal = h('div', { class: 'nc-pal', onmousedown: e => { if (e.target === pal) closePalette(); } }, box);
    pal.prev = prev;
    function render() {
      items = paletteItems(input.value); index = Math.min(index, Math.max(items.length - 1, 0));
      list.replaceChildren();
      if (!items.length) {
        const noIndex = getClients().length === 0;
        list.append(h('li', { class: 'nc-pal-none' }, noIndex && input.value.trim() ? 'Aucun résultat. Les clients se chargent après l’ouverture de Process ou de Compta.' : 'Aucun résultat.'));
        return;
      }
      let last = '';
      items.forEach((it, i) => {
        if (it.group !== last) { list.append(h('li', { class: 'nc-pal-group', role: 'presentation' }, it.group)); last = it.group; }
        list.append(h('li', { class: `nc-pal-item${i === index ? ' on' : ''}`, role: 'option', id: `nc-opt-${i}`, 'aria-selected': String(i === index), onmousemove: () => { if (index !== i) { index = i; mark(); } }, onclick: () => run(i) },
          pastille(it.app || current, 22), h('span', { class: 'nc-pal-label' }, it.label), it.hint ? h('small', {}, it.hint) : null));
      });
      input.setAttribute('aria-activedescendant', `nc-opt-${index}`);
    }
    function mark() { list.querySelectorAll('.nc-pal-item').forEach((n, i) => { n.classList.toggle('on', i === index); n.setAttribute('aria-selected', String(i === index)); }); input.setAttribute('aria-activedescendant', `nc-opt-${index}`); list.querySelector('.nc-pal-item.on')?.scrollIntoView({ block: 'nearest' }); }
    function run(i) { const it = items[i]; if (!it) return; const fn = it.run; closePalette(); fn(); }
    input.addEventListener('input', () => { index = 0; render(); });
    pal.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { index = (index + 1) % items.length; mark(); } }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { index = (index - 1 + items.length) % items.length; mark(); } }
      else if (e.key === 'Enter') { e.preventDefault(); run(index); }
      else if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
    });
    document.body.append(pal); document.body.classList.add('nc-pal-open');
    render(); input.focus();
  }

  /* ----- boucle principale ------------------------------------------------ */
  let timer = null;
  const observer = new MutationObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(tick, 200); });
  const observe = () => observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-current'] });
  function tick() {
    observer.disconnect();
    try {
      maybeRestorePage();
      const page = readPage();
      if (page !== currentPageLabel) {
        currentPageLabel = page;
        applyTitleAndIcon(page);
        if (page && !isPortal) { if (restoredPage) { const st = loadState(); if (st.page !== page) { st.page = page; saveState(st); } } recordVisit(current.id, page); }
      } else if (!document.querySelector('link[data-nc-icon]')) applyTitleAndIcon(page);
      mountSwitcher();
      if (!isPortal) restoreFields();
      enhanceLoading(); enhanceEmpty(); enhanceAbbreviations();
    } catch (err) { /* la coque ne doit jamais casser l'application */ if (window.console) console.debug('[novacab-shell]', err); }
    observe();
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && pal) { closePalette(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key).toLowerCase() === 'k') { e.preventDefault(); pal ? closePalette() : openPalette(); }
  });
  document.addEventListener('click', e => { if (e.target instanceof Element && e.target.closest('.platform-search')) openPalette(); });
  document.addEventListener('change', onFieldEvent, true);
  document.addEventListener('input', onFieldEvent, true);
  window.addEventListener('popstate', () => { window.clearTimeout(timer); timer = window.setTimeout(tick, 120); });

  /* dernier client consulté (lien profond ?client_id=…) */
  const deepClient = new URLSearchParams(window.location.search).get('client_id');
  if (deepClient && !isPortal) {
    window.setTimeout(() => { const c = getClients().find(x => x.id === deepClient); if (c) recordClient(c); const st = loadState(); st.lastClient = { id: deepClient, nom: c?.nom || st.lastClient?.nom || '' }; saveState(st); }, 2500);
  }

  window.NovacabShell = { APPS, getFavorites, toggleFavorite, getRecents, recordVisit, setAvailable, setClients, getClients, openPalette, subscribe };
  const start = () => { applyTitleAndIcon(''); tick(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
}
