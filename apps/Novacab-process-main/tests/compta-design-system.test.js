import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// Garde-fou de la refonte 0.8.115 : NOVACAB Process n'a plus d'identité graphique propre.
// Ses feuilles de modules n'emploient que les variables du système partagé avec NOVACAB Compta.
const here = dirname(fileURLToPath(import.meta.url));
const src = p => readFileSync(resolve(here, '../src', p), 'utf8');

// Feuilles propres à Process (mise en page de ses modules).
const PROCESS_SHEETS = ['styles.css', 'procedures/reports.css', 'billing/billing.css',
  'platform/platform.css', 'integrations/api-integrations.css', 'strategic/collaboratorProfitability.css', 'communications.css',
  'strategic/pilotage-performance.css', 'closure/depart-collaborateur.css', 'missions/missions.css', 'inventory/inventory.css',
  'bilans/bilans.css', 'documentary/documentary.css'];
// Feuilles de composants communs : version Compta + compléments de mise en page Process (seuls les compléments sont contrôlés).
const MERGED_SHEETS = ['administration/administration.css', 'clients/client-creation.css', 'clients/client-profile.css', 'strategic/indicators.css', 'procedures/procedures.css'];
const MARK = '/* Compléments de mise en page propres aux écrans Process';

const stripComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
function hardColors(css) {
  const found = [];
  for (const m of stripComments(css).matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g)) {
    const v = m[0].toLowerCase().replace(/\s/g, '');
    if (v === '#fff' || v === '#ffffff' || /^rgba\(255,255,255,/.test(v)) continue; // blanc (texte sur aplat, voile)
    found.push(v);
  }
  return found;
}

test('les feuilles propres à Process ne contiennent aucune couleur en dur', () => {
  for (const f of PROCESS_SHEETS) assert.deepEqual(hardColors(src(f)), [], f);
  for (const f of MERGED_SHEETS) {
    const css = src(f); const i = css.indexOf(MARK);
    assert.ok(i > 0, `${f} : compléments Process introuvables`);
    assert.deepEqual(hardColors(css.slice(i)), [], `${f} (compléments)`);
  }
});

test('les feuilles de composants communs reprennent la version de NOVACAB Compta', () => {
  for (const f of MERGED_SHEETS) {
    const compta = readFileSync(resolve(here, '../../Novacab-compta-main/src', f), 'utf8').trimEnd();
    assert.ok(src(f).startsWith(compta), `${f} ne commence pas par la version Compta`);
  }
});

test('aucun texte de moins de 12 px dans les feuilles propres à Process (convention Compta)', () => {
  for (const f of PROCESS_SHEETS) {
    const small = [...stripComments(src(f)).matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].filter(m => +m[1] < 12).map(m => m[0]);
    assert.deepEqual(small, [], f);
  }
});

test('les statuts fonctionnels utilisent les jetons partagés de Compta', () => {
  const theme = readFileSync(resolve(here, '../../../packages/ui/src/novacab-light-theme.css'), 'utf8');
  for (const t of ['--nc-success', '--nc-success-soft', '--nc-warning', '--nc-warning-soft', '--nc-danger', '--nc-danger-soft', '--nc-info', '--nc-info-soft']) assert.match(theme, new RegExp(`${t}:#`));
});
