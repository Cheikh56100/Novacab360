import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const ui=read('../src/transitions/TransitionPage.jsx');
const main=read('../src/main.jsx');
const sql=read('../supabase/migrations/20261129170100_novacab_lot02_transitions_delegations.sql');
test('Process expose l’onglet Transitions dans le cycle de vie',()=>{assert.match(main,/view==='transitions'/);assert.match(main,/Transitions/);assert.match(ui,/Transitions des dossiers/)});
test('la transition impose date, motif et passation avant création',()=>{assert.match(ui,/effectiveDate\|\|!reason\.trim\(\)\|\|!work\.trim\(\)\|\|!pending\.trim\(\)/);assert.match(sql,/handover->>'work_in_progress'/);assert.match(sql,/handover->>'pending_items'/)});
test('la passation du repreneur précède la validation sensible ou la programmation',()=>{assert.match(sql,/p_action='acknowledge'/);assert.match(sql,/status=CASE WHEN is_sensitive OR is_bulk OR batch_id IS NOT NULL/);assert.match(ui,/Confirmer la passation/)});
test('la validation sensible interdit l’auto-validation et conserve une trace',()=>{assert.match(sql,/r\.created_by=auth\.uid\(\)/);assert.match(sql,/pilotage_dossier_transition_events/);assert.match(sql,/REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public\.pilotage_dossier_transition_events/)});
test('l’application vérifie la date et l’affectation précédente avant mise à jour',()=>{assert.match(sql,/r\.effective_date>current_date/);assert.match(sql,/IS NOT DISTINCT FROM r\.previous_member_id/i);assert.match(sql,/pilotage_client_assignment_history/)});
test('les référents CDM sont suivis sans changer les droits globaux du directeur de mission',()=>{assert.match(sql,/directeurMission_id/);assert.match(ui,/Directeur de mission référent/);assert.doesNotMatch(sql,/pilotage_can_access_client/)});
test('les transferts groupés sont éclatés en historiques individuels et soumis à validation',()=>{assert.match(ui,/selectedClients\.map/);assert.match(ui,/pilotage_create_dossier_transitions/);assert.match(sql,/v_count>1/);assert.match(sql,/batch_id/)});
test('la création est réservée au responsable actuel ou aux profils de pilotage',()=>{assert.match(sql,/v_actor\.id::text<>v_old_id/);assert.match(sql,/pilotage_can_manage_dossier_transfers\(v_portfolio\)/)});
test('les collaborateurs sortants inactifs restent transférables par les responsables',()=>{assert.match(sql,/old_id/);assert.match(sql,/lower\(coalesce\(t\.statut,'actif'\)\)='actif'/)});

const fixSql=read('../supabase/migrations/20270209_fix_dossier_transition_apply_assignment.sql');
test('la correction des transitions distingue le dossier absent du conflit d’affectation',()=>{assert.match(fixSql,/select \* into v_client[\s\S]*for update/i);assert.match(fixSql,/L’affectation du dossier a changé depuis la création/i);assert.match(fixSql,/v_current_id is distinct from r.previous_member_id/i);assert.match(ui,/responsableId/);});
