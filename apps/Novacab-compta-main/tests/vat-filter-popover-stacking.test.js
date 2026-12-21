import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const styles = fs.readFileSync(path.join(root, '../../packages/ui/src/novacab-app/base.css'), 'utf8');

test('le menu Régime ouvert passe au-dessus de la colonne Dossier figée', () => {
  assert.match(styles, /thead th:has\(\.vat-header-filter\[open\]\)[\s\S]*?z-index:\s*40\s*!important/);
  assert.match(styles, /\.vat-filter-popover-menu[\s\S]*?z-index:\s*1000\s*!important/);
  assert.match(styles, /thead \.vat-sticky-client\s*\{\s*z-index:\s*4/);
});
