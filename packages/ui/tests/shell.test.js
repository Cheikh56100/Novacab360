import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  APPS, detectSoftware, normalize, scoreMatch, buildTitle, faviconDataUri, toggleInList, pushRecent,
  clientUrl, isLoadingText, isEmptyText, matchCreateLabel, ABBREVIATIONS,
} from '../src/novacab-shell.js';

const root = new URL('../../../', import.meta.url).pathname;
const appDirs = ['Novacab-process-main', 'Novacab-compta-main', 'portal', 'Novacab-suivi-avis-main', 'novacab-temps', 'novacab-facturation'];

test('détection du logiciel d’après l’adresse', () => {
  assert.equal(detectSoftware('/').id, 'portal');
  assert.equal(detectSoftware('/process/').id, 'process');
  assert.equal(detectSoftware('/process').id, 'process');
  assert.equal(detectSoftware('/suivi-avis/x').id, 'suivi-avis');
  assert.equal(detectSoftware('/facturation/').id, 'facturation');
  assert.equal(detectSoftware('/inconnu/').id, 'portal');
});

test('titre d’onglet « Page · Logiciel » et repli sans page', () => {
  const process = APPS.find(a => a.id === 'process');
  assert.equal(buildTitle(process, 'Planning & Échéances'), 'Planning & Échéances · Process');
  assert.equal(buildTitle(process, ''), 'NOVACAB Process');
  assert.equal(buildTitle(process, 'Process'), 'NOVACAB Process');
  assert.equal(buildTitle(APPS[0], ''), 'NOVACAB 360');
});

test('chaque logiciel a une couleur et une lettre uniques pour l’icône d’onglet', () => {
  assert.equal(new Set(APPS.map(a => a.color)).size, APPS.length);
  assert.equal(new Set(APPS.map(a => a.glyph)).size, APPS.length);
  for (const app of APPS) assert.match(faviconDataUri(app), /^data:image\/svg\+xml,/);
});

test('recherche : accents, ordre des mots et préfixes', () => {
  assert.equal(normalize('  Échéances  Fiscales '), 'echeances fiscales');
  assert.ok(scoreMatch('echeance', 'Planning & Échéances') > 0);
  assert.ok(scoreMatch('dupont sarl', 'SARL Dupont', '123456789') > 0);
  assert.ok(scoreMatch('123456', 'SARL Dupont', '123456789') > 0);
  assert.equal(scoreMatch('zzz', 'SARL Dupont'), 0);
  assert.ok(scoreMatch('dup', 'Dupont') > scoreMatch('dup', 'Les amis Dupont'));
});

test('favoris et récents', () => {
  assert.deepEqual(toggleInList(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleInList(['a', 'b'], 'a'), ['b']);
  const list = pushRecent([{ id: 'x' }, { id: 'y' }], { id: 'y', page: 'P' }, 3);
  assert.deepEqual(list.map(r => r.id), ['y', 'x']);
  assert.equal(pushRecent(Array.from({ length: 10 }, (_, i) => ({ id: String(i) })), { id: 'n' }, 8).length, 8);
});

test('ouverture d’un client dans Compta ou Process', () => {
  assert.equal(clientUrl('42', 'compta'), '/compta/?client_id=42');
  assert.equal(clientUrl('a b', 'process'), '/process/?client_id=a%20b#/clients');
  assert.equal(clientUrl('7', 'temps'), '/compta/?client_id=7');
});

test('détection des chargements, états vides et boutons de création', () => {
  assert.ok(isLoadingText('Chargement des tâches…'));
  assert.ok(!isLoadingText('Aucune tâche'));
  assert.ok(isEmptyText('Aucune tâche pour le moment.'));
  assert.ok(!isEmptyText('Chargement des dossiers…'));
  assert.ok(matchCreateLabel('+ Nouvelle tâche'));
  assert.ok(matchCreateLabel('Créer un client'));
  assert.ok(!matchCreateLabel('Supprimer'));
});

test('abréviations métier expliquées (POP, CDM, AGO…)', () => {
  for (const key of ['POP', 'CDM', 'AGO', 'FE', 'LM', 'AMR']) assert.ok(ABBREVIATIONS[key], key);
});

test('les 7 applications chargent la coque, le confort de lecture et l’écran de démarrage', () => {
  for (const app of appDirs) {
    const main = readFileSync(join(root, 'apps', app, 'src/main.jsx'), 'utf8');
    assert.match(main, /novacab-comfort\.css/, `${app}: confort`);
    assert.match(main, /novacab-shell\.js/, `${app}: coque`);
    assert.ok(main.indexOf('novacab-light-theme.css') < main.indexOf('novacab-comfort.css'), `${app}: thème inchangé et chargé avant`);
    const html = readFileSync(join(root, 'apps', app, 'index.html'), 'utf8');
    assert.match(html, /class="nc-boot"/, `${app}: blocs gris au démarrage`);
  }
});

function* css(dir) {
  for (const name of readdirSync(dir)) {
    if (['node_modules', 'dist', 'tests', 'ofx-bridge', 'data', 'compta_remove_hamb'].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* css(p); else if (p.endsWith('.css')) yield p;
  }
}

test('aucun texte de moins de 12 px dans les feuilles de style des applications', () => {
  const bad = [];
  for (const dir of ['apps', 'packages']) {
    for (const file of css(join(root, dir))) {
      if (!/\/src\//.test(file) || /leaflet/.test(file)) continue;
      for (const m of readFileSync(file, 'utf8').matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/g)) if (Number(m[1]) < 12) bad.push(`${file.replace(root, '')} ${m[0]}`);
    }
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('le bouton POP est expliqué', () => {
  for (const p of ['apps/Novacab-process-main/src/PopsCenter.jsx', 'apps/Novacab-compta-main/src/PopsCenter.jsx', 'packages/notifications/src/PopsCenter.jsx']) {
    const src = readFileSync(join(root, p), 'utf8');
    assert.match(src, /Infos cabinet/, p);
    assert.match(src, /Informations importantes du cabinet \(POP\)/, p);
  }
});

test('le portail propose uniquement les favoris et ne présente plus les récents', () => {
  const src = readFileSync(join(root, 'apps/portal/src/App.jsx'), 'utf8');
  assert.doesNotMatch(src, /Repris récemment/);
  assert.match(src, /Mes favoris/);
  assert.match(src, /toggleFavorite/);
});
