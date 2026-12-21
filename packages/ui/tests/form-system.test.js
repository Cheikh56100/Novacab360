import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../../../', import.meta.url).pathname;
const css = readFileSync(join(root, 'packages/ui/src/novacab-form-system.css'), 'utf8');

test('le socle formulaires définit des contrôles homogènes, focus visibles et états désactivés', () => {
  assert.match(css, /--nc-form-control-height:\s*42px/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /:disabled/);
  assert.match(css, /border-radius:\s*var\(--nc-form-radius\)/);
});

test('le socle fournit une grille responsive et des sections réutilisables', () => {
  assert.match(css, /\.nc-form-grid/);
  assert.match(css, /\.nc-form-section/);
  assert.match(css, /@media \(max-width: 700px\)/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\)/);
});

test('chaque application charge le socle commun de formulaires', () => {
  const apps = ['Novacab-process-main', 'Novacab-compta-main', 'portal', 'novacab-temps', 'Novacab-suivi-avis-main', 'novacab-facturation'];
  for (const app of apps) {
    const main = readFileSync(join(root, 'apps', app, 'src/main.jsx'), 'utf8');
    assert.match(main, /novacab-form-system\.css/, app);
  }
});

test('le socle cible aussi les formulaires historiques de Temps et les champs à icône', () => {
  assert.match(css, /form\.form-grid\s*>\s*label/);
  assert.match(css, /\.form-input/);
  assert.match(css, /\.input-wrap:focus-within/);
  assert.match(css, /\.form-grid\s*>\s*label\.wide/);
});

test('les formulaires Suivi Avis exposent des libellés visibles pour chaque donnée saisie', () => {
  const avis = readFileSync(join(root, 'apps/Novacab-suivi-avis-main/src/main.jsx'), 'utf8');
  assert.match(avis, /<span>Intitulé de l’action<\/span>/);
  assert.match(avis, /<span>Description et consignes<\/span>/);
  assert.match(avis, /<span>Statut<\/span>/);
  assert.match(avis, /<span>Échéance<\/span>/);
});

test('les fiches clients et les formulaires de mission partagent une grille lisible', () => {
  assert.match(css, /\.client-profile-page \.profile-fields\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/s);
  assert.match(css, /\.ldm-editor \.ldm-card \.form-input/);
  assert.match(css, /\.ms-page \.ms-grid\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/s);
  assert.match(css, /\.ms-page \.ms-field :is\(input, select, textarea\):focus-visible/);
});


test('la facturation dispose de champs confortables et de lignes de prestation responsives', () => {
  const billing = readFileSync(join(root, 'apps/Novacab-process-main/src/billing/billing.css'), 'utf8');
  assert.match(billing, /bill-page \.bill-field :is\(input:not\(\[type="file"\]\),select,textarea\)[^{]*\{[^}]*min-height:43px/s);
  assert.match(billing, /bill-page \.bill-line \{[^}]*repeat\(4,minmax\(0,1fr\)\)/s);
  assert.match(billing, /@media\(max-width:420px\)/);
  assert.match(billing, /bill-page \.bill-actions \{[^}]*position:sticky/s);
});

test('les formulaires d’administration utilisent des libellés et contrôles accessibles', () => {
  const admin = readFileSync(join(root, 'apps/Novacab-compta-main/administration/administration.css'), 'utf8');
  assert.match(admin, /\.adm-form label \{[^}]*font-size:12px/s);
  assert.match(admin, /\.adm-form :is\(input[^}]*min-height:42px/s);
  assert.match(admin, /\.adm-form :is\(input,select,textarea\):focus-visible/);
  assert.match(admin, /@media\(max-width:650px\)/);
});

test('la saisie des budgets comptables conserve une barre d’action utilisable sur mobile', () => {
  const budget = readFileSync(join(root, 'apps/Novacab-compta-main/budgets/budgets.css'), 'utf8');
  assert.match(budget, /\.budget-compta-fields input:focus-visible/);
  assert.match(budget, /\.budget-compta-editor-footer \{[^}]*position:sticky/s);
  assert.match(budget, /@media\(max-width:650px\) \{ \.budget-compta-editor-footer/);
});
