import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../src/procedures/ProceduresPage.jsx',import.meta.url),'utf8');
const migration=readFileSync(new URL('../supabase/migrations/20261213_pilotage_procedure_collaboration.sql',import.meta.url),'utf8');
const docs=readFileSync(new URL('../docs/PROCEDURE-ENGINE-PHASE-4.md',import.meta.url),'utf8');
test('affectation collaborative des procédures et des étapes',()=>{
 assert.match(page,/pilotage_list_portfolio_collaborators/);
 assert.match(page,/assignProcedure/);
 assert.match(page,/assignStep/);
 assert.match(page,/owner_user_id/);
});
test('commentaires et chronologie',()=>{
 assert.match(page,/pilotage_procedure_comments/);
 assert.match(page,/addComment/);
 assert.match(page,/pilotage_procedure_events/);
 assert.match(page,/Historique des actions/);
});
test('pièces jointes stockées dans un bucket privé',()=>{
 assert.match(page,/pilotage-procedure-files/);
 assert.match(page,/createSignedUrl/);
 assert.match(page,/15\*1024\*1024/);
 assert.match(migration,/public=false/);
 assert.match(migration,/storage\.objects/);
});
test('annuaire des collaborateurs limité au portefeuille sans modification de team',()=>{
 assert.match(migration,/security definer/i);
 assert.match(migration,/tm\.portefeuille_id = \(/);
 assert.match(migration,/revoke all on function/i);
 assert.doesNotMatch(migration,/alter table public\.team/i);
 assert.match(docs,/Aucun test RLS en base réelle/);
});
