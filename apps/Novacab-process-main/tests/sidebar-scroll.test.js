import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// La barre latérale de Process est celle de NOVACAB Compta (socle partagé).
const css = readFileSync(new URL('../../../packages/ui/src/novacab-app/base.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
test('la navigation latérale peut défiler sur toute sa hauteur', () => {
  assert.match(css, /\.sidebar\{[^}]*overflow-y:auto/);
  // ouverture mobile : même classe d'état que Compta
  assert.match(css, /\.sidebar\.sidebar-open\{transform:translateX\(0\)\}/);
  assert.match(main, /className=\{`sidebar novacab-nav-rail \$\{navExpanded \? 'nav-expanded' : 'nav-collapsed'\} \$\{sidebarOpen \? 'sidebar-open' : ''\}`\}/);
});
