import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Le Planning de Process utilise les composants du socle visuel partagé avec NOVACAB Compta (packages/ui/src/novacab-app).
const base=readFileSync(new URL('../../../packages/ui/src/novacab-app/base.css',import.meta.url),'utf8');
const theme=readFileSync(new URL('../../../packages/ui/src/novacab-light-theme.css',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/PlanningPage.jsx',import.meta.url),'utf8');
test('Planning Process reprend les formes, surfaces et couleurs de Novacab Compta',()=>{
  for(const token of ['.planning-board{','.planning-view-switch','.planning-stats{']) assert.ok(base.includes(token),`style partagé absent: ${token}`);
  assert.match(page,/className="page-heading planning-hero"/);
  assert.match(page,/className=\{`stat-card stat-card-clickable planning-stat-button /);
  assert.match(page,/color="rose"/); assert.match(page,/color="violet"/);
  // l'en-tête du Planning n'est plus un bandeau sombre : seule la page Budget de Compta en garde un
  assert.doesNotMatch(theme,/\.planning-hero[^{]*\{[^}]*gradient/);
});
test('Planning Process affiche le calendrier et le formulaire avec les styles partagés de Compta',()=>{
  for(const token of ['.planning-form{','.calendar-grid{','.calendar-day{']) assert.ok(base.includes(token),`style partagé absent: ${token}`);
});
