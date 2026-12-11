import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css=readFileSync(new URL('../src/planning-compta-alignment.css',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/PlanningPage.jsx',import.meta.url),'utf8');
test('Planning Process reprend les formes, surfaces et couleurs de Novacab Compta',()=>{
  for(const token of ['.planning-stats{background:var(--surface)','.planning-stats .stat-card{','.planning-board{border:1px solid var(--border)','.planning-toolbar{background:var(--surface)','.planning-view-switch button.on{']) assert.ok(css.includes(token),`style absent: ${token}`);
  assert.match(page,/color="rose"/); assert.match(page,/color="violet"/);
});
test('Planning Process rend visibles le calendrier et le formulaire sans dépendre des variables CSS absentes',()=>{
  for(const token of ['.planning-form{','background:#fff!important','border:1px solid #dce4ee!important','.calendar-grid{','border:1px solid #dce4ee!important','.calendar-day{','min-height:112px!important','grid-template-columns:repeat(7,minmax(0,1fr))!important']) assert.ok(css.includes(token),`correctif de visibilité absent: ${token}`);
  assert.match(css,/:root\[data-theme="dark"\].*planning-form/);
});
