import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const ui=read('../src/transitions/TransitionPage.jsx');
const shared=read('../../../packages/workflows/src/transitions.js');
const main=read('../src/main.jsx');
const sql=read('../supabase/process-migrations-reference/20261129170100_novacab_lot02_transitions_delegations.sql');
test('Compta expose le même onglet Transitions dans le cycle de vie',()=>{assert.match(main,/view==='transitions'/);assert.match(main,/Transitions/);assert.match(ui,/Transitions des dossiers/)});
test('Compta utilise le référentiel commun et le circuit de passation sécurisé',()=>{assert.match(ui,/pilotage_dossier_transitions/);assert.match(ui,/pilotage_dossier_transition_action/);assert.match(sql,/pilotage_dossier_transition_events/);assert.match(sql,/p_action='acknowledge'/)});
test('les transferts groupés et les référents de mission sont prévus dans Compta',()=>{assert.match(ui,/buildDossierTransitionItems/);assert.match(shared,/selectedClients\.map/);assert.match(ui,/pilotage_create_dossier_transitions/);assert.match(sql,/directeurMission_id/)});
test('Compta limite la création au responsable actuel ou aux profils de pilotage',()=>{assert.match(sql,/v_actor\.id::text<>v_old_id/);assert.match(sql,/pilotage_can_manage_dossier_transfers/)});

const fixSql=read('../supabase/process-migrations-reference/20270209_fix_dossier_transition_apply_assignment.sql');
test('Compta référence le correctif commun de résolution d’affectation',()=>{assert.match(fixSql,/v_current_id is distinct from r.previous_member_id/i);assert.match(fixSql,/responsableId/);assert.match(shared,/responsableId/);});
