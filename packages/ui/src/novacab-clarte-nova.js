/* NOVACAB 360 — « clarté Nova » : marque en rouge les barres de charge/budget au-delà de 90 %.
   Les barres sont rendues avec un style inline width:NN% ; on lit cette valeur, sans toucher au code des pages. */
export const OVER_THRESHOLD = 90;

export function parseWidthPercent(value) {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*%\s*$/.exec(String(value ?? ''));
  return m ? Number(m[1]) : null;
}
export function chargeLevel(pct, threshold = OVER_THRESHOLD) {
  return Number.isFinite(pct) && pct > threshold ? 'over' : 'ok';
}

const BAR_SELECTOR = '.progress, .budget-progress';

export function markChargeBars(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll(BAR_SELECTOR).forEach(bar => {
    const fill = bar.querySelector('span, i');
    const pct = fill ? parseWidthPercent(fill.style && fill.style.width) : null;
    if (pct === null) return;
    const level = chargeLevel(pct);
    if (bar.dataset.novaLevel !== level) bar.dataset.novaLevel = level;
    if (!bar.hasAttribute('title') && level === 'over') bar.setAttribute('title', `Charge à ${Math.round(pct)} %`);
  });
}

/* ---------- En-tête commun de la suite (identique au portail : logo, recherche, utilisateur) ---------- */
const HEADER_SELECTOR = 'header.topbar, .fact-header, .notice-top';
const PRODUCT_BY_PATH = [['/process', 'Process'], ['/compta', 'Compta'], ['/suivi-avis', 'Suivi Avis'], ['/temps', 'Temps'], ['/facturation', 'Facturation']];

export function productFromPath(pathname) {
  const p = String(pathname || '/');
  const hit = PRODUCT_BY_PATH.find(([prefix]) => p === prefix || p.startsWith(prefix + '/'));
  return hit ? hit[1] : '';
}

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => { if (v != null) n.setAttribute(k, v); });
  kids.forEach(k => n.append(k));
  return n;
}

export function mountSuiteHeader(doc = document) {
  if (!doc || !doc.querySelector) return false;
  if (doc.querySelector('.platform-topbar')) return false; // le portail possède déjà cet en-tête
  const header = doc.querySelector(HEADER_SELECTOR);
  if (!header) return false; // écran de connexion, chargement…
  header.classList.add('nova-suite-header');
  if (header.querySelector(':scope > [data-nova-brand]')) return true;
  const product = productFromPath(doc.defaultView ? doc.defaultView.location.pathname : '');
  const em = el('em'); em.textContent = '360';
  const b = el('b'); b.append('NOVACAB ', em);
  const small = el('small'); small.textContent = 'VOTRE PLATEFORME DE GESTION';
  const img = el('img', { src: '/novacab-mark.svg', alt: '', class: 'nova-suite-logo' });
  const brand = el('a', { href: '/', class: 'nova-suite-brand', 'aria-label': 'Accueil NOVACAB 360', 'data-nova-brand': '1' }, img, el('span', {}, b, small));
  header.prepend(brand);
  let anchor = brand;
  if (product) { const chip = el('span', { class: 'nova-suite-product', 'data-nova-brand': '1' }); chip.textContent = product; brand.after(chip); anchor = chip; }
  if (!header.querySelector('.suite-search')) {
    const label = el('span'); label.textContent = 'Rechercher un cabinet, un logiciel, une fonctionnalité…';
    const kbd = el('kbd'); kbd.textContent = 'Ctrl K';
    const search = el('button', { type: 'button', class: 'nova-suite-search', 'aria-label': 'Rechercher dans NOVACAB (Ctrl+K)', 'data-nova-brand': '1' }, label, kbd);
    search.addEventListener('click', () => doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })));
    anchor.after(search);
  }
  return true;
}

export function installClarteNova(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !doc.body || typeof MutationObserver === 'undefined' || doc.documentElement.dataset.novaClarte) return;
  doc.documentElement.dataset.novaClarte = '1';
  let queued = false;
  const run = () => { queued = false; markChargeBars(doc.body); try { mountSuiteHeader(doc); } catch (err) { /* ne jamais casser l'application */ } };
  const schedule = () => { if (!queued) { queued = true; (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : setTimeout)(run); } };
  new MutationObserver(schedule).observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
  schedule();
}
if (typeof document !== 'undefined') {
  if (document.body) installClarteNova(); else document.addEventListener('DOMContentLoaded', () => installClarteNova());
}
