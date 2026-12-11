import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../src/takeover/TakeoverPage.jsx',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const sql=readFileSync(new URL('../supabase/migrations/20261127_pilotage_dossier_reprises.sql',import.meta.url),'utf8');
test('les reprises externes et internes disposent de parcours séparés',()=>{assert.match(page,/Reprise d’un dossier externe/);assert.match(page,/Reprise interne d’un dossier/);assert.match(page,/source_name/);assert.match(page,/to_collaborator/);});
test('les reprises sont persistées dans le portefeuille avec statut et auteur',()=>{assert.match(page,/pilotage_dossier_reprises/);assert.match(page,/portefeuille_id:portfolio/);assert.match(page,/created_by:uid/);assert.match(sql,/enable row level security/i);assert.match(sql,/pilotage_dossier_reprises_select/);});
test('le module est raccordé à la navigation principale',()=>{assert.match(main,/TakeoverPage/);assert.match(main,/active==='takeover'/);});

const timeline=readFileSync(new URL('../supabase/migrations/20261128_pilotage_dossier_reprise_events.sql',import.meta.url),'utf8');
test('la chronologie des reprises conserve les créations et changements de statut',()=>{assert.match(page,/pilotage_dossier_reprise_events/);assert.match(page,/Voir la chronologie/);assert.match(timeline,/status_changed/);assert.match(timeline,/event_type in \('created','status_changed','note'\)/);assert.match(timeline,/enable row level security/i);assert.match(timeline,/grant select, insert/i);});
test('la chronologie est append-only et les reprises antérieures sont initialisées',()=>{assert.match(timeline,/Aucun droit UPDATE\/DELETE n'est accordé/i);assert.match(timeline,/insert into public\.pilotage_dossier_reprise_events/i);assert.match(timeline,/not exists/i);});


test('la création et les changements de statut sont journalisés atomiquement en base',()=>{
  const atomic=readFileSync(new URL('../supabase/migrations/20270107_pilotage_dossier_reprise_atomic_timeline.sql',import.meta.url),'utf8');
  assert.match(atomic,/security definer/i);
  assert.match(atomic,/after insert or update of status/i);
  assert.match(atomic,/old\.status is distinct from new\.status/i);
  assert.match(page,/Statut mis à jour et ajouté à la chronologie/);
  assert.doesNotMatch(page,/from\('pilotage_dossier_reprise_events'\)\.insert/);
});
