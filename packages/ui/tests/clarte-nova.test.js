import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseWidthPercent, chargeLevel, productFromPath } from '../src/novacab-clarte-nova.js';

const root = new URL('../../../', import.meta.url).pathname;
const css = readFileSync(join(root, 'packages/ui/src/novacab-clarte-nova.css'), 'utf8');

function lum(hex){const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]}
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};

test('le bouton principal passe à #0A6EBD avec un texte blanc ≥ 4,5:1', () => {
  assert.match(css, /--nova-blue-action:#0A6EBD/);
  assert.ok(ratio('#0A6EBD', '#FFFFFF') >= 4.5);
});
test('les statuts À jour / À surveiller / En retard sont lisibles (≥ 4,5:1)', () => {
  for (const [bg, fg] of [['#E3F5EC','#11663F'],['#FFF1D6','#8A4B00'],['#FDE7E5','#A12622']]) assert.ok(ratio(bg, fg) >= 4.5, `${bg}/${fg}`);
});
test('barres : rouges strictement au-delà de 90 %', () => {
  assert.equal(parseWidthPercent('93%'), 93);
  assert.equal(parseWidthPercent('abc'), null);
  assert.equal(chargeLevel(90), 'ok');
  assert.equal(chargeLevel(90.5), 'over');
  assert.equal(chargeLevel(120), 'over');
});
test('chaque application charge la couche « clarté Nova » en dernier', () => {
  for (const app of ['Novacab-process-main','Novacab-compta-main','portal','novacab-temps','Novacab-suivi-avis-main','novacab-facturation']) {
    const main = readFileSync(join(root, 'apps', app, 'src/main.jsx'), 'utf8');
    const i = main.lastIndexOf('novacab-clarte-nova.css');
    assert.ok(i > main.lastIndexOf('novacab-brand-system.css'), app);
    assert.match(main, /novacab-clarte-nova\.js/, app);
  }
});

test('barre latérale blanche : textes foncés lisibles et un seul logo par en-tête', () => {
  assert.ok(ratio('#2B3F55', '#FFFFFF') >= 7);
  assert.ok(ratio('#4A5E75', '#FFFFFF') >= 4.5);
  assert.ok(ratio('#4A5E75', '#F3F6FA') >= 4.5);
  assert.match(css, /\.platform-brand[^{]*:has\(img\)::before\{content:none/);
});

test('barre ouverte : la page se décale (232 px), plus de pastille produit, accroche visible', () => {
  assert.match(css, /\.app-shell:has\(\.novacab-nav-rail\.nav-expanded\)>\.main-area\{margin-left:232px/);
  assert.match(css, /\.layout:has\(\.novacab-nav-rail\.nav-expanded\)\{grid-template-columns:232px/);
  assert.match(css, /\.platform-layout:has\(\.platform-sidebar\.nav-expanded\)\{grid-template-columns:232px/);
  assert.match(css, /\.novacab-nav-rail \.product-tag\{display:none/);
  assert.match(css, /brand-wordmark small\{grid-row:2/);
});

test('en-tête commun : dégradé du portail, logo unique, produit déduit de l’adresse', () => {
  assert.match(css, /--nova-header-bg:linear-gradient\(100deg,#061a3c,#082b53 70%,#06446d\)/);
  assert.match(css, /\.nova-suite-header :is\(\.brand,\.fact-brand,\.ago-brand,\.notice-brand/);
  assert.equal(productFromPath('/compta/'), 'Compta');
  assert.equal(productFromPath('/suivi-avis/x'), 'Suivi Avis');
  assert.equal(productFromPath('/'), '');
  const js = readFileSync(join(root, 'packages/ui/src/novacab-clarte-nova.js'), 'utf8');
  assert.match(js, /platform-topbar/);
});

test('encadrés bleus lisibles, bouton POP et pastille de notifications visibles dans l’en-tête', () => {
  assert.match(css, /\.platform-hero,\.welcome-banner[^{]*\) :is\(h1,h2,h3,h4,b,strong\)\{color:#fff!important/);
  assert.match(css, /\.nova-suite-header \.pops-launch\{background:rgba\(255,255,255,\.12\)!important/);
  assert.match(css, /\.nova-suite-header \.notification-count\{top:-9px/);
  assert.match(css, /:not\(:is\(\.pops-panel,\.notification-popover/);
});

test('avatar de l’en-tête : initiales bleu nuit sur fond blanc', () => {
  assert.match(css, /\.profile-trigger \.top-avatar[^{]*\{background:#fff!important;color:#082B53!important/);
  assert.ok(ratio('#082B53', '#FFFFFF') >= 7);
});
test('Temps déclare l’état navExpanded utilisé par sa barre latérale', () => {
  const app = readFileSync(join(root, 'apps/novacab-temps/src/App.jsx'), 'utf8');
  assert.match(app, /\[navExpanded,setNavExpanded\]=useState\(false\)/);
});

test('le « 360 » de l’en-tête commun est bleu dans toutes les applications', () => {
  const css = readFileSync(new URL('../src/novacab-clarte-nova.css', import.meta.url), 'utf8');
  assert.match(css, /\.nova-suite-header \.nova-suite-brand b em[^{]*\{[^}]*color:#07A0EF!important/);
});
