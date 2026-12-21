import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../../..');
const read = p => readFileSync(resolve(root, p), 'utf8');

test('les formulaires fiscaux proposent des contrôles confortables et une disposition mobile', () => {
  const css = read('apps/Novacab-compta-main/tax/tax-checklists.css');
  assert.match(css, /tax-checklist-toolbar\s*\{[^}]*display:grid/s);
  assert.match(css, /tax-checklist-table-wrap[^}]*min-height:40px/s);
  assert.match(css, /@media\s*\(max-width:620px\)/);
  assert.match(css, /:focus-visible/);
});

test('la gestion documentaire améliore les champs, les téléversements et le mobile', () => {
  const css = read('apps/Novacab-process-main/src/documentary/documentary.css');
  assert.match(css, /doc-item-detail[^}]*min-height:42px/s);
  assert.match(css, /doc-upload[^}]*min-height:40px/s);
  assert.match(css, /@media\s*\(max-width:620px\)/);
});

test('les formulaires AGE/AGO disposent de libellés lisibles et de contrôles tactiles', () => {
  const css = read('apps/Novacab-process-main/src/ageAgo/ageAgo.css');
  assert.match(css, /ago-record \.ago-fields label[^}]*font-size:12px/s);
  assert.match(css, /ago-record \.ago-fields[^}]*min-height:42px/s);
  assert.match(css, /@media\s*\(max-width:560px\)/);
});

test('Suivi Avis harmonise les actions et commentaires sans changer leur structure métier', () => {
  const css = read('apps/Novacab-suivi-avis-main/src/style.css');
  assert.match(css, /notice-action-form[^}]*padding:17px/s);
  assert.match(css, /notice-action-form-row[^}]*grid-template-columns/s);
  assert.match(css, /@media\s*\(max-width:680px\)/);
});

test('la matrice fiscale active améliore les saisies IS, IR, CFE et CVAE', () => {
  const css = read('packages/ui/src/novacab-app/base.css');
  assert.match(css, /fiscal-inline-field input[^}]*height:38px/s);
  assert.match(css, /fiscal-installment-cell input[^}]*height:36px/s);
  assert.match(css, /fiscal-table-panel[^}]*focus-visible/s);
  assert.match(css, /@media\s*\(max-width:480px\)/);
});
